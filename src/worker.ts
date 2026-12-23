import {
  extractSpreadsheetId,
  isEditableBugStatus,
  statusToSheetCellValue,
} from "./lib/bug-sheets";

export interface AssetsBinding {
  fetch: (request: Request | string) => Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetsBinding;
  BUG_SHEET_ID?: string;
  BUG_SHEET_TAB?: string;
  ALLOWED_EMAILS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
}

export interface SessionPayload {
  email: string;
  accessToken: string;
  accessExpiresAt: number;
  refreshToken: string;
  sessionExpiresAt: number;
}

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  exp: number;
}

export const SESSION_COOKIE = "bug_sheets_session";
export const STATE_COOKIE = "bug_sheets_oauth_state";
const SESSION_TTL_SECONDS = 24 * 60 * 60;
const STATE_TTL_SECONDS = 10 * 60;
const OAUTH_SCOPE =
  "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email";

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array<ArrayBuffer> | null {
  if (!input || input.length % 4 === 1) return null;
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  if (/[^A-Za-z0-9+/]/.test(normalized)) return null;
  const padLen = (4 - (normalized.length % 4)) % 4;
  try {
    const binary = atob(`${normalized}${"=".repeat(padLen)}`);
    const out = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(new ArrayBuffer(byteLength));
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function sha256Base64Url(text: string): Promise<string> {
  const encoded = toArrayBuffer(new TextEncoder().encode(text));
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return toBase64Url(new Uint8Array(digest));
}

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    toArrayBuffer(new TextEncoder().encode(secret))
  );
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptCookiePayload(
  payload: unknown,
  secret: string
): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(iv);
  const plaintext = toArrayBuffer(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext
  );
  const cipherBytes = new Uint8Array(ciphertext);
  const combined = new Uint8Array(new ArrayBuffer(iv.length + cipherBytes.length));
  combined.set(iv, 0);
  combined.set(cipherBytes, iv.length);
  return toBase64Url(combined);
}

export async function decryptCookiePayload<T>(
  token: string,
  secret: string
): Promise<T | null> {
  const bytes = fromBase64Url(token);
  if (!bytes || bytes.byteLength <= 12) return null;
  const iv = toArrayBuffer(bytes.subarray(0, 12));
  const data = toArrayBuffer(bytes.subarray(12));
  try {
    const key = await deriveAesKey(secret);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data
    );
    const jsonText = new TextDecoder().decode(decrypted);
    return JSON.parse(jsonText) as T;
  } catch {
    return null;
  }
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = trimmed.slice(0, eqIdx).trim();
    const rawVal = trimmed.slice(eqIdx + 1).trim();
    try {
      out[name] = decodeURIComponent(rawVal);
    } catch {
      out[name] = rawVal;
    }
  }
  return out;
}

function buildCookie(
  name: string,
  value: string,
  opts: { maxAge: number; path: string; secure: boolean }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${opts.path}`,
    `Max-Age=${opts.maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}

function parseAllowedEmails(raw?: string): string[] {
  return (raw ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function hasValidOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === url.origin;
}

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>,
  cookies?: string[]
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  if (cookies) {
    for (const c of cookies) {
      headers.append("Set-Cookie", c);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function redirectResponse(location: string, cookies?: string[]): Response {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
  });
  if (cookies) {
    for (const c of cookies) {
      headers.append("Set-Cookie", c);
    }
  }
  return new Response(null, { status: 302, headers });
}

async function readSafeErrorMessage(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { error?: { message?: string } };
    return json?.error?.message ? ` (${json.error.message})` : "";
  } catch {
    return "";
  }
}

async function revokeGoogleToken(
  token: string,
  fetchImpl: typeof fetch
): Promise<void> {
  if (!token) return;
  try {
    await fetchImpl("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }).toString(),
    });
  } catch {
    // Best-effort revocation
  }
}

function hasOAuthConfig(env: WorkerEnv): boolean {
  return (
    Boolean((env.GOOGLE_CLIENT_ID ?? "").trim()) &&
    Boolean((env.GOOGLE_CLIENT_SECRET ?? "").trim()) &&
    (env.SESSION_SECRET ?? "").trim().length >= 16 &&
    parseAllowedEmails(env.ALLOWED_EMAILS).length > 0
  );
}

