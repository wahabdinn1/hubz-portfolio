export type BugStatus =
  | "Empty"
  | "To-Do"
  | "Need Clarity"
  | "In - Progress"
  | "Not A Bug"
  | "Done"
  | "On Hold"
  | "Deprecated"
  | "Not Live"
  | "Other";

export type StatusFilter = "open" | "not_done" | "all" | BugStatus;

export type TextToken =
  | { type: "text"; value: string }
  | { type: "url"; value: string; href: string }
  | { type: "email"; value: string }
  | { type: "ticket"; value: string; rowNumber: number }
  | { type: "handle"; value: string };

export type BugModule =
  | "KOL Pool Identity & Missing Profiles"
  | "BAI to IAI Sync"
  | "Onboarding & Registration"
  | "Add Creator to Campaign"
  | "Creator Info Email Editing"
  | "Payment, Batch Billing & Finance"
  | "Content Validation & Annotations"
  | "Content & Live Link Upload"
  | "Contract Upload & eContract"
  | "Platform Access & Dashboard";

export const BUG_MODULES: readonly BugModule[] = [
  "KOL Pool Identity & Missing Profiles",
  "BAI to IAI Sync",
  "Onboarding & Registration",
  "Add Creator to Campaign",
  "Creator Info Email Editing",
  "Payment, Batch Billing & Finance",
  "Content Validation & Annotations",
  "Content & Live Link Upload",
  "Contract Upload & eContract",
  "Platform Access & Dashboard",
] as const;

export const STATUS_ORDER: readonly BugStatus[] = [
  "Empty",
  "To-Do",
  "Need Clarity",
  "In - Progress",
  "Not A Bug",
  "On Hold",
  "Not Live",
  "Deprecated",
  "Done",
  "Other",
] as const;

export type EditableBugStatus = Exclude<BugStatus, "Other">;

export const EDITABLE_STATUSES: readonly EditableBugStatus[] = [
  "Empty",
  "To-Do",
  "Need Clarity",
  "In - Progress",
  "Not A Bug",
  "On Hold",
  "Not Live",
  "Deprecated",
  "Done",
] as const;

export function isEditableBugStatus(value: string): value is EditableBugStatus {
  return (EDITABLE_STATUSES as readonly string[]).includes(value);
}

export function statusToSheetCellValue(status: EditableBugStatus): string {
  return status === "Empty" ? "" : status;
}

export interface BugTicket {
  rowNumber: number;
  timestampRaw: string;
  dateIso: string; // YYYY-MM-DD or ""
  monthKey: string; // YYYY-MM or ""
  dateMs: number;
  reporter: string;
  requestType: "Bug" | "Feature";
  rawCategory: string;
  description: string;
  displayText: string;
  headline: string;
  descriptionSwapped: boolean;
  mediaLinks: string[];
  ccEmail: string;
  market: string;
  marketCode: string;
  status: BugStatus;
  rawStatus: string;
  assignedTo: string;
  deadline: string;
  resolvedDate: string;
  remarks: string;
  module: BugModule;
  isOpen: boolean;
}

const MARKET_NORMALIZE: Record<string, { name: string; code: string }> = {
  indonesia: { name: "Indonesia", code: "ID" },
  vietnam: { name: "Vietnam", code: "VN" },
  phillipines: { name: "Philippines", code: "PH" },
  philippines: { name: "Philippines", code: "PH" },
  singapore: { name: "Singapore", code: "SG" },
  australia: { name: "Australia", code: "AU" },
  malaysia: { name: "Malaysia", code: "MY" },
};

const EMAIL_ONLY_RE = /^[\w.+-]+@[\w.-]+\.\w+$/;

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

export function parseSheetDate(raw: string): {
  dateIso: string;
  monthKey: string;
  dateMs: number;
} {
  const s = raw.trim();
  if (!s) return { dateIso: "", monthKey: "", dateMs: 0 };

  // Primary format in Bugs Management sheet: DD/MM/YYYY HH:MM:SS (or DD/MM/YYYY)
  const dmy = s.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = Number(dmy[3]);
    const hour = Number(dmy[4] ?? 0);
    const min = Number(dmy[5] ?? 0);
    const sec = Number(dmy[6] ?? 0);

    // Sheet uses DD/MM/YYYY; fall back to MM/DD/YYYY only if second > 12
    const day = second > 12 ? second : first;
    const month = second > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const ms = Date.UTC(year, month - 1, day, hour, min, sec);
      const check = new Date(ms);
      if (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day
      ) {
        const mm = String(month).padStart(2, "0");
        const dd = String(day).padStart(2, "0");
        return {
          dateIso: `${year}-${mm}-${dd}`,
          monthKey: `${year}-${mm}`,
          dateMs: ms,
        };
      }
    }
  }

  // ISO format fallback: YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    return {
      dateIso: `${iso[1]}-${iso[2]}-${iso[3]}`,
      monthKey: `${iso[1]}-${iso[2]}`,
      dateMs: Date.UTC(year, month - 1, day),
    };
  }

  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return { dateIso: `${y}-${m}-${day}`, monthKey: `${y}-${m}`, dateMs: parsed };
  }

  return { dateIso: "", monthKey: "", dateMs: 0 };
}

