"use client";

import * as React from "react";
import Script from "next/script";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Filter,
  LogIn,
  LogOut,
  Paperclip,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BUG_MODULES,
  STATUS_ORDER,
  extractSpreadsheetId,
  formatForWhatsApp,
  parseSheetValues,
  type BugModule,
  type BugStatus,
  type BugTicket,
} from "@/lib/bug-sheets";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (override?: { prompt?: string }) => void;
          };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

const DEFAULT_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const DEFAULT_SHEET_ID = process.env.NEXT_PUBLIC_BUG_SHEET_ID ?? "";
const DEFAULT_SHEET_TAB =
  process.env.NEXT_PUBLIC_BUG_SHEET_TAB ?? "Bugs Management";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";

const LS_KEYS = {
  sheetId: "hubz_bug_sheets_id",
  sheetTab: "hubz_bug_sheets_tab",
  clientId: "hubz_bug_sheets_client_id",
};

type StatusFilter = "open" | "not_done" | "all" | BugStatus;
type GroupMode = "status" | "module" | "flat";
type SortDir = "newest" | "oldest";

function statusTone(status: BugStatus): string {
  switch (status) {
    case "Empty":
      return "bg-coral text-foreground";
    case "To-Do":
      return "bg-main text-foreground";
    case "Need Clarity":
      return "bg-violet text-foreground";
    case "In - Progress":
      return "bg-sky-300 text-foreground";
    case "Done":
      return "bg-mint text-foreground";
    case "Not A Bug":
      return "bg-neutral-200 text-foreground";
    default:
      return "bg-secondary-background text-foreground";
  }
}