async function handleAuthLogin(
  url: URL,
  env: WorkerEnv,
  isSecure: boolean
): Promise<Response> {
  if (!hasOAuthConfig(env)) {
    return redirectResponse(`${url.origin}/bug-sheets?auth_error=server_config`);
  }

  const state = randomBase64Url(24);
  const codeVerifier = randomBase64Url(32);
  const codeChallenge = await sha256Base64Url(codeVerifier);
  const statePayload: OAuthStatePayload = {
    state,
    codeVerifier,
    exp: Date.now() + STATE_TTL_SECONDS * 1000,
  };
  const encryptedState = await encryptCookiePayload(
    statePayload,
    env.SESSION_SECRET!.trim()
  );
  const stateCookie = buildCookie(STATE_COOKIE, encryptedState, {
    maxAge: STATE_TTL_SECONDS,
    path: "/api/auth",
    secure: isSecure,
  });

  const authParams = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: "code",
    scope: OAUTH_SCOPE,
    access_type: "offline",
    prompt: "consent select_account",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  return redirectResponse(
    `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
    [stateCookie]
  );
}

async function handleAuthCallback(
  request: Request,
  url: URL,
  env: WorkerEnv,
  isSecure: boolean,
  fetchImpl: typeof fetch
): Promise<Response> {
  const clearStateCookie = buildCookie(STATE_COOKIE, "", {
    maxAge: 0,
    path: "/api/auth",
    secure: isSecure,
  });
  const errorRedirect = (code: string) =>
    redirectResponse(`${url.origin}/bug-sheets?auth_error=${code}`, [
      clearStateCookie,
    ]);

  if (!hasOAuthConfig(env)) {
    return errorRedirect("server_config");
  }

  if (url.searchParams.get("error")) {
    return errorRedirect("access_denied");
  }

  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!code || !state) {
    return errorRedirect("invalid_state");
  }

  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawStateCookie = cookies[STATE_COOKIE] ?? "";
  const sessionSecret = env.SESSION_SECRET!.trim();
  const storedState = await decryptCookiePayload<OAuthStatePayload>(
    rawStateCookie,
    sessionSecret
  );
  if (
    !storedState ||
    storedState.state !== state ||
    typeof storedState.codeVerifier !== "string" ||
    storedState.exp <= Date.now()
  ) {
    return errorRedirect("invalid_state");
  }

  const tokenRes = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID!.trim(),
      client_secret: env.GOOGLE_CLIENT_SECRET!.trim(),
      code,
      code_verifier: storedState.codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: `${url.origin}/api/auth/callback`,
    }).toString(),
  });
  if (!tokenRes.ok) {
    return errorRedirect("token_exchange");
  }

  let tokenJson: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  try {
    tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
  } catch {
    return errorRedirect("token_exchange");
  }

  const accessToken =
    typeof tokenJson.access_token === "string" ? tokenJson.access_token : "";
  if (!accessToken) {
    return errorRedirect("token_exchange");
  }

  const userRes = await fetchImpl(
    "https://www.googleapis.com/oauth2/v3/userinfo",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!userRes.ok) {
    return errorRedirect("token_exchange");
  }

  let userInfo: { email?: string; email_verified?: boolean };
  try {
    userInfo = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };
  } catch {
    return errorRedirect("token_exchange");
  }

  const email = typeof userInfo.email === "string" ? userInfo.email.trim() : "";
  const allowedEmails = parseAllowedEmails(env.ALLOWED_EMAILS);
  const refreshToken =
    typeof tokenJson.refresh_token === "string" ? tokenJson.refresh_token : "";
  if (
    !email ||
    userInfo.email_verified !== true ||
    !allowedEmails.includes(email.toLowerCase())
  ) {
    await revokeGoogleToken(refreshToken || accessToken, fetchImpl);
    return errorRedirect("unauthorized");
  }

  const sessionPayload: SessionPayload = {
    email,
    accessToken,
    accessExpiresAt:
      Date.now() + Math.max(60, (tokenJson.expires_in ?? 3600) - 60) * 1000,
    refreshToken,
    sessionExpiresAt: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const encryptedSession = await encryptCookiePayload(
    sessionPayload,
    sessionSecret
  );
  const sessionCookie = buildCookie(SESSION_COOKIE, encryptedSession, {
    maxAge: SESSION_TTL_SECONDS,
    path: "/",
    secure: isSecure,
  });

  return redirectResponse(`${url.origin}/bug-sheets`, [
    clearStateCookie,
    sessionCookie,
  ]);
}

async function handleAuthLogout(
  request: Request,
  url: URL,
  env: WorkerEnv,
  isSecure: boolean,
  fetchImpl: typeof fetch
): Promise<Response> {
  if (request.method !== "POST" && request.method !== "PATCH") {
    return jsonResponse({ error: "Method not allowed." }, 405, {
      Allow: "POST, PATCH",
    });
  }
  if (!hasValidOrigin(request, url)) {
    return jsonResponse({ error: "Forbidden origin." }, 403);
  }

  const sessionSecret = (env.SESSION_SECRET ?? "").trim();
  if (sessionSecret.length >= 16) {
    const cookies = parseCookies(request.headers.get("Cookie"));
    const rawSession = cookies[SESSION_COOKIE] ?? "";
    if (rawSession) {
      const session = await decryptCookiePayload<SessionPayload>(
        rawSession,
        sessionSecret
      );
      if (session) {
        await revokeGoogleToken(
          session.refreshToken || session.accessToken,
          fetchImpl
        );
      }
    }
  }

  const clearSessionCookie = buildCookie(SESSION_COOKIE, "", {
    maxAge: 0,
    path: "/",
    secure: isSecure,
  });
  return jsonResponse({ ok: true }, 200, undefined, [clearSessionCookie]);
}

async function refreshAccessToken(
  session: SessionPayload,
  env: WorkerEnv,
  fetchImpl: typeof fetch
): Promise<SessionPayload | null> {
  const clientId = (env.GOOGLE_CLIENT_ID ?? "").trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET ?? "").trim();
  if (!session.refreshToken || !clientId || !clientSecret) {
    return null;
  }

  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: session.refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });
  if (!res.ok) return null;

  let json: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  try {
    json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
  } catch {
    return null;
  }

  if (typeof json.access_token !== "string" || !json.access_token) {
    return null;
  }

  return {
    email: session.email,
    accessToken: json.access_token,
    accessExpiresAt:
      Date.now() + Math.max(60, (json.expires_in ?? 3600) - 60) * 1000,
    refreshToken:
      typeof json.refresh_token === "string" && json.refresh_token
        ? json.refresh_token
        : session.refreshToken,
    sessionExpiresAt: session.sessionExpiresAt,
  };
}

/**
 * Verifies the encrypted 24h HttpOnly session cookie, refreshes Google access tokens
 * transparently when needed, enforces ALLOWED_EMAILS, and proxies Google Sheets reads.
 */
export async function handleBugSheetsApi(
  request: Request,
  env: WorkerEnv,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const url = new URL(request.url);
  const isSecure = url.protocol === "https:";
  const clearSessionCookie = buildCookie(SESSION_COOKIE, "", {
    maxAge: 0,
    path: "/",
    secure: isSecure,
  });

  if (request.method !== "POST" && request.method !== "PATCH") {
    return jsonResponse({ error: "Method not allowed." }, 405, {
      Allow: "POST, PATCH",
    });
  }
  if (!hasValidOrigin(request, url)) {
    return jsonResponse({ error: "Forbidden origin." }, 403);
  }
  const contentType = request.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse(
      { error: "Content-Type must be application/json." },
      415
    );
  }

  const sessionSecret = (env.SESSION_SECRET ?? "").trim();
  const allowedEmails = parseAllowedEmails(env.ALLOWED_EMAILS);
  if (sessionSecret.length < 16 || allowedEmails.length === 0) {
    return jsonResponse(
      {
        error:
          "Server misconfigured: SESSION_SECRET or ALLOWED_EMAILS secret is not set.",
      },
      500
    );
  }

  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawSession = cookies[SESSION_COOKIE] ?? "";
  const session = rawSession
    ? await decryptCookiePayload<SessionPayload>(rawSession, sessionSecret)
    : null;

  if (!session || session.sessionExpiresAt <= Date.now()) {
    return jsonResponse(
      { error: "Session expired. Sign in with Google again." },
      401,
      undefined,
      rawSession ? [clearSessionCookie] : undefined
    );
  }

  if (!allowedEmails.includes(session.email.toLowerCase())) {
    return jsonResponse(
      { error: "Access denied. This Google account is not authorized." },
      403,
      undefined,
      [clearSessionCookie]
    );
  }

  let body: Record<string, unknown> = {};
  const rawBody = (await request.text()).trim();
  if (rawBody) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }
    body = parsed as Record<string, unknown>;
  }

  const rawSheetId =
    (typeof body.sheetId === "string" ? body.sheetId.trim() : "") ||
    (env.BUG_SHEET_ID ?? "").trim();
  const sheetId = extractSpreadsheetId(rawSheetId);
  if (!sheetId) {
    return jsonResponse(
      {
        error:
          "Spreadsheet ID is not configured. Set BUG_SHEET_ID secret in Cloudflare or paste one in Settings.",
      },
      400
    );
  }
  if (!/^[a-zA-Z0-9-_]{10,128}$/.test(sheetId)) {
    return jsonResponse({ error: "Invalid Spreadsheet ID format." }, 400);
  }

  const sheetTab =
    (typeof body.sheetTab === "string" ? body.sheetTab.trim() : "") ||
    (env.BUG_SHEET_TAB ?? "").trim() ||
    "Bugs Management";
  if (sheetTab.length > 100 || /[!\r\n]/.test(sheetTab)) {
    return jsonResponse({ error: "Invalid sheet tab name." }, 400);
  }

  let activeSession = session;
  let didRefresh = false;
  if (Date.now() >= activeSession.accessExpiresAt) {
    const refreshed = await refreshAccessToken(activeSession, env, fetchImpl);
    if (!refreshed) {
      return jsonResponse(
        { error: "Google session expired. Sign in with Google again." },
        401,
        undefined,
        [clearSessionCookie]
      );
    }
    activeSession = refreshed;
    didRefresh = true;
  }

  const escapedTab = sheetTab.replace(/'/g, "''");

  const buildUpdatedCookies = async (): Promise<string[] | undefined> => {
    if (!didRefresh) return undefined;
    const remainingSec = Math.max(
      1,
      Math.floor((activeSession.sessionExpiresAt - Date.now()) / 1000)
    );
    const updatedToken = await encryptCookiePayload(
      activeSession,
      sessionSecret
    );
    return [
      buildCookie(SESSION_COOKIE, updatedToken, {
        maxAge: remainingSec,
        path: "/",
        secure: isSecure,
      }),
    ];
  };

  const fetchSheetsWithRefresh = async (
    targetUrl: string,
    init?: RequestInit
  ): Promise<Response> => {
    const buildHeaders = (token: string) => {
      const hdrs = new Headers(init?.headers);
      hdrs.set("Authorization", `Bearer ${token}`);
      return hdrs;
    };
    let res = await fetchImpl(targetUrl, {
      ...init,
      headers: buildHeaders(activeSession.accessToken),
    });
    if (res.status === 401 && !didRefresh && activeSession.refreshToken) {
      const refreshed = await refreshAccessToken(
        activeSession,
        env,
        fetchImpl
      );
      if (refreshed) {
        activeSession = refreshed;
        didRefresh = true;
        res = await fetchImpl(targetUrl, {
          ...init,
          headers: buildHeaders(activeSession.accessToken),
        });
      }
    }
    return res;
  };

  const mapSheetsErrorResponse = async (
    res: Response,
    writeMode: boolean
  ): Promise<Response> => {
    const detail = await readSafeErrorMessage(res);
    if (res.status === 401) {
      return jsonResponse(
        { error: `Google session expired. Sign in with Google again.${detail}` },
        401,
        undefined,
        [clearSessionCookie]
      );
    }
    if (res.status === 403) {
      const msg = writeMode
        ? `Write permission denied (403). Sign out and sign in again to grant edit scope, and verify your Google account has Editor access to this sheet.${detail}`
        : `Access denied (403). Confirm your Google account has view access to this sheet and Google Sheets API is enabled.${detail}`;
      return jsonResponse(
        { error: msg },
        403,
        undefined,
        await buildUpdatedCookies()
      );
    }
    if (res.status === 404) {
      return jsonResponse(
        {
          error: `Spreadsheet or tab not found (404). Check BUG_SHEET_ID and tab name.${detail}`,
        },
        404,
        undefined,
        await buildUpdatedCookies()
      );
    }
    return jsonResponse(
      { error: `Google Sheets API error ${res.status}${detail}` },
      502,
      undefined,
      await buildUpdatedCookies()
    );
  };

  if (request.method === "PATCH") {
    const rowNumber = body.rowNumber;
    if (
      typeof rowNumber !== "number" ||
      !Number.isSafeInteger(rowNumber) ||
      rowNumber < 2 ||
      rowNumber > 100000
    ) {
      return jsonResponse(
        { error: "Invalid row number." },
        400,
        undefined,
        await buildUpdatedCookies()
      );
    }

    const nextStatus = body.status;
    if (typeof nextStatus !== "string" || !isEditableBugStatus(nextStatus)) {
      return jsonResponse(
        { error: "Invalid status value." },
        400,
        undefined,
        await buildUpdatedCookies()
      );
    }

    const expectedTimestamp = body.expectedTimestamp;
    const expectedReporter = body.expectedReporter;
    if (
      typeof expectedTimestamp !== "string" ||
      typeof expectedReporter !== "string"
    ) {
      return jsonResponse(
        { error: "Missing row verification fields." },
        400,
        undefined,
        await buildUpdatedCookies()
      );
    }

    const verifyRange = encodeURIComponent(
      `'${escapedTab}'!A${rowNumber}:B${rowNumber}`
    );
    const verifyUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${verifyRange}?majorDimension=ROWS`;
    const verifyRes = await fetchSheetsWithRefresh(verifyUrl);
    if (!verifyRes.ok) {
      return mapSheetsErrorResponse(verifyRes, true);
    }

    const verifyData = (await verifyRes.json()) as { values?: string[][] };
    const verifyRow = verifyData.values?.[0] ?? [];
    const actualTs = (verifyRow[0] ?? "").toString().trim();
    const actualReporter = (verifyRow[1] ?? "").toString().trim();
    if (
      actualTs !== expectedTimestamp.trim() ||
      actualReporter !== expectedReporter.trim()
    ) {
      return jsonResponse(
        {
          error: `Row #${rowNumber} changed in Google Sheets. Reloading sheet to avoid overwriting the wrong ticket.`,
        },
        409,
        undefined,
        await buildUpdatedCookies()
      );
    }

    const cellValue = statusToSheetCellValue(nextStatus);
    const writeRange = encodeURIComponent(`'${escapedTab}'!J${rowNumber}`);
    const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${writeRange}?valueInputOption=RAW`;
    const writeRes = await fetchSheetsWithRefresh(writeUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: [[cellValue]] }),
    });
    if (!writeRes.ok) {
      return mapSheetsErrorResponse(writeRes, true);
    }

    return jsonResponse(
      {
        ok: true,
        rowNumber,
        status: nextStatus,
        rawStatus: cellValue,
      },
      200,
      undefined,
      await buildUpdatedCookies()
    );
  }

  const range = encodeURIComponent(`'${escapedTab}'!A:O`);
  const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}?majorDimension=ROWS`;

  const sheetsRes = await fetchSheetsWithRefresh(sheetsUrl);
  if (!sheetsRes.ok) {
    return mapSheetsErrorResponse(sheetsRes, false);
  }

  const data = (await sheetsRes.json()) as { values?: string[][] };
  return jsonResponse(
    {
      values: data.values ?? [],
      sheetTab,
      sheetUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
      email: activeSession.email,
      sessionExpiresAt: activeSession.sessionExpiresAt,
    },
    200,
    undefined,
    await buildUpdatedCookies()
  );
}

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const url = new URL(request.url);
  const isSecure = url.protocol === "https:";

  if (url.pathname === "/api/auth/login") {
    return handleAuthLogin(url, env, isSecure);
  }
  if (url.pathname === "/api/auth/callback") {
    return handleAuthCallback(request, url, env, isSecure, fetchImpl);
  }
  if (url.pathname === "/api/auth/logout") {
    return handleAuthLogout(request, url, env, isSecure, fetchImpl);
  }
  if (url.pathname === "/api/bug-sheets") {
    return handleBugSheetsApi(request, env, fetchImpl);
  }
  return env.ASSETS.fetch(request);
}

const worker = {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleWorkerRequest(request, env);
  },
};

export default worker;