export function formatLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isTicketNewToday(
  dateIso: string,
  todayIso: string = formatLocalDateIso()
): boolean {
  return Boolean(dateIso) && dateIso === todayIso;
}

export function normalizeStatus(raw: string): BugStatus {
  const s = raw.trim();
  if (!s) return "Empty";
  const lower = s.toLowerCase();
  if (lower === "done") return "Done";
  if (lower === "to-do" || lower === "todo" || lower === "to do") return "To-Do";
  if (lower === "need clarity") return "Need Clarity";
  if (lower.includes("progress")) return "In - Progress";
  if (lower === "not a bug") return "Not A Bug";
  if (lower === "on hold") return "On Hold";
  if (lower === "deprecated") return "Deprecated";
  if (lower === "not live") return "Not Live";
  return "Other";
}

export function normalizeRequestType(raw: string): "Bug" | "Feature" {
  return raw.trim().toLowerCase().includes("feature") ? "Feature" : "Bug";
}

export function isOpenStatus(status: BugStatus): boolean {
  return status !== "Done" && status !== "Not A Bug";
}

export function statusMatches(status: BugStatus, filter: StatusFilter): boolean {
  if (filter === "open") return isOpenStatus(status);
  if (filter === "not_done") return status !== "Done";
  if (filter === "all") return true;
  return status === filter;
}

export function normalizeMarket(raw: string): { name: string; code: string } {
  const s = raw.trim();
  if (!s) return { name: "Unknown", code: "??" };
  const known = MARKET_NORMALIZE[s.toLowerCase()];
  if (known) return known;
  return { name: s, code: s.slice(0, 2).toUpperCase() };
}

export function extractUrls(raw: string): string[] {
  if (!raw) return [];
  const matches = raw.match(/https?:\/\/[^\s,]+/g);
  return matches ? matches.map((u) => u.replace(/[),.;]+$/, "")) : [];
}

export function classifyModule(rawCategory: string, description: string): BugModule {
  const cat = rawCategory.trim().toLowerCase();
  const desc = description.trim().toLowerCase();
  const text = `${cat} ${desc}`;

  // 1. Creator Info Email Editing
  if (
    /creator info.*email|email.*creator info|creator info edit|update.*email.*creator info|cannot be edited.*creator info|match the email.*creator info/.test(
      text
    )
  ) {
    return "Creator Info Email Editing";
  }

  // 2. Contract Upload & eContract (MOU / VAT / VNPT / SOW / LIQ)
  if (
    /failed to create directories|vnpt|econtract|signed mou|upload.*mou|contract upload|upload.*sow|upload.*liq|vat invoice|upload.*contract/.test(
      text
    )
  ) {
    return "Contract Upload & eContract";
  }

  // 3. Content & Live Link Upload
  if (
    /live\s*link|livelink|bulk-live-links|upload.*post link|upload.*video|upload.*demo|tiktok video could not be found|link.*expir|drive link.*livestream|youtube.*shorts|submit.*live link|upload.*content.*internal server/.test(
      text
    )
  ) {
    return "Content & Live Link Upload";
  }

  // 4. BAI to IAI Sync
  if (
    /brand\.?\s*ai|b\.?\s*ai|\bbai\b|grid.*not reflect|synced.*not|not.*reflect.*iai|not.*show.*iai|campaigns\/list|pending kol/.test(
      text
    )
  ) {
    return "BAI to IAI Sync";
  }

  // 5. Payment, Batch Billing & Finance
  if (
    /batch\s*bill|autobatch|auto\s*batch|send to batch|paypac|payment processor|finance dashboard|payment proof|payout|double-counted|payment panel.*(batch|not showing|missing)|delivery date must not be before/.test(
      text
    )
  ) {
    return "Payment, Batch Billing & Finance";
  }

  // 6. KOL Pool Identity, Mix-ups & Missing Profiles
  if (
    /kol\s*pool|mix\s*up|mixed up|mixmatch|disappear|missing.*pool|erased|wiped|kol's type|type.*company.*individual|individual.*company|bank account name|bank name.*error|bank details.*not sync|two creator.*same email|same email.*2 times|same talent|reset.*kol data|displays?.*instead|wrong kol|different kol/.test(
      text
    )
  ) {
    return "KOL Pool Identity & Missing Profiles";
  }

  // 7. Onboarding & Registration
  if (
    /onboard|token mismatch|zalo|otp|submit button|continue button|5 talents|more than 5 kol|5 social handles|re-onboard|bank list/.test(
      text
    )
  ) {
    return "Onboarding & Registration";
  }

  // 8. Add Creator to Campaign
  if (
    /add.*creator|add.*kol|host.*kol|host.*koc|host iai|kol.*hosting|0 creator|no creator|not displaying any creators|remove handle|live date.*payment mode/.test(
      text
    )
  ) {
    return "Add Creator to Campaign";
  }

  // 9. Content Validation & Annotations
  if (
    /content validation|annotation|comment|version\s*[12]|script|brief|report overview|add a planner|push demo|photo carousel|audio only/.test(
      text
    )
  ) {
    return "Content Validation & Annotations";
  }

  // 10. Platform Access & Dashboard
  return "Platform Access & Dashboard";
}

