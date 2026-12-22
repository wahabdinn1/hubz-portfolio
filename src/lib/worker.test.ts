import assert from "node:assert/strict";
import test from "node:test";
import { handleBugSheetsApi, type WorkerEnv } from "../worker";

function makeEnv(overrides?: Partial<WorkerEnv>): WorkerEnv {
  return {
    ASSETS: {
      fetch: async () => new Response("asset"),
    },
    BUG_SHEET_ID: "1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs",
    BUG_SHEET_TAB: "Bugs Management",
    ALLOWED_EMAILS: "owner@example.com, team@example.com",
    ...overrides,
  };
}

function makeRequest(
  method: string,
  token?: string,
  body?: string
): Request {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return new Request("https://wahabdinn.my.id/api/bug-sheets", {
    method,
    headers,
    body,
  });
}

test("rejects non-POST requests with 405 and Allow: POST", async () => {
  const res = await handleBugSheetsApi(makeRequest("GET"), makeEnv());
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("Allow"), "POST");
  assert.equal(res.headers.get("Cache-Control"), "no-store");
});

test("rejects missing Bearer token with 401", async () => {
  const res = await handleBugSheetsApi(makeRequest("POST"), makeEnv());
  assert.equal(res.status, 401);
});

test("rejects expired or invalid token when Google userinfo returns 401", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ error: "invalid_token" }), { status: 401 });

  const res = await handleBugSheetsApi(
    makeRequest("POST", "bad-token"),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 401);
});

test("fails closed with 500 when ALLOWED_EMAILS secret is not set", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ email: "owner@example.com", email_verified: true }),
      { status: 200 }
    );

  const res = await handleBugSheetsApi(
    makeRequest("POST", "valid-token"),
    makeEnv({ ALLOWED_EMAILS: "" }),
    mockFetch
  );
  assert.equal(res.status, 500);
});

test("rejects verified email not listed in ALLOWED_EMAILS with 403", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ email: "stranger@example.com", email_verified: true }),
      { status: 200 }
    );

  const res = await handleBugSheetsApi(
    makeRequest("POST", "valid-token"),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 403);
});

test("rejects malformed sheetId override with 400", async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ email: "owner@example.com", email_verified: true }),
      { status: 200 }
    );

  const res = await handleBugSheetsApi(
    makeRequest(
      "POST",
      "valid-token",
      JSON.stringify({ sheetId: "../etc/passwd" })
    ),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 400);
});

test("uses server secrets for allowed email and forwards Bearer token to Google Sheets API", async () => {
  const calledUrls: string[] = [];
  const calledAuths: (string | null)[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    calledUrls.push(url);
    const headers = new Headers(init?.headers);
    calledAuths.push(headers.get("Authorization"));

    if (url.includes("oauth2/v3/userinfo")) {
      return new Response(
        JSON.stringify({ email: "OWNER@Example.com", email_verified: true }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({ values: [["Timestamp", "Reporter"], ["12/12/2026", "u"]] }),
      { status: 200 }
    );
  };

  const res = await handleBugSheetsApi(
    makeRequest("POST", "secret-token", "{}"),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");

  const payload = (await res.json()) as {
    values: string[][];
    sheetTab: string;
    sheetUrl: string;
  };
  assert.equal(payload.values.length, 2);
  assert.equal(payload.sheetTab, "Bugs Management");
  assert.equal(
    payload.sheetUrl,
    "https://docs.google.com/spreadsheets/d/1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs/edit"
  );
  assert.ok(
    calledUrls[1].includes(
      "https://sheets.googleapis.com/v4/spreadsheets/1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs/values/"
    )
  );
  assert.deepEqual(calledAuths, [
    "Bearer secret-token",
    "Bearer secret-token",
  ]);
});

test("extracts spreadsheet ID from full URL override and applies custom tab override", async () => {
  const calledUrls: string[] = [];

  const mockFetch: typeof fetch = async (input) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof Request
          ? input.url
          : input.toString();
    calledUrls.push(url);
    if (url.includes("oauth2/v3/userinfo")) {
      return new Response(
        JSON.stringify({ email: "team@example.com", email_verified: true }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ values: [] }), { status: 200 });
  };

  const res = await handleBugSheetsApi(
    makeRequest(
      "POST",
      "tok",
      JSON.stringify({
        sheetId:
          "https://docs.google.com/spreadsheets/d/CustomSheetId12345/edit#gid=0",
        sheetTab: "Sheet O'Brien",
      })
    ),
    makeEnv(),
    mockFetch
  );
  assert.equal(res.status, 200);
  const payload = (await res.json()) as { sheetTab: string; sheetUrl: string };
  assert.equal(payload.sheetTab, "Sheet O'Brien");
  assert.equal(
    payload.sheetUrl,
    "https://docs.google.com/spreadsheets/d/CustomSheetId12345/edit"
  );
  assert.ok(
    calledUrls[1].includes(
      "/spreadsheets/CustomSheetId12345/values/'Sheet%20O''Brien'!A%3AO"
    )
  );
});
