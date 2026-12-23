import assert from "node:assert/strict";
import test from "node:test";
import {
  SESSION_COOKIE,
  STATE_COOKIE,
  encryptCookiePayload,
  handleWorkerRequest,
  type SessionPayload,
  type WorkerEnv,
} from "../worker";

const TEST_SECRET = "0123456789abcdef0123456789abcdef";
const FAKE_SHEET_ID = "FAKE_SHEET_ID_1234567890_TEST";

function makeEnv(overrides?: Partial<WorkerEnv>): WorkerEnv {
  return {
    ASSETS: {
      fetch: async () => new Response("asset"),
    },
    BUG_SHEET_ID: FAKE_SHEET_ID,
    BUG_SHEET_TAB: "Bugs Management",
    ALLOWED_EMAILS: "owner@example.com, team@example.com",
    GOOGLE_CLIENT_ID: "test-client-id.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "test-client-secret",
    SESSION_SECRET: TEST_SECRET,
    ...overrides,
  };
}

function getSetCookies(res: Response): string[] {
  const hdrs = res.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof hdrs.getSetCookie === "function") {
    return hdrs.getSetCookie();
  }
  const single = res.headers.get("Set-Cookie");
  return single ? [single] : [];
}

function extractCookieValue(setCookieHeader: string, name: string): string {
  const match = setCookieHeader.match(new RegExp(`^${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : "";
}

async function makeSessionCookieHeader(
  overrides?: Partial<SessionPayload>,
  secret: string = TEST_SECRET
): Promise<string> {
  const payload: SessionPayload = {
    email: "owner@example.com",
    accessToken: "valid-access-token",
    accessExpiresAt: Date.now() + 30 * 60 * 1000,
    refreshToken: "valid-refresh-token",
    sessionExpiresAt: Date.now() + 24 * 60 * 60 * 1000,
    ...overrides,
  };
  const encrypted = await encryptCookiePayload(payload, secret);
  return `${SESSION_COOKIE}=${encodeURIComponent(encrypted)}`;
}

function makeApiRequest(
  method: string,
  options?: {
    cookie?: string;
    body?: string;
    origin?: string;
    contentType?: string;
  }
): Request {
  const headers: Record<string, string> = {};
  if (options?.cookie) headers.Cookie = options.cookie;
  if (options?.origin) headers.Origin = options.origin;
  if (options?.body !== undefined) {
    headers["Content-Type"] = options?.contentType ?? "application/json";
  } else if (options?.contentType) {
    headers["Content-Type"] = options.contentType;
  }
  return new Request("https://wahabdinn.my.id/api/bug-sheets", {
    method,
    headers,
    body: options?.body,
  });
}

test("GET /api/auth/login sets HttpOnly PKCE state cookie and redirects to Google offline consent", async () => {
  const req = new Request("https://wahabdinn.my.id/api/auth/login");
  const res = await handleWorkerRequest(req, makeEnv());

  assert.equal(res.status, 302);
  assert.equal(res.headers.get("Cache-Control"), "no-store");

  const location = new URL(res.headers.get("Location") ?? "");
  assert.equal(location.origin, "https://accounts.google.com");
  assert.equal(location.searchParams.get("access_type"), "offline");
  assert.equal(location.searchParams.get("code_challenge_method"), "S256");
  const scope = location.searchParams.get("scope") ?? "";
  assert.ok(scope.includes("https://www.googleapis.com/auth/spreadsheets"));
  assert.ok(!scope.includes("spreadsheets.readonly"));
  assert.ok(location.searchParams.get("state"));
  assert.equal(
    location.searchParams.get("redirect_uri"),
    "https://wahabdinn.my.id/api/auth/callback"
  );

  const cookies = getSetCookies(res);
  assert.ok(
    cookies.some(
      (c) =>
        c.startsWith(`${STATE_COOKIE}=`) &&
        c.includes("HttpOnly") &&
        c.includes("Secure")
    )
  );
});

test("GET /api/auth/callback rejects state mismatch with invalid_state", async () => {
  const loginRes = await handleWorkerRequest(
    new Request("https://wahabdinn.my.id/api/auth/login"),
    makeEnv()
  );
  const stateCookieRaw = extractCookieValue(
    getSetCookies(loginRes)[0] ?? "",
    STATE_COOKIE
  );

  const res = await handleWorkerRequest(
    new Request(
      "https://wahabdinn.my.id/api/auth/callback?code=abc&state=wrong-state",
      {
        headers: {
          Cookie: `${STATE_COOKIE}=${encodeURIComponent(stateCookieRaw)}`,
        },
      }
    ),
    makeEnv()
  );
  assert.equal(res.status, 302);
  assert.equal(
    res.headers.get("Location"),
    "https://wahabdinn.my.id/bug-sheets?auth_error=invalid_state"
  );
});

test("GET /api/auth/callback revokes token and redirects unauthorized emails", async () => {
  const loginRes = await handleWorkerRequest(
    new Request("https://wahabdinn.my.id/api/auth/login"),
    makeEnv()
  );
  const authUrl = new URL(loginRes.headers.get("Location") ?? "");
  const state = authUrl.searchParams.get("state") ?? "";
  const stateCookieRaw = extractCookieValue(
    getSetCookies(loginRes)[0] ?? "",
    STATE_COOKIE
  );

  const revoked: string[] = [];
  const mockFetch: typeof fetch = async (input) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    if (url.includes("oauth2.googleapis.com/token")) {
      return new Response(
        JSON.stringify({
          access_token: "acc-1",
          refresh_token: "ref-1",
          expires_in: 3600,
        }),
        { status: 200 }
      );
    }
    if (url.includes("oauth2/v3/userinfo")) {
      return new Response(
        JSON.stringify({ email: "stranger@example.com", email_verified: true }),
        { status: 200 }
      );
    }
    if (url.includes("oauth2.googleapis.com/revoke")) {
      revoked.push(url);
      return new Response("{}", { status: 200 });
    }
    return new Response("unexpected", { status: 500 });
  };

  const res = await handleWorkerRequest(
    new Request(
      `https://wahabdinn.my.id/api/auth/callback?code=ok&state=${encodeURIComponent(state)}`,
      {
        headers: {
          Cookie: `${STATE_COOKIE}=${encodeURIComponent(stateCookieRaw)}`,
        },
      }
    ),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 302);
  assert.equal(
    res.headers.get("Location"),
    "https://wahabdinn.my.id/bug-sheets?auth_error=unauthorized"
  );
  assert.equal(revoked.length, 1);
});