export function extractTicketHeadline(text: string, rawCategory: string): string {
  const cleanedLines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((line) =>
      line.replace(
        /^(?:hi|hello|halo|dear|good\s+(?:morning|afternoon|evening))(?:\s+(?:iai|vp|support|all))?\s*(?:team|all|guys)?\s*[,!:.-]*\s*/i,
        ""
      )
    )
    .filter(
      (line) =>
        line.length > 0 &&
        !/^(?:thank\s*you|thanks|best\s*regards|regards|kindly\s+help)/i.test(
          line
        )
    );

  let best = cleanedLines[0] ?? "";
  if (best.length < 18 && cleanedLines.length > 1) {
    best = `${best} ${cleanedLines[1]}`.trim();
  }
  if (!best) {
    best = rawCategory.trim() || "(No description in sheet)";
  }
  return best.length > 115 ? `${best.slice(0, 112).trimEnd()}...` : best;
}

export function parseSheetValues(values: string[][]): BugTicket[] {
  if (!values || values.length <= 1) return [];

  const tickets: BugTicket[] = [];
  // Row 0 is header (GSheet row 1); row i corresponds to GSheet row i + 1
  for (let i = 1; i < values.length; i++) {
    const row = values[i] ?? [];
    const cell = (idx: number) => (row[idx] ?? "").toString().trim();

    const timestampRaw = cell(0);
    const reporter = cell(1);
    const rawCategory = cell(4);
    const description = cell(5);

    // Skip completely empty trailing rows
    if (!timestampRaw && !reporter && !rawCategory && !description) {
      continue;
    }

    const { dateIso, monthKey, dateMs } = parseSheetDate(timestampRaw);
    const { name: market, code: marketCode } = normalizeMarket(cell(8));
    const rawStatus = cell(9);
    const status = normalizeStatus(rawStatus);
    const requestType = normalizeRequestType(cell(2));

    const descIsBlankOrEmail = !description || EMAIL_ONLY_RE.test(description);
    const descriptionSwapped = descIsBlankOrEmail && rawCategory.length > 20;
    const displayText = descIsBlankOrEmail
      ? rawCategory || description || "(No description in sheet; check Drive attachment)"
      : description;

    const bugModule = classifyModule(rawCategory, description);
    const isOpen = isOpenStatus(status);
    const headline = extractTicketHeadline(displayText, rawCategory);

    tickets.push({
      rowNumber: i + 1,
      timestampRaw,
      dateIso,
      monthKey,
      dateMs,
      reporter,
      requestType,
      rawCategory,
      description,
      displayText,
      headline,
      descriptionSwapped,
      mediaLinks: extractUrls(cell(6)),
      ccEmail: cell(7),
      market,
      marketCode,
      status,
      rawStatus,
      assignedTo: cell(11),
      deadline: cell(12),
      resolvedDate: cell(13),
      remarks: cell(14),
      module: bugModule,
      isOpen,
    });
  }

  return tickets;
}