function getLatestThreeMonths(tickets: BugTicket[]): Set<string> {
  const months = Array.from(
    new Set(tickets.map((t) => t.monthKey).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));
  return new Set(months.slice(0, 3));
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${y}` : ym;
}

function readLocal(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function BugSheetsDashboard() {
  const [clientId, setClientId] = React.useState(() =>
    readLocal(LS_KEYS.clientId, DEFAULT_CLIENT_ID)
  );
  const [sheetIdInput, setSheetIdInput] = React.useState(() =>
    readLocal(LS_KEYS.sheetId, DEFAULT_SHEET_ID)
  );
  const [sheetTab, setSheetTab] = React.useState(() =>
    readLocal(LS_KEYS.sheetTab, DEFAULT_SHEET_TAB)
  );
  const [showSettings, setShowSettings] = React.useState(false);

  const [gisReady, setGisReady] = React.useState(false);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [tickets, setTickets] = React.useState<BugTicket[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSynced, setLastSynced] = React.useState<string | null>(null);

  // Filters
  const [period, setPeriod] = React.useState<string>("last3");
  const [market, setMarket] = React.useState<string>("Indonesia");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("open");
  const [moduleFilter, setModuleFilter] = React.useState<string>("all");
  const [requestTypeFilter, setRequestTypeFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const [groupBy, setGroupBy] = React.useState<GroupMode>("status");
  const [sortDir, setSortDir] = React.useState<SortDir>("newest");

  // UI feedback
  const [copiedWa, setCopiedWa] = React.useState(false);
  const [copiedRow, setCopiedRow] = React.useState<number | null>(null);
  const [expandedRows, setExpandedRows] = React.useState<Set<number>>(new Set());
  const [renderLimitState, setRenderLimitState] = React.useState<{
    key: string;
    limit: number;
  }>({ key: "", limit: 120 });

  const filterKey = `${period}|${market}|${statusFilter}|${moduleFilter}|${requestTypeFilter}|${search}|${groupBy}|${sortDir}`;
  const renderLimit =
    renderLimitState.key === filterKey ? renderLimitState.limit : 120;

  const resolvedSheetId = React.useMemo(
    () => extractSpreadsheetId(sheetIdInput),
    [sheetIdInput]
  );

  const fetchSheetData = React.useCallback(
    async (token: string, sid: string, tab: string) => {
      if (!sid) {
        setError("Spreadsheet ID is empty. Open Sheet Settings to set it.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const range = encodeURIComponent(`${tab}!A:O`);
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sid)}/values/${range}?majorDimension=ROWS`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          let detail = "";
          try {
            const j = await res.json();
            detail = j?.error?.message ? ` (${j.error.message})` : "";
          } catch {
            // ignore json parse error
          }
          if (res.status === 401) {
            setAccessToken(null);
            throw new Error(
              `Google session expired. Click Sign in with Google again.${detail}`
            );
          }
          if (res.status === 403) {
            throw new Error(
              `Access denied (403). Confirm your Google account has view access to this sheet and Google Sheets API is enabled in GCP.${detail}`
            );
          }
          if (res.status === 404) {
            throw new Error(
              `Spreadsheet or tab "${tab}" not found (404). Check Spreadsheet ID and tab name in Settings.${detail}`
            );
          }
          throw new Error(`Google Sheets API error ${res.status}${detail}`);
        }

        const data = (await res.json()) as { values?: string[][] };
        const parsed = parseSheetValues(data.values ?? []);
        setTickets(parsed);
        setLastSynced(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load sheet data.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleSignIn = React.useCallback(
    (promptMode: "" | "consent" | "select_account" = "select_account") => {
      const cid = clientId.trim();
      if (!cid) {
        setShowSettings(true);
        setError("Google OAuth Client ID is missing. Paste it in Sheet Settings.");
        return;
      }
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        setError("Google Sign-In is still loading. Try again in a second.");
        return;
      }
      setError(null);
      const tokenClient = oauth2.initTokenClient({
        client_id: cid,
        scope: SHEETS_SCOPE,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            setError(
              resp.error_description ||
                resp.error ||
                "Google sign-in was cancelled or blocked."
            );
            return;
          }
          setAccessToken(resp.access_token);
          void fetchSheetData(resp.access_token, resolvedSheetId, sheetTab);
        },
        error_callback: (err) => {
          setError(
            err.message ||
              `Sign-in popup failed (${err.type ?? "unknown"}). Allow popups for this site.`
          );
        },
      });
      tokenClient.requestAccessToken({ prompt: promptMode });
    },
    [clientId, fetchSheetData, resolvedSheetId, sheetTab]
  );

  const handleSignOut = () => {
    if (accessToken && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(accessToken);
    }
    setAccessToken(null);
    setTickets([]);
    setLastSynced(null);
    setError(null);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(LS_KEYS.sheetId, sheetIdInput.trim());
      localStorage.setItem(LS_KEYS.sheetTab, sheetTab.trim() || DEFAULT_SHEET_TAB);
      localStorage.setItem(LS_KEYS.clientId, clientId.trim());
    } catch {
      // ignore storage errors
    }
    setShowSettings(false);
    if (accessToken) {
      void fetchSheetData(
        accessToken,
        extractSpreadsheetId(sheetIdInput),
        sheetTab.trim() || DEFAULT_SHEET_TAB
      );
    }
  };

  // Derived periods & markets
  const availableMonths = React.useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.monthKey).filter(Boolean))).sort(
      (a, b) => b.localeCompare(a)
    );
  }, [tickets]);

  const latestThreeMonths = React.useMemo(
    () => getLatestThreeMonths(tickets),
    [tickets]
  );

  // Base slice after Period filter (used for market & KPI counts)
  const periodTickets = React.useMemo(() => {
    if (period === "all") return tickets;
    if (period === "last3") {
      return tickets.filter((t) => latestThreeMonths.has(t.monthKey));
    }
    return tickets.filter((t) => t.monthKey === period);
  }, [tickets, period, latestThreeMonths]);

  // Slice after Period + Market (used for status KPI cards)
  const marketPeriodTickets = React.useMemo(() => {
    if (market === "all") return periodTickets;
    return periodTickets.filter((t) => t.market === market);
  }, [periodTickets, market]);

  const marketCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of periodTickets) {
      if (statusFilter === "open" && !t.isOpen) continue;
      if (statusFilter === "not_done" && t.status === "Done") continue;
      if (
        statusFilter !== "open" &&
        statusFilter !== "not_done" &&
        statusFilter !== "all" &&
        t.status !== statusFilter
      ) {
        continue;
      }
      map.set(t.market, (map.get(t.market) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [periodTickets, statusFilter]);

  const statusCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      open: 0,
      not_done: 0,
      all: marketPeriodTickets.length,
    };
    for (const st of STATUS_ORDER) counts[st] = 0;
    for (const t of marketPeriodTickets) {
      counts[t.status] = (counts[t.status] ?? 0) + 1;
      if (t.isOpen) counts.open += 1;
      if (t.status !== "Done") counts.not_done += 1;
    }
    return counts;
  }, [marketPeriodTickets]);

  // Final filtered + sorted tickets
  const filteredTickets = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const qNum = q.startsWith("#") ? q.slice(1) : q;

    const list = marketPeriodTickets.filter((t) => {
      if (statusFilter === "open" && !t.isOpen) return false;
      if (statusFilter === "not_done" && t.status === "Done") return false;
      if (
        statusFilter !== "open" &&
        statusFilter !== "not_done" &&
        statusFilter !== "all" &&
        t.status !== statusFilter
      ) {
        return false;
      }
      if (moduleFilter !== "all" && t.module !== moduleFilter) return false;
      if (requestTypeFilter !== "all" && t.requestType !== requestTypeFilter) {
        return false;
      }
      if (q) {
        const hay = [
          String(t.rowNumber),
          t.dateIso,
          t.market,
          t.marketCode,
          t.rawCategory,
          t.module,
          t.description,
          t.reporter,
          t.remarks,
          t.status,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q) && String(t.rowNumber) !== qNum) return false;
      }
      return true;
    });

    list.sort((a, b) =>
      sortDir === "newest" ? b.rowNumber - a.rowNumber : a.rowNumber - b.rowNumber
    );
    return list;
  }, [
    marketPeriodTickets,
    statusFilter,
    moduleFilter,
    requestTypeFilter,
    search,
    sortDir,
  ]);

  const moduleCounts = React.useMemo(() => {
    const map = new Map<BugModule, number>();
    for (const t of marketPeriodTickets) {
      if (statusFilter === "open" && !t.isOpen) continue;
      if (statusFilter === "not_done" && t.status === "Done") continue;
      if (
        statusFilter !== "open" &&
        statusFilter !== "not_done" &&
        statusFilter !== "all" &&
        t.status !== statusFilter
      ) {
        continue;
      }
      map.set(t.module, (map.get(t.module) ?? 0) + 1);
    }
    return map;
  }, [marketPeriodTickets, statusFilter]);

  const handleCopyWhatsApp = async () => {
    const mktLabel = market === "all" ? "All Markets" : market;
    const stLabel =
      statusFilter === "open"
        ? "Open"
        : statusFilter === "not_done"
          ? "Not Done"
          : statusFilter === "all"
            ? "All Statuses"
            : statusFilter;
    const modLabel = moduleFilter === "all" ? "" : ` - ${moduleFilter}`;
    const title = `Bug List: ${mktLabel} (${stLabel})${modLabel}`;
    const text = formatForWhatsApp(filteredTickets, title, groupBy);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      setError("Clipboard copy failed. Check browser permissions.");
    }
  };

  const handleCopyRowId = async (rowNumber: number) => {
    try {
      await navigator.clipboard.writeText(`#${rowNumber}`);
      setCopiedRow(rowNumber);
      setTimeout(() => setCopiedRow(null), 1200);
    } catch {
      // ignore
    }
  };

  const toggleExpand = (rowNumber: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  };

  const applyPreset = (
    preset: "id-open" | "all-open" | "live-link" | "creator-add" | "not-a-bug"
  ) => {
    setSearch("");
    setRequestTypeFilter("all");
    setSortDir("newest");
    if (preset === "id-open") {
      setPeriod("last3");
      setMarket("Indonesia");
      setStatusFilter("open");
      setModuleFilter("all");
      setGroupBy("status");
    } else if (preset === "all-open") {
      setPeriod("last3");
      setMarket("all");
      setStatusFilter("open");
      setModuleFilter("all");
      setGroupBy("module");
    } else if (preset === "live-link") {
      setPeriod("last3");
      setMarket("Indonesia");
      setStatusFilter("open");
      setModuleFilter("Content & Live Link Upload");
      setGroupBy("flat");
    } else if (preset === "creator-add") {
      setPeriod("last3");
      setMarket("Indonesia");
      setStatusFilter("open");
      setModuleFilter("Add Creator to Campaign");
      setGroupBy("flat");
    } else if (preset === "not-a-bug") {
      setPeriod("last3");
      setMarket("Indonesia");
      setStatusFilter("Not A Bug");
      setModuleFilter("all");
      setGroupBy("flat");
    }
  };

  const visibleTickets = filteredTickets.slice(0, renderLimit);
  const sheetUrl = resolvedSheetId
    ? `https://docs.google.com/spreadsheets/d/${resolvedSheetId}/edit`
    : null;

  const groupedSections = React.useMemo(() => {
    if (groupBy === "flat") {
      return [{ key: "all", title: "All matching tickets", items: visibleTickets }];
    }
    if (groupBy === "status") {
      const groups: { key: string; title: string; badgeClass?: string; items: BugTicket[] }[] = [];
      for (const st of STATUS_ORDER) {
        const items = visibleTickets.filter((t) => t.status === st);
        if (items.length) {
          groups.push({ key: st, title: st, badgeClass: statusTone(st), items });
        }
      }
      return groups;
    }
    const groups: { key: string; title: string; badgeClass?: string; items: BugTicket[] }[] = [];
    for (const mod of BUG_MODULES) {
      const items = visibleTickets.filter((t) => t.module === mod);
      if (items.length) {
        groups.push({ key: mod, title: mod, items });
      }
    }
    return groups;
  }, [groupBy, visibleTickets]);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setGisReady(true)}
        onError={() =>
          setError(
            "Failed to load Google Sign-In script. Check your internet connection."
          )
        }
      />
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header Bar */}
        <header className="rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl">Bug Sheets Viewer</h1>
                <Badge className="bg-mint font-mono text-xs font-bold">
                  READ-ONLY
                </Badge>
                {lastSynced && (
                  <span className="font-mono text-xs text-neutral-600">
                    Synced {lastSynced} ({tickets.length} rows)
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-neutral-700">
                Live Google Sheets view with locked GSheet row numbers (#row). No
                sheet data is stored on any server.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {accessToken && (
                <>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={handleCopyWhatsApp}
                    disabled={filteredTickets.length === 0}
                  >
                    {copiedWa ? <Check /> : <Copy />}
                    {copiedWa ? "Copied for WA" : `Copy WA (${filteredTickets.length})`}
                  </Button>
                  <Button
                    size="sm"
                    variant="neutral"
                    onClick={() =>
                      void fetchSheetData(accessToken, resolvedSheetId, sheetTab)
                    }
                    disabled={loading}
                  >
                    <RefreshCw className={cn(loading && "animate-spin")} />
                    Refresh
                  </Button>
                </>
              )}
              {sheetUrl && (
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-base border-2 border-border bg-secondary-background px-3 text-sm font-bold shadow-shadow transition-transform hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none"
                >
                  <ExternalLink className="size-4" />
                  Sheet
                </a>
              )}
              <Button
                size="sm"
                variant="neutral"
                onClick={() => setShowSettings((v) => !v)}
              >
                <Settings />
                Settings
              </Button>
              {accessToken && (
                <Button size="sm" variant="dark" onClick={handleSignOut}>
                  <LogOut />
                  Sign out
                </Button>
              )}
            </div>
          </div>

          {/* Collapsible Settings Drawer */}
          {showSettings && (
            <form
              onSubmit={handleSaveSettings}
              className="mt-4 grid gap-3 rounded-base border-2 border-border bg-background p-4 sm:grid-cols-3"
            >
              <label className="flex flex-col gap-1 text-xs font-bold">
                Spreadsheet URL or ID
                <input
                  type="text"
                  value={sheetIdInput}
                  onChange={(e) => setSheetIdInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-mono text-xs font-normal"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold">
                Sheet Tab Name
                <input
                  type="text"
                  value={sheetTab}
                  onChange={(e) => setSheetTab(e.target.value)}
                  placeholder="Bugs Management"
                  className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-mono text-xs font-normal"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold">
                Google OAuth Client ID
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="xxxx.apps.googleusercontent.com"
                  className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-mono text-xs font-normal"
                />
              </label>
              <div className="flex items-center justify-between gap-2 sm:col-span-3">
                <span className="text-xs text-neutral-700">
                  Saved locally in your browser only.
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="neutral"
                    onClick={() => setShowSettings(false)}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" variant="default" type="submit">
                    Save & Reload
                  </Button>
                </div>
              </div>
            </form>
          )}
        </header>

        {/* Error Banner */}
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-base border-2 border-border bg-coral p-4 text-sm font-bold shadow-shadow">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 cursor-pointer rounded border-2 border-border bg-secondary-background p-1"
              aria-label="Dismiss error"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Signed-out Gate */}
        {!accessToken ? (
          <section className="mx-auto max-w-xl rounded-base border-2 border-border bg-secondary-background p-6 text-center shadow-shadow sm:p-8">
            <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-base border-2 border-border bg-main shadow-sm">
              <ShieldCheck className="size-6" />
            </div>
            <h2 className="text-xl sm:text-2xl">Connect your Google account</h2>
            <p className="mt-2 text-sm text-neutral-700">
              Sign in with the Google account that has view access to{" "}
              <span className="font-mono font-bold">{sheetTab}</span>. Data loads
              directly in your browser using Google Sheets read-only access.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                variant="default"
                onClick={() => handleSignIn("select_account")}
                disabled={!gisReady || loading}
              >
                <LogIn />
                {gisReady ? "Sign in with Google" : "Loading Google Sign-In..."}
              </Button>
            </div>
            <p
              className="mt-4 font-mono text-xs text-neutral-600"
              suppressHydrationWarning
            >
              Sheet ID: {resolvedSheetId || "(not set)"}
            </p>
          </section>
        ) : (
          <>
            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-neutral-700">
                <Filter className="size-3.5" />
                Quick views:
              </span>
              <button
                type="button"
                onClick={() => applyPreset("id-open")}
                className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-3 py-1 text-xs font-bold shadow-sm transition-transform hover:bg-main"
              >
                Indonesia Open (3 mo)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("all-open")}
                className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-3 py-1 text-xs font-bold shadow-sm transition-transform hover:bg-main"
              >
                All Markets Open (3 mo)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("live-link")}
                className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-3 py-1 text-xs font-bold shadow-sm transition-transform hover:bg-main"
              >
                ID Live Link Issues
              </button>
              <button
                type="button"
                onClick={() => applyPreset("creator-add")}
                className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-3 py-1 text-xs font-bold shadow-sm transition-transform hover:bg-main"
              >
                ID Add Creator Issues
              </button>
              <button
                type="button"
                onClick={() => applyPreset("not-a-bug")}
                className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-3 py-1 text-xs font-bold shadow-sm transition-transform hover:bg-main"
              >
                ID Not A Bug Review
              </button>
            </div>

            {/* Clickable Status KPI Strip */}
            <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {(
                [
                  { key: "open", label: "Open", tone: "bg-secondary-background" },
                  { key: "Empty", label: "Empty", tone: "bg-coral" },
                  { key: "To-Do", label: "To-Do", tone: "bg-main" },
                  { key: "Need Clarity", label: "Need Clarity", tone: "bg-violet" },
                  {
                    key: "In - Progress",
                    label: "In - Progress",
                    tone: "bg-sky-300",
                  },
                  {
                    key: "Not A Bug",
                    label: "Not A Bug",
                    tone: "bg-neutral-200",
                  },
                  { key: "Done", label: "Done", tone: "bg-mint" },
                ] as const
              ).map((card) => {
                const active = statusFilter === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => setStatusFilter(card.key)}
                    className={cn(
                      "cursor-pointer rounded-base border-2 border-border p-3 text-left transition-transform",
                      card.tone,
                      active
                        ? "translate-x-[2px] translate-y-[2px] ring-2 ring-black ring-offset-2"
                        : "shadow-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
                    )}
                  >
                    <div className="text-xs font-bold uppercase tracking-tight">
                      {card.label}
                    </div>
                    <div className="mt-1 font-mono text-2xl font-extrabold leading-none">
                      {statusCounts[card.key] ?? 0}
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Filter & Search Toolbar */}
            <section className="space-y-3 rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow">
              <div className="grid gap-3 md:grid-cols-12">
                {/* Search */}
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-600" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search #row, campaign, KOL, email, remarks..."
                    className="h-10 w-full rounded-base border-2 border-border bg-background pr-8 pl-9 text-sm font-medium focus:bg-secondary-background focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-neutral-600 hover:text-black"
                      aria-label="Clear search"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>

                {/* Period */}
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  aria-label="Filter period"
                  className="h-10 rounded-base border-2 border-border bg-background px-3 text-sm font-bold md:col-span-2"
                >
                  <option value="last3">Last 3 Months</option>
                  <option value="all">All Time</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthLabel(ym)}
                    </option>
                  ))}
                </select>

                {/* Module */}
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  aria-label="Filter bug module"
                  className="h-10 rounded-base border-2 border-border bg-background px-3 text-sm font-bold md:col-span-3"
                >
                  <option value="all">All Bug Categories</option>
                  {BUG_MODULES.map((m) => (
                    <option key={m} value={m}>
                      {m} ({moduleCounts.get(m) ?? 0})
                    </option>
                  ))}
                </select>

                {/* Request Type */}
                <select
                  value={requestTypeFilter}
                  onChange={(e) => setRequestTypeFilter(e.target.value)}
                  aria-label="Filter request type"
                  className="h-10 rounded-base border-2 border-border bg-background px-3 text-sm font-bold md:col-span-2"
                >
                  <option value="all">Bug + Feature</option>
                  <option value="Bug">Bug only</option>
                  <option value="Feature">Feature only</option>
                </select>
              </div>

              {/* Market Pills + Group/Sort Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMarket("all")}
                    className={cn(
                      "cursor-pointer rounded-base border-2 border-border px-2.5 py-1 text-xs font-bold",
                      market === "all"
                        ? "bg-foreground text-secondary-background"
                        : "bg-background hover:bg-main"
                    )}
                  >
                    All ({marketCounts.reduce((acc, [, c]) => acc + c, 0)})
                  </button>
                  {marketCounts.map(([mkt, cnt]) => (
                    <button
                      key={mkt}
                      type="button"
                      onClick={() => setMarket(mkt)}
                      className={cn(
                        "cursor-pointer rounded-base border-2 border-border px-2.5 py-1 text-xs font-bold",
                        market === mkt
                          ? "bg-foreground text-secondary-background"
                          : "bg-background hover:bg-main"
                      )}
                    >
                      {mkt} ({cnt})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-base border-2 border-border text-xs font-bold">
                    {(
                      [
                        { id: "status", label: "By Status" },
                        { id: "module", label: "By Category" },
                        { id: "flat", label: "Flat" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setGroupBy(m.id)}
                        className={cn(
                          "cursor-pointer border-r-2 border-border px-2.5 py-1 last:border-r-0",
                          groupBy === m.id
                            ? "bg-main text-foreground"
                            : "bg-secondary-background hover:bg-background"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSortDir((d) => (d === "newest" ? "oldest" : "newest"))
                    }
                    className="cursor-pointer rounded-base border-2 border-border bg-secondary-background px-2.5 py-1 text-xs font-bold hover:bg-main"
                  >
                    {sortDir === "newest" ? "Newest first" : "Oldest first"}
                  </button>
                </div>
              </div>
            </section>

            {/* Results Counter */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm font-bold">
              <span>
                Showing {visibleTickets.length} of {filteredTickets.length} tickets
                {statusFilter === "not_done" ? " (excluding Done)" : ""}
              </span>
              {statusFilter !== "not_done" && (
                <button
                  type="button"
                  onClick={() => setStatusFilter("not_done")}
                  className="text-link cursor-pointer text-xs"
                >
                  Include Not A Bug ({statusCounts.not_done} non-Done)
                </button>
              )}
            </div>

            {/* Loading State */}
            {loading && tickets.length === 0 ? (
              <div className="rounded-base border-2 border-border bg-secondary-background p-8 text-center font-bold shadow-shadow">
                Loading rows from Google Sheets...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow">
                <p className="font-bold">No tickets match the current filters.</p>
                <Button
                  size="sm"
                  variant="default"
                  className="mt-3"
                  onClick={() => {
                    setSearch("");
                    setModuleFilter("all");
                    setRequestTypeFilter("all");
                    setStatusFilter("all");
                    setMarket("all");
                    setPeriod("all");
                  }}
                >
                  Reset all filters
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {groupedSections.map((section) => (
                  <section key={section.key} className="space-y-3">
                    {groupBy !== "flat" && (
                      <div className="flex items-center gap-2 border-b-2 border-border pb-1.5">
                        <h2 className="text-lg sm:text-xl">{section.title}</h2>
                        <Badge
                          className={cn(
                            "font-mono font-bold",
                            section.badgeClass ?? "bg-secondary-background"
                          )}
                        >
                          {section.items.length}
                        </Badge>
                      </div>
                    )}

                    <div className="grid gap-3">
                      {section.items.map((t) => {
                        const isLong = t.displayText.length > 340;
                        const expanded = expandedRows.has(t.rowNumber);
                        const shownText =
                          isLong && !expanded
                            ? `${t.displayText.slice(0, 340).trimEnd()}...`
                            : t.displayText;

                        return (
                          <article
                            key={t.rowNumber}
                            className="rounded-base border-2 border-border bg-secondary-background p-4 shadow-sm"
                          >
                            {/* Ticket Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyRowId(t.rowNumber)}
                                  title="Click to copy GSheet row number"
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-base border-2 border-border bg-foreground px-2 py-0.5 font-mono text-xs font-bold text-secondary-background hover:bg-main hover:text-foreground"
                                >
                                  #{t.rowNumber}
                                  {copiedRow === t.rowNumber && (
                                    <Check className="size-3" />
                                  )}
                                </button>
                                <span className="font-mono text-xs font-semibold text-neutral-700">
                                  {t.dateIso || "No date"}
                                </span>
                                <Badge variant="neutral" className="font-mono font-bold">
                                  {t.marketCode}
                                </Badge>
                                <Badge className={cn("font-bold", statusTone(t.status))}>
                                  {t.status}
                                </Badge>
                                {t.requestType === "Feature" && (
                                  <Badge className="bg-amber-200 font-bold">
                                    Feature
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs font-bold text-neutral-700">
                                {t.module}
                              </span>
                            </div>

                            {/* Ticket Body */}
                            <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-neutral-900">
                              {shownText}
                            </p>

                            {isLong && (
                              <button
                                type="button"
                                onClick={() => toggleExpand(t.rowNumber)}
                                className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-bold underline decoration-2 underline-offset-2"
                              >
                                {expanded ? (
                                  <>
                                    Show less <ChevronUp className="size-3.5" />
                                  </>
                                ) : (
                                  <>
                                    Show full description{" "}
                                    <ChevronDown className="size-3.5" />
                                  </>
                                )}
                              </button>
                            )}

                            {/* Vendor Remarks */}
                            {t.remarks && (
                              <div className="mt-3 rounded-base border-2 border-border bg-amber-50 px-3 py-2 text-xs leading-relaxed">
                                <span className="font-bold uppercase tracking-wide">
                                  Vendor remark:{" "}
                                </span>
                                <span className="whitespace-pre-line">
                                  {t.remarks}
                                </span>
                              </div>
                            )}

                            {/* Ticket Footer */}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-300 pt-2 text-xs text-neutral-700">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="font-mono">{t.reporter || "-"}</span>
                                {t.rawCategory && !t.descriptionSwapped && (
                                  <span className="text-neutral-500">
                                    Sheet cat: {t.rawCategory.slice(0, 60)}
                                  </span>
                                )}
                                {t.descriptionSwapped && (
                                  <span className="font-semibold text-amber-800">
                                    Description read from Category column
                                  </span>
                                )}
                              </div>

                              {t.mediaLinks.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {t.mediaLinks.map((url, idx) => (
                                    <a
                                      key={url}
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded border-2 border-border bg-background px-2 py-0.5 font-bold text-foreground hover:bg-main"
                                    >
                                      <Paperclip className="size-3" />
                                      Drive {idx + 1}
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}

                {filteredTickets.length > renderLimit && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="default"
                      onClick={() =>
                        setRenderLimitState({
                          key: filterKey,
                          limit: renderLimit + 150,
                        })
                      }
                    >
                      Load more ({filteredTickets.length - renderLimit} remaining)
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