test("GET /api/auth/callback sets 24h HttpOnly session cookie for allowed email", async () => {
  const loginRes = await handleWorkerRequest(
    new Request("https://wahabdinn.my.id/api/auth/login"),
    makeEnv()
  );
  const authUrl = new URL(loginRes.headers.get("Location") ?? "");
  const state = authUrl.searchParams.get("state") ?? "";
  const stateCookieRaw = extractCookieValue(
    getSetCookies(loginRes)[0] ?? "",
    STATE_COOKIE
  );

  const mockFetch: typeof fetch = async (input) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    if (url.includes("oauth2.googleapis.com/token")) {
      return new Response(
        JSON.stringify({
          access_token: "acc-ok",
          refresh_token: "ref-ok",
          expires_in: 3600,
        }),
        { status: 200 }
      );
    }
    if (url.includes("oauth2/v3/userinfo")) {
      return new Response(
        JSON.stringify({ email: "OWNER@Example.com", email_verified: true }),
        { status: 200 }
      );
    }
    return new Response("unexpected", { status: 500 });
  };

  const res = await handleWorkerRequest(
    new Request(
      `https://wahabdinn.my.id/api/auth/callback?code=ok&state=${encodeURIComponent(state)}`,
      {
        headers: {
          Cookie: `${STATE_COOKIE}=${encodeURIComponent(stateCookieRaw)}`,
        },
      }
    ),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("Location"), "https://wahabdinn.my.id/bug-sheets");

  const cookies = getSetCookies(res);
  const sessionHeader = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(sessionHeader);
  assert.ok(sessionHeader.includes("Max-Age=86400"));
  assert.ok(sessionHeader.includes("HttpOnly"));
  assert.ok(sessionHeader.includes("SameSite=Lax"));
  assert.ok(sessionHeader.includes("Secure"));
});