export function formatForWhatsApp(
  tickets: BugTicket[],
  headerTitle: string,
  groupBy: "status" | "module" | "flat"
): string {
  const compact = (text: string, max = 180) => {
    const oneLine = text.replace(/\s+/g, " ").trim();
    return oneLine.length > max ? `${oneLine.slice(0, max - 3)}...` : oneLine;
  };

  const formatLine = (t: BugTicket, showStatus: boolean) => {
    const statusTag = showStatus && t.status !== "Empty" ? ` (${t.status})` : "";
    const featTag = t.requestType === "Feature" ? " [Feature]" : "";
    const line = `- #${t.rowNumber} [${t.marketCode}]${statusTag}${featTag} | ${t.dateIso || "No date"} | ${compact(t.displayText)}`;
    if (t.remarks) {
      return `${line}\n  Vendor: ${compact(t.remarks, 140)}`;
    }
    return line;
  };

  const trimmedHeader = headerTitle.trim();
  const out: string[] = trimmedHeader
    ? [
        `*${trimmedHeader}* (${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"})`,
        "",
      ]
    : [];

  if (groupBy === "flat") {
    for (const t of tickets) out.push(formatLine(t, true));
    return out.join("\n").trim();
  }

  if (groupBy === "status") {
    for (const st of STATUS_ORDER) {
      const group = tickets.filter((t) => t.status === st);
      if (!group.length) continue;
      out.push(`*${st} (${group.length})*`);
      for (const t of group) out.push(formatLine(t, false));
      out.push("");
    }
    return out.join("\n").trim();
  }

  for (const mod of BUG_MODULES) {
    const group = tickets.filter((t) => t.module === mod);
    if (!group.length) continue;
    out.push(`*${mod} (${group.length})*`);
    for (const t of group) out.push(formatLine(t, true));
    out.push("");
  }
  return out.join("\n").trim();
}

export function collapseBlankLines(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const RICH_TOKEN_RE =
  /(https?:\/\/[^\s<>]+)|([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})|#(\d{1,6})\b|@([a-zA-Z0-9_][a-zA-Z0-9._]{1,29})/g;

function trimUrlTrailing(rawUrl: string): { url: string; trailing: string } {
  let url = rawUrl;
  let trailing = "";
  while (url.length > 0) {
    const last = url[url.length - 1];
    if (/[.,;:!?'"]/.test(last)) {
      trailing = last + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (last === ")") {
      const opens = (url.match(/\(/g) ?? []).length;
      const closes = (url.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = `)${trailing}`;
        url = url.slice(0, -1);
        continue;
      }
    }
    if (last === "]") {
      const opens = (url.match(/\[/g) ?? []).length;
      const closes = (url.match(/\]/g) ?? []).length;
      if (closes > opens) {
        trailing = `]${trailing}`;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return { url, trailing };
}

export function tokenizeRichText(text: string): TextToken[] {
  const tokens: TextToken[] = [];
  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === "text") {
      prev.value += chunk;
    } else {
      tokens.push({ type: "text", value: chunk });
    }
  };

  let lastIdx = 0;
  for (const match of text.matchAll(RICH_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIdx) {
      pushText(text.slice(lastIdx, idx));
    }

    const full = match[0];
    const urlMatch = match[1];
    const emailMatch = match[2];
    const ticketDigits = match[3];
    const handleBody = match[4];

    if (urlMatch) {
      const { url, trailing } = trimUrlTrailing(urlMatch);
      let validHref: string | null = null;
      try {
        const parsed = new URL(url);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          validHref = url;
        }
      } catch {
        validHref = null;
      }
      if (validHref) {
        tokens.push({ type: "url", value: url, href: validHref });
        pushText(trailing);
      } else {
        pushText(full);
      }
    } else if (emailMatch) {
      tokens.push({ type: "email", value: emailMatch });
    } else if (ticketDigits) {
      const rowNumber = Number(ticketDigits);
      const validBoundary = idx === 0 || !/[a-zA-Z0-9_]/.test(text[idx - 1]);
      if (validBoundary && rowNumber >= 1) {
        tokens.push({ type: "ticket", value: full, rowNumber });
      } else {
        pushText(full);
      }
    } else if (handleBody) {
      const validBoundary = idx === 0 || !/[a-zA-Z0-9._%+-]/.test(text[idx - 1]);
      const clean = `@${handleBody}`.replace(/\.+$/, "");
      const trailing = `@${handleBody}`.slice(clean.length);
      if (validBoundary && clean.length >= 3) {
        tokens.push({ type: "handle", value: clean });
        pushText(trailing);
      } else {
        pushText(full);
      }
    }

    lastIdx = idx + full.length;
  }

  if (lastIdx < text.length) {
    pushText(text.slice(lastIdx));
  }

  return tokens;
}
