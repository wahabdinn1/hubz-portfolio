import { extractSpreadsheetId } from "./lib/bug-sheets";

export interface AssetsBinding {
  fetch: (request: Request | string) => Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetsBinding;
  BUG_SHEET_ID?: string;
  BUG_SHEET_TAB?: string;
  ALLOWED_EMAILS?: string;
}

function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

async function readSafeErrorMessage(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { error?: { message?: string } };
    return json?.error?.message ? ` (${json.error.message})` : "";
  } catch {
    return "";
  }
}

/**
 * Verifies Google OAuth identity, enforces ALLOWED_EMAILS, and proxies
 * Google Sheets reads using server-held BUG_SHEET_ID / BUG_SHEET_TAB secrets.
 */
export async function handleBugSheetsApi(
  request: Request,
  env: WorkerEnv,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, { Allow: "POST" });
  }

  const authHeader = request.headers.get("Authorization") ?? "";
  const tokenMatch = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "Missing Google OAuth access token." }, 401);
  }
  const token = tokenMatch[1];

  const userRes = await fetchImpl(
    "https://www.googleapis.com/oauth2/v3/userinfo",
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!userRes.ok) {
    return jsonResponse(
      {
        error:
          "Google session expired or missing email permission. Sign in with Google again.",
      },
      401
    );
  }

  let userInfo: { email?: string; email_verified?: boolean };
  try {
    userInfo = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };
  } catch {
    return jsonResponse(
      { error: "Failed to verify Google account profile." },
      401
    );
  }

  const email = typeof userInfo.email === "string" ? userInfo.email.trim() : "";
  if (!email || userInfo.email_verified !== true) {
    return jsonResponse(
      { error: "Google account email is not verified." },
      403
    );
  }

  const allowedEmails = (env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (allowedEmails.length === 0) {
    return jsonResponse(
      { error: "Server misconfigured: ALLOWED_EMAILS secret is not set." },
      500
    );
  }

  if (!allowedEmails.includes(email.toLowerCase())) {
    return jsonResponse(
      { error: "Access denied. This Google account is not authorized." },
      403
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

  const escapedTab = sheetTab.replace(/'/g, "''");
  const range = encodeURIComponent(`'${escapedTab}'!A:O`);
  const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}?majorDimension=ROWS`;

  const sheetsRes = await fetchImpl(sheetsUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!sheetsRes.ok) {
    const detail = await readSafeErrorMessage(sheetsRes);
    if (sheetsRes.status === 401) {
      return jsonResponse(
        { error: `Google session expired. Sign in with Google again.${detail}` },
        401
      );
    }
    if (sheetsRes.status === 403) {
      return jsonResponse(
        {
          error: `Access denied (403). Confirm your Google account has view access to this sheet and Google Sheets API is enabled.${detail}`,
        },
        403
      );
    }
    if (sheetsRes.status === 404) {
      return jsonResponse(
        {
          error: `Spreadsheet or tab not found (404). Check BUG_SHEET_ID and tab name.${detail}`,
        },
        404
      );
    }
    return jsonResponse(
      { error: `Google Sheets API error ${sheetsRes.status}${detail}` },
      502
    );
  }

  const data = (await sheetsRes.json()) as { values?: string[][] };
  return jsonResponse(
    {
      values: data.values ?? [],
      sheetTab,
      sheetUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
    },
    200
  );
}

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/bug-sheets") {
      return handleBugSheetsApi(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

export default worker;