test("POST /api/bug-sheets rejects non-POST, cross-origin, missing/tampered cookie, and missing secrets", async () => {
  const cookie = await makeSessionCookieHeader();

  const getRes = await handleWorkerRequest(
    makeApiRequest("GET", { cookie }),
    makeEnv()
  );
  assert.equal(getRes.status, 405);
  assert.equal(getRes.headers.get("Allow"), "POST, PATCH");

  const originRes = await handleWorkerRequest(
    makeApiRequest("POST", {
      cookie,
      body: "{}",
      origin: "https://evil.example.com",
    }),
    makeEnv()
  );
  assert.equal(originRes.status, 403);

  const missingCookieRes = await handleWorkerRequest(
    makeApiRequest("POST", { body: "{}" }),
    makeEnv()
  );
  assert.equal(missingCookieRes.status, 401);

  const tamperedRes = await handleWorkerRequest(
    makeApiRequest("POST", {
      cookie: `${SESSION_COOKIE}=tampered.payload`,
      body: "{}",
    }),
    makeEnv()
  );
  assert.equal(tamperedRes.status, 401);

  const noSecretRes = await handleWorkerRequest(
    makeApiRequest("POST", { cookie, body: "{}" }),
    makeEnv({ ALLOWED_EMAILS: "" })
  );
  assert.equal(noSecretRes.status, 500);

  const removedEmailCookie = await makeSessionCookieHeader({
    email: "removed@example.com",
  });
  const unauthorizedRes = await handleWorkerRequest(
    makeApiRequest("POST", { cookie: removedEmailCookie, body: "{}" }),
    makeEnv()
  );
  assert.equal(unauthorizedRes.status, 403);

  const badSheetRes = await handleWorkerRequest(
    makeApiRequest("POST", {
      cookie,
      body: JSON.stringify({ sheetId: "../etc/passwd" }),
    }),
    makeEnv()
  );
  assert.equal(badSheetRes.status, 400);
});

test("POST /api/bug-sheets returns sheet rows using server secrets for valid encrypted session", async () => {
  const cookie = await makeSessionCookieHeader();
  const calledAuths: (string | null)[] = [];

  const mockFetch: typeof fetch = async (_input, init) => {
    calledAuths.push(new Headers(init?.headers).get("Authorization"));
    return new Response(
      JSON.stringify({
        values: [
          ["Timestamp", "Reporter"],
          ["12/12/2026", "u"],
        ],
      }),
      { status: 200 }
    );
  };

  const res = await handleWorkerRequest(
    makeApiRequest("POST", { cookie, body: "{}" }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(calledAuths, ["Bearer valid-access-token"]);

  const data = (await res.json()) as {
    values: string[][];
    sheetTab: string;
    sheetUrl: string;
    email: string;
    sessionExpiresAt: number;
  };
  assert.equal(data.values.length, 2);
  assert.equal(data.sheetTab, "Bugs Management");
  assert.equal(data.email, "owner@example.com");
  assert.ok(data.sessionExpiresAt > Date.now());
  assert.equal(
    data.sheetUrl,
    `https://docs.google.com/spreadsheets/d/${FAKE_SHEET_ID}/edit`
  );
});

test("POST /api/bug-sheets retries once on Google Sheets 401 and succeeds with rotated cookie", async () => {
  const cookie = await makeSessionCookieHeader({
    accessToken: "revoked-access-token",
    accessExpiresAt: Date.now() + 20 * 60 * 1000,
    refreshToken: "refresh-tok",
  });

  let sheetsAttempts = 0;
  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    if (url.includes("oauth2.googleapis.com/token")) {
      return new Response(
        JSON.stringify({ access_token: "retried-access-token", expires_in: 3600 }),
        { status: 200 }
      );
    }
    sheetsAttempts += 1;
    const auth = new Headers(init?.headers).get("Authorization");
    if (sheetsAttempts === 1) {
      assert.equal(auth, "Bearer revoked-access-token");
      return new Response(JSON.stringify({ error: { message: "Unauthorized" } }), {
        status: 401,
      });
    }
    assert.equal(auth, "Bearer retried-access-token");
    return new Response(JSON.stringify({ values: [["Header"]] }), { status: 200 });
  };

  const res = await handleWorkerRequest(
    makeApiRequest("POST", { cookie, body: "{}" }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  assert.equal(sheetsAttempts, 2);
  const rotated = getSetCookies(res).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(rotated);
});

test("POST /api/bug-sheets rejects expired 24h session cookie, invalid tab names, and missing BUG_SHEET_ID", async () => {
  const expiredCookie = await makeSessionCookieHeader({
    sessionExpiresAt: Date.now() - 1000,
  });
  const expiredRes = await handleWorkerRequest(
    makeApiRequest("POST", { cookie: expiredCookie, body: "{}" }),
    makeEnv()
  );
  assert.equal(expiredRes.status, 401);
  const clearedExpired = getSetCookies(expiredRes).find((c) =>
    c.startsWith(`${SESSION_COOKIE}=`)
  );
  assert.ok(clearedExpired?.includes("Max-Age=0"));

  const validCookie = await makeSessionCookieHeader();
  const badTabRes = await handleWorkerRequest(
    makeApiRequest("POST", {
      cookie: validCookie,
      body: JSON.stringify({ sheetTab: "Bad!Tab" }),
    }),
    makeEnv()
  );
  assert.equal(badTabRes.status, 400);

  const multilineTabRes = await handleWorkerRequest(
    makeApiRequest("POST", {
      cookie: validCookie,
      body: JSON.stringify({ sheetTab: "Line1\nLine2" }),
    }),
    makeEnv()
  );
  assert.equal(multilineTabRes.status, 400);

  const missingSheetRes = await handleWorkerRequest(
    makeApiRequest("POST", { cookie: validCookie, body: "{}" }),
    makeEnv({ BUG_SHEET_ID: "" })
  );
  assert.equal(missingSheetRes.status, 400);
});

test("POST /api/bug-sheets refreshes expired 1h accessToken via refresh_token and updates session cookie", async () => {
  const cookie = await makeSessionCookieHeader({
    accessToken: "expired-access-token",
    accessExpiresAt: Date.now() - 5000,
    refreshToken: "long-lived-refresh-token",
    sessionExpiresAt: Date.now() + 12 * 60 * 60 * 1000,
  });

  const calledSheetsAuths: (string | null)[] = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    if (url.includes("oauth2.googleapis.com/token")) {
      return new Response(
        JSON.stringify({
          access_token: "fresh-access-token",
          expires_in: 3600,
        }),
        { status: 200 }
      );
    }
    calledSheetsAuths.push(new Headers(init?.headers).get("Authorization"));
    return new Response(JSON.stringify({ values: [["Header"]] }), {
      status: 200,
    });
  };

  const res = await handleWorkerRequest(
    makeApiRequest("POST", { cookie, body: "{}" }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  assert.deepEqual(calledSheetsAuths, ["Bearer fresh-access-token"]);

  const setCookies = getSetCookies(res);
  const rotatedCookie = setCookies.find((c) =>
    c.startsWith(`${SESSION_COOKIE}=`)
  );
  assert.ok(rotatedCookie);
  assert.ok(rotatedCookie.includes("HttpOnly"));
});

test("POST /api/auth/logout revokes token and clears session cookie", async () => {
  const cookie = await makeSessionCookieHeader();
  const revoked: string[] = [];

  const mockFetch: typeof fetch = async (input) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    revoked.push(url);
    return new Response("{}", { status: 200 });
  };

  const res = await handleWorkerRequest(
    new Request("https://wahabdinn.my.id/api/auth/logout", {
      method: "POST",
      headers: { Cookie: cookie, Origin: "https://wahabdinn.my.id" },
    }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  assert.equal(revoked.length, 1);

  const cleared = getSetCookies(res).find((c) =>
    c.startsWith(`${SESSION_COOKIE}=`)
  );
  assert.ok(cleared);
  assert.ok(cleared.includes("Max-Age=0"));
});

test("PATCH /api/bug-sheets verifies row A:B identity and writes Column J with RAW input option", async () => {
  const cookie = await makeSessionCookieHeader();
  const requests: { url: string; method: string; body?: string }[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    const method = init?.method ?? "GET";
    requests.push({
      url,
      method,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    if (method === "GET") {
      return new Response(
        JSON.stringify({ values: [["21/12/2026 08:56:00", "u@example.com"]] }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ updatedRange: "'Bugs Management'!J12" }), {
      status: 200,
    });
  };

  const res = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie,
      body: JSON.stringify({
        rowNumber: 12,
        status: "Done",
        expectedTimestamp: "21/12/2026 08:56:00",
        expectedReporter: "u@example.com",
      }),
    }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  const json = (await res.json()) as {
    ok: boolean;
    rowNumber: number;
    status: string;
    rawStatus: string;
  };
  assert.deepEqual(json, {
    ok: true,
    rowNumber: 12,
    status: "Done",
    rawStatus: "Done",
  });
  assert.equal(requests.length, 2);
  assert.ok(requests[0].url.includes(encodeURIComponent("'Bugs Management'!A12:B12")));
  assert.equal(requests[1].method, "PUT");
  assert.ok(requests[1].url.includes(encodeURIComponent("'Bugs Management'!J12")));
  assert.ok(requests[1].url.includes("valueInputOption=RAW"));
  assert.equal(requests[1].body, JSON.stringify({ values: [["Done"]] }));

  const emptyRes = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie,
      body: JSON.stringify({
        rowNumber: 12,
        status: "Empty",
        expectedTimestamp: "21/12/2026 08:56:00",
        expectedReporter: "u@example.com",
      }),
    }),
    makeEnv(),
    mockFetch
  );
  assert.equal(emptyRes.status, 200);
  assert.equal(requests[3].body, JSON.stringify({ values: [[""]] }));
});

test("PATCH /api/bug-sheets returns 409 Conflict when row shifted and never sends PUT", async () => {
  const cookie = await makeSessionCookieHeader();
  const methods: string[] = [];

  const mockFetch: typeof fetch = async (_input, init) => {
    methods.push(init?.method ?? "GET");
    return new Response(
      JSON.stringify({ values: [["22/12/2026 09:00:00", "other@example.com"]] }),
      { status: 200 }
    );
  };

  const res = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie,
      body: JSON.stringify({
        rowNumber: 12,
        status: "To-Do",
        expectedTimestamp: "21/12/2026 08:56:00",
        expectedReporter: "u@example.com",
      }),
    }),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 409);
  assert.deepEqual(methods, ["GET"]);
});

test("PATCH /api/bug-sheets validates rowNumber, status allowlist, verification fields, auth, and surfaces 403/401 refresh", async () => {
  const validCookie = await makeSessionCookieHeader();

  for (const badBody of [
    { rowNumber: 1, status: "Done", expectedTimestamp: "", expectedReporter: "" },
    { rowNumber: 0, status: "Done", expectedTimestamp: "", expectedReporter: "" },
    { rowNumber: 12, status: "=CMD()", expectedTimestamp: "", expectedReporter: "" },
    { rowNumber: 12, status: "Other", expectedTimestamp: "", expectedReporter: "" },
    { rowNumber: 12, status: "Done" },
  ]) {
    const res = await handleWorkerRequest(
      makeApiRequest("PATCH", {
        cookie: validCookie,
        body: JSON.stringify(badBody),
      }),
      makeEnv()
    );
    assert.equal(res.status, 400);
  }

  const noCookieRes = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      body: JSON.stringify({
        rowNumber: 12,
        status: "Done",
        expectedTimestamp: "",
        expectedReporter: "",
      }),
    }),
    makeEnv()
  );
  assert.equal(noCookieRes.status, 401);

  const crossOriginRes = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie: validCookie,
      origin: "https://evil.example.com",
      body: JSON.stringify({
        rowNumber: 12,
        status: "Done",
        expectedTimestamp: "",
        expectedReporter: "",
      }),
    }),
    makeEnv()
  );
  assert.equal(crossOriginRes.status, 403);

  const mock403Fetch: typeof fetch = async () =>
    new Response(JSON.stringify({ error: { message: "Insufficient Permission" } }), {
      status: 403,
    });
  const forbiddenRes = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie: validCookie,
      body: JSON.stringify({
        rowNumber: 12,
        status: "Done",
        expectedTimestamp: "",
        expectedReporter: "",
      }),
    }),
    makeEnv(),
    mock403Fetch
  );
  assert.equal(forbiddenRes.status, 403);
  const forbiddenJson = (await forbiddenRes.json()) as { error: string };
  assert.ok(forbiddenJson.error.includes("Sign out and sign in again"));

  const expiredAccessCookie = await makeSessionCookieHeader({
    accessToken: "stale-access-token",
    accessExpiresAt: Date.now() - 5000,
    refreshToken: "refresh-tok",
  });
  const refreshFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    if (url.includes("oauth2.googleapis.com/token")) {
      return new Response(
        JSON.stringify({ access_token: "fresh-write-token", expires_in: 3600 }),
        { status: 200 }
      );
    }
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "Bearer fresh-write-token"
    );
    if ((init?.method ?? "GET") === "GET") {
      return new Response(
        JSON.stringify({ values: [["21/12/2026 08:56:00", "u@example.com"]] }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ updatedRange: "'Bugs Management'!J12" }), {
      status: 200,
    });
  };

  const refreshedRes = await handleWorkerRequest(
    makeApiRequest("PATCH", {
      cookie: expiredAccessCookie,
      body: JSON.stringify({
        rowNumber: 12,
        status: "In - Progress",
        expectedTimestamp: "21/12/2026 08:56:00",
        expectedReporter: "u@example.com",
      }),
    }),
    makeEnv(),
    refreshFetch
  );
  assert.equal(refreshedRes.status, 200);
  const rotated = getSetCookies(refreshedRes).find((c) =>
    c.startsWith(`${SESSION_COOKIE}=`)
  );
  assert.ok(rotated);
});
