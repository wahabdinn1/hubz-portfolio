"use client";

import * as React from "react";
import Script from "next/script";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  LogIn,
  LogOut,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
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
const SHEETS_SCOPE =
  "https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/userinfo.email";

const LS_KEYS = {
  sheetId: "hubz_bug_sheets_id",
  sheetTab: "hubz_bug_sheets_tab",
  clientId: "hubz_bug_sheets_client_id",
  token: "hubz_bug_sheets_oauth",
} as const;

const STORAGE_SYNC_EVENT = "hubz-bug-sheets-storage";

type StatusFilter = "open" | "not_done" | "all" | BugStatus;
type GroupMode = "status" | "module" | "flat";
type SortDir = "newest" | "oldest";

interface StoredSession {
  token: string;
  expiresAt: number;
}

const MARKET_ORDER = [
  "Indonesia",
  "Vietnam",
  "Philippines",
  "Singapore",
  "Australia",
  "Malaysia",
] as const;

const STATUS_STYLE: Record<
  BugStatus,
  { dot: string; pill: string }
> = {
  Empty: {
    dot: "bg-red-600",
    pill: "bg-red-50 text-red-700 border-red-200",
  },
  "To-Do": {
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
  },
  "Need Clarity": {
    dot: "bg-violet-600",
    pill: "bg-violet-50 text-violet-700 border-violet-200",
  },
  "In - Progress": {
    dot: "bg-sky-600",
    pill: "bg-sky-50 text-sky-700 border-sky-200",
  },
  "Not A Bug": {
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
  Done: {
    dot: "bg-emerald-600",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  "On Hold": {
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
  Deprecated: {
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
  "Not Live": {
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
  Other: {
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function subscribeStorage(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_SYNC_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_SYNC_EVENT, onStoreChange);
  };
}

function emitStorageSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_SYNC_EVENT));
  }
}

function readLocalRaw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredToken(): StoredSession | null {
  const raw = readLocalRaw(LS_KEYS.token);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.token === "string" &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now()
    ) {
      return { token: parsed.token, expiresAt: parsed.expiresAt };
    }
  } catch {
    // Ignore malformed token payload
  }
  return null;
}

function parseSessionPayload(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.token === "string" &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === "number"
    ) {
      return { token: parsed.token, expiresAt: parsed.expiresAt };
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

function saveStoredToken(token: string, expiresInSeconds?: number) {
  const ttl = Math.max(60, (expiresInSeconds ?? 3600) - 60);
  const payload: StoredSession = {
    token,
    expiresAt: Date.now() + ttl * 1000,
  };
  try {
    window.localStorage.setItem(LS_KEYS.token, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
  emitStorageSync();
}

function clearStoredToken() {
  try {
    window.localStorage.removeItem(LS_KEYS.token);
  } catch {
    // Ignore storage errors
  }
  emitStorageSync();
}

function getLatestThreeMonths(tickets: BugTicket[]): Set<string> {
  const months = Array.from(
    new Set(tickets.map((t) => t.monthKey).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));
  return new Set(months.slice(0, 3));
}

const MONTH_SHORT = [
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
] as const;

function statusMatches(status: BugStatus, filter: StatusFilter): boolean {
  if (filter === "open") return status !== "Done" && status !== "Not A Bug";
  if (filter === "not_done") return status !== "Done";
  if (filter === "all") return true;
  return status === filter;
}

export function BugSheetsDashboard() {
  // Stored session & sheet config read cleanly via useSyncExternalStore (hydration-safe)
  const rawTokenJson = React.useSyncExternalStore(
    subscribeStorage,
    () => readLocalRaw(LS_KEYS.token),
    () => null
  );
  const storedSheetId = React.useSyncExternalStore(
    subscribeStorage,
    () => readLocalRaw(LS_KEYS.sheetId),
    () => null
  );
  const storedSheetTab = React.useSyncExternalStore(
    subscribeStorage,
    () => readLocalRaw(LS_KEYS.sheetTab),
    () => null
  );
  const storedClientId = React.useSyncExternalStore(
    subscribeStorage,
    () => readLocalRaw(LS_KEYS.clientId),
    () => null
  );

  const session = React.useMemo(
    () => parseSessionPayload(rawTokenJson),
    [rawTokenJson]
  );
  const accessToken = session?.token ?? null;
  const activeSheetIdInput = storedSheetId ?? "";
  const activeSheetTab = storedSheetTab ?? "";
  const activeClientId = storedClientId || DEFAULT_CLIENT_ID;
  const resolvedSheetId = React.useMemo(
    () => extractSpreadsheetId(activeSheetIdInput),
    [activeSheetIdInput]
  );

  // Settings drawer drafts
  const [showSettings, setShowSettings] = React.useState(false);
  const [draftSheetId, setDraftSheetId] = React.useState("");
  const [draftSheetTab, setDraftSheetTab] = React.useState("");
  const [draftClientId, setDraftClientId] = React.useState(DEFAULT_CLIENT_ID);

  // Data & OAuth state
  const [gisReady, setGisReady] = React.useState(false);
  const [tickets, setTickets] = React.useState<BugTicket[]>([]);
  const [serverSheetUrl, setServerSheetUrl] = React.useState<string | null>(
    null
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSynced, setLastSynced] = React.useState<string | null>(null);

  // Filters
  const [period, setPeriod] = React.useState<string>("last3");
  const [expandedYear, setExpandedYear] = React.useState<string | null>(null);
  const [openSections, setOpenSections] = React.useState({
    status: true,
    market: true,
    category: true,
  });
  const toggleSection = (key: "status" | "market" | "category") => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [market, setMarket] = React.useState<string>("Indonesia");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("open");
  const [moduleFilter, setModuleFilter] = React.useState<string>("all");
  const [requestTypeFilter, setRequestTypeFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const [groupBy, setGroupBy] = React.useState<GroupMode>("status");
  const [sortDir, setSortDir] = React.useState<SortDir>("newest");

  // Selection & responsive drawers
  const [selectedRowNumber, setSelectedRowNumber] = React.useState<number | null>(
    null
  );
  const [mobileDetailOpen, setMobileDetailOpen] = React.useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  // Copy & pagination feedback
  const [copiedWa, setCopiedWa] = React.useState(false);
  const [copiedSingleRow, setCopiedSingleRow] = React.useState<number | null>(
    null
  );
  const [copiedRowPill, setCopiedRowPill] = React.useState<number | null>(null);
  const [renderLimitState, setRenderLimitState] = React.useState<{
    key: string;
    limit: number;
  }>({ key: "", limit: 120 });

  const filterKey = `${period}|${market}|${statusFilter}|${moduleFilter}|${requestTypeFilter}|${search}|${groupBy}|${sortDir}`;
  const renderLimit =
    renderLimitState.key === filterKey ? renderLimitState.limit : 120;

  const fetchSheetData = React.useCallback(
    async (token: string, sid: string, tab: string): Promise<boolean> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/bug-sheets", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sheetId: sid.trim() || undefined,
            sheetTab: tab.trim() || undefined,
          }),
        });

        if (!res.ok) {
          let apiErr = "";
          try {
            const j = (await res.json()) as { error?: string };
            apiErr = typeof j?.error === "string" ? j.error : "";
          } catch {
            // ignore json parse error
          }
          if (res.status === 401) {
            clearStoredToken();
            throw new Error(
              apiErr ||
                "Google session expired or requires email permission. Click Sign in with Google again."
            );
          }
          if (res.status === 404 && !apiErr) {
            throw new Error(
              "API /api/bug-sheets is unavailable on this server. Run with wrangler dev locally or deploy to Cloudflare."
            );
          }
          throw new Error(
            apiErr || `Failed to load sheet data (HTTP ${res.status}).`
          );
        }

        const data = (await res.json()) as {
          values?: string[][];
          sheetUrl?: string;
        };
        const parsed = parseSheetValues(data.values ?? []);
        setTickets(parsed);
        setServerSheetUrl(data.sheetUrl ?? null);
        setLastSynced(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
        return true;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load sheet data."
        );
        return false;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Auto-load sheet on refresh or sign-in when a valid session exists
  React.useEffect(() => {
    if (!session) return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      const valid = readStoredToken();
      if (!valid || valid.token !== session.token) {
        clearStoredToken();
        return;
      }
      await fetchSheetData(valid.token, resolvedSheetId, activeSheetTab);
    })();
    return () => {
      active = false;
    };
  }, [session, fetchSheetData, resolvedSheetId, activeSheetTab]);

  const handleSignIn = React.useCallback(
    (promptMode: "" | "consent" | "select_account" = "select_account") => {
      const cid = activeClientId.trim();
      if (!cid) {
        setError("Google OAuth Client ID is not configured on this deployment.");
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
          saveStoredToken(resp.access_token, resp.expires_in);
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
    [activeClientId]
  );

  const handleSignOut = () => {
    if (accessToken && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(accessToken);
    }
    clearStoredToken();
    setTickets([]);
    setServerSheetUrl(null);
    setLastSynced(null);
    setSelectedRowNumber(null);
    setMobileDetailOpen(false);
    setShowSettings(false);
    setError(null);
  };

  const toggleSettings = () => {
    setShowSettings((open) => {
      if (!open) {
        setDraftSheetId(activeSheetIdInput);
        setDraftSheetTab(activeSheetTab);
        setDraftClientId(activeClientId);
      }
      return !open;
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const saveOrClear = (key: string, value: string) => {
      const trimmed = value.trim();
      if (trimmed) {
        window.localStorage.setItem(key, trimmed);
      } else {
        window.localStorage.removeItem(key);
      }
    };
    try {
      saveOrClear(LS_KEYS.sheetId, draftSheetId);
      saveOrClear(LS_KEYS.sheetTab, draftSheetTab);
      saveOrClear(LS_KEYS.clientId, draftClientId);
    } catch {
      // ignore storage errors
    }
    emitStorageSync();
    setShowSettings(false);
  };

  // Derived periods & filters
  const availableMonths = React.useMemo(() => {
    return Array.from(
      new Set(tickets.map((t) => t.monthKey).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [tickets]);

  const { availableYears, monthsByYear } = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const ym of availableMonths) {
      const yr = ym.slice(0, 4);
      if (!yr) continue;
      let set = map.get(yr);
      if (!set) {
        set = new Set<string>();
        map.set(yr, set);
      }
      set.add(ym);
    }
    const years = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));
    return { availableYears: years, monthsByYear: map };
  }, [availableMonths]);

  const latestThreeMonths = React.useMemo(
    () => getLatestThreeMonths(tickets),
    [tickets]
  );

  const periodTickets = React.useMemo(() => {
    if (period === "all") return tickets;
    if (period === "last3") {
      return tickets.filter((t) => latestThreeMonths.has(t.monthKey));
    }
    if (period.startsWith("year:")) {
      const yr = period.slice(5);
      return tickets.filter((t) => t.monthKey.startsWith(`${yr}-`));
    }
    return tickets.filter((t) => t.monthKey === period);
  }, [tickets, period, latestThreeMonths]);

  const marketPeriodTickets = React.useMemo(() => {
    if (market === "all") return periodTickets;
    return periodTickets.filter((t) => t.market === market);
  }, [periodTickets, market]);

  // Status counts for current Period + Market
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

  // Market counts for current Period + Status
  const marketCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const t of periodTickets) {
      if (!statusMatches(t.status, statusFilter)) continue;
      map.set(t.market, (map.get(t.market) ?? 0) + 1);
      total += 1;
    }
    const ordered: [string, number][] = [];
    for (const m of MARKET_ORDER) {
      if (map.has(m) || m === market) {
        ordered.push([m, map.get(m) ?? 0]);
        map.delete(m);
      }
    }
    for (const [m, c] of Array.from(map.entries()).sort((a, b) => b[1] - a[1])) {
      ordered.push([m, c]);
    }
    return { total, entries: ordered };
  }, [periodTickets, statusFilter, market]);

  // Bug module counts for current Period + Market + Status
  const moduleCounts = React.useMemo(() => {
    const map = new Map<BugModule, number>();
    let total = 0;
    for (const t of marketPeriodTickets) {
      if (!statusMatches(t.status, statusFilter)) continue;
      map.set(t.module, (map.get(t.module) ?? 0) + 1);
      total += 1;
    }
    return { total, map };
  }, [marketPeriodTickets, statusFilter]);

  // Final filtered & sorted ticket list
  const filteredTickets = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const qNum = q.startsWith("#") ? q.slice(1) : q;

    const list = marketPeriodTickets.filter((t) => {
      if (!statusMatches(t.status, statusFilter)) return false;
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

  const visibleTickets = React.useMemo(
    () => filteredTickets.slice(0, renderLimit),
    [filteredTickets, renderLimit]
  );

  // Maintain ordered list matching what is displayed (grouped or flat) for Prev/Next
  const groupedSections = React.useMemo(() => {
    if (groupBy === "flat") {
      return [
        {
          key: "all",
          title: "All matching tickets",
          dotClass: undefined as string | undefined,
          items: visibleTickets,
        },
      ];
    }
    if (groupBy === "status") {
      const groups: {
        key: string;
        title: string;
        dotClass?: string;
        items: BugTicket[];
      }[] = [];
      for (const st of STATUS_ORDER) {
        const items = visibleTickets.filter((t) => t.status === st);
        if (items.length) {
          groups.push({
            key: st,
            title: st,
            dotClass: STATUS_STYLE[st].dot,
            items,
          });
        }
      }
      return groups;
    }
    const groups: {
      key: string;
      title: string;
      dotClass?: string;
      items: BugTicket[];
    }[] = [];
    for (const mod of BUG_MODULES) {
      const items = visibleTickets.filter((t) => t.module === mod);
      if (items.length) {
        groups.push({ key: mod, title: mod, items });
      }
    }
    return groups;
  }, [groupBy, visibleTickets]);

  const orderedVisibleTickets = React.useMemo(
    () => groupedSections.flatMap((sec) => sec.items),
    [groupedSections]
  );

  // Derive active selected ticket without useEffect setState
  const effectiveSelectedTicket = React.useMemo(() => {
    if (orderedVisibleTickets.length === 0) return null;
    if (selectedRowNumber !== null) {
      const match = orderedVisibleTickets.find(
        (t) => t.rowNumber === selectedRowNumber
      );
      if (match) return match;
    }
    return orderedVisibleTickets[0];
  }, [orderedVisibleTickets, selectedRowNumber]);

  const selectedIndex = React.useMemo(() => {
    if (!effectiveSelectedTicket) return -1;
    return orderedVisibleTickets.findIndex(
      (t) => t.rowNumber === effectiveSelectedTicket.rowNumber
    );
  }, [orderedVisibleTickets, effectiveSelectedTicket]);

  const stepSelection = React.useCallback(
    (delta: number) => {
      if (orderedVisibleTickets.length === 0) return;
      const nextIdx =
        selectedIndex < 0
          ? 0
          : Math.max(
              0,
              Math.min(orderedVisibleTickets.length - 1, selectedIndex + delta)
            );
      setSelectedRowNumber(orderedVisibleTickets[nextIdx].rowNumber);
    },
    [orderedVisibleTickets, selectedIndex]
  );

  // Keyboard navigation: ArrowDown/j, ArrowUp/k, Escape
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        if (e.key === "Escape") {
          active.blur();
        }
        return;
      }

      if (e.key === "Escape") {
        if (mobileDetailOpen) setMobileDetailOpen(false);
        else if (mobileFiltersOpen) setMobileFiltersOpen(false);
        else if (showSettings) setShowSettings(false);
        return;
      }

      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        stepSelection(1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        stepSelection(-1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    stepSelection,
    mobileDetailOpen,
    mobileFiltersOpen,
    showSettings,
  ]);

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

  const handleCopySingleWa = async (ticket: BugTicket) => {
    const text = formatForWhatsApp([ticket], `Ticket #${ticket.rowNumber}`, "flat");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSingleRow(ticket.rowNumber);
      setTimeout(() => setCopiedSingleRow(null), 1800);
    } catch {
      setError("Clipboard copy failed. Check browser permissions.");
    }
  };

  const handleCopyRowId = async (rowNumber: number) => {
    try {
      await navigator.clipboard.writeText(`#${rowNumber}`);
      setCopiedRowPill(rowNumber);
      setTimeout(() => setCopiedRowPill(null), 1400);
    } catch {
      // ignore
    }
  };

  const resetAllFilters = () => {
    setPeriod("last3");
    setExpandedYear(null);
    setMarket("Indonesia");
    setStatusFilter("open");
    setModuleFilter("all");
    setRequestTypeFilter("all");
    setSearch("");
    setGroupBy("status");
    setSortDir("newest");
  };

  const sheetUrl = resolvedSheetId
    ? `https://docs.google.com/spreadsheets/d/${resolvedSheetId}/edit`
    : serverSheetUrl;

  const activeFilterChipsCount =
    (period !== "last3" ? 1 : 0) +
    (market !== "Indonesia" ? 1 : 0) +
    (statusFilter !== "open" ? 1 : 0) +
    (moduleFilter !== "all" ? 1 : 0) +
    (requestTypeFilter !== "all" ? 1 : 0);

  const renderSettingsPanel = () => (
    <form
      onSubmit={handleSaveSettings}
      className="rounded-xl border border-[#E2E6EE] bg-white p-4 shadow-xs"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-[#475063]">
          Spreadsheet URL or ID (optional override)
          <input
            type="text"
            value={draftSheetId}
            onChange={(e) => setDraftSheetId(e.target.value)}
            placeholder="Leave blank to use server secret"
            className="h-9 rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] px-3 font-mono text-xs text-[#141821] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#475063]">
          Sheet tab name (optional override)
          <input
            type="text"
            value={draftSheetTab}
            onChange={(e) => setDraftSheetTab(e.target.value)}
            placeholder="Leave blank to use server default"
            className="h-9 rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] px-3 font-mono text-xs text-[#141821] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#475063]">
          Google OAuth Client ID
          <input
            type="text"
            value={draftClientId}
            onChange={(e) => setDraftClientId(e.target.value)}
            placeholder="xxxx.apps.googleusercontent.com"
            className="h-9 rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] px-3 font-mono text-xs text-[#141821] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#5C6475]">
          Leave sheet fields blank to use Cloudflare Secrets. Overrides stay in
          this browser only.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings(false)}
            className="h-8 cursor-pointer rounded-lg border border-[#E2E6EE] bg-white px-3 text-xs font-medium text-[#475063] hover:bg-[#F6F7F9]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-[#1D4ED8] px-3 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            Save & reload
          </button>
        </div>
      </div>
    </form>
  );

  const renderFilterRail = (onSelectMobile?: () => void) => {
    const statusItems: {
      key: StatusFilter;
      label: string;
      dotClass: string;
    }[] = [
      { key: "open", label: "Open", dotClass: "bg-[#1D4ED8]" },
      { key: "Empty", label: "Empty", dotClass: STATUS_STYLE.Empty.dot },
      { key: "To-Do", label: "To-Do", dotClass: STATUS_STYLE["To-Do"].dot },
      {
        key: "Need Clarity",
        label: "Need Clarity",
        dotClass: STATUS_STYLE["Need Clarity"].dot,
      },
      {
        key: "In - Progress",
        label: "In - Progress",
        dotClass: STATUS_STYLE["In - Progress"].dot,
      },
      {
        key: "Not A Bug",
        label: "Not A Bug",
        dotClass: STATUS_STYLE["Not A Bug"].dot,
      },
      { key: "Done", label: "Done", dotClass: STATUS_STYLE.Done.dot },
      { key: "not_done", label: "All non-Done", dotClass: "bg-slate-600" },
    ];

    const visibleModules = BUG_MODULES.filter(
      (m) => (moduleCounts.map.get(m) ?? 0) > 0 || moduleFilter === m
    );

    const activeStatusLabel =
      statusItems.find((item) => item.key === statusFilter)?.label ??
      statusFilter;

    const renderSectionToggle = (
      key: "status" | "market" | "category",
      label: string,
      activeSummary: string
    ) => {
      const isOpen = openSections[key];
      return (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => toggleSection(key)}
          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-semibold text-[#5C6475] transition-colors hover:bg-white hover:text-[#141821]"
        >
          <span className="flex items-center gap-1.5">
            {isOpen ? (
              <ChevronDown className="size-3.5 shrink-0" />
            ) : (
              <ChevronRight className="size-3.5 shrink-0" />
            )}
            <span>{label}</span>
          </span>
          {!isOpen && (
            <span className="ml-2 truncate font-medium text-[#1D4ED8]">
              {activeSummary}
            </span>
          )}
        </button>
      );
    };

    return (
      <div className="space-y-3.5">
        {/* Status list */}
        <div>
          {renderSectionToggle("status", "Status", activeStatusLabel)}
          {openSections.status && (
            <nav className="mt-1 space-y-0.5" aria-label="Filter by status">
              {statusItems.map((item) => {
                const active = statusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(item.key);
                      onSelectMobile?.();
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
                      active
                        ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                        : "text-[#141821] hover:bg-white"
                    )}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className={cn("size-2 shrink-0 rounded-full", item.dotClass)}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={cn(
                        "ml-2 font-mono text-xs tabular-nums",
                        active ? "text-[#1D4ED8]" : "text-[#5C6475]"
                      )}
                    >
                      {statusCounts[item.key] ?? 0}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Market list */}
        <div>
          {renderSectionToggle(
            "market",
            "Market",
            market === "all" ? "All markets" : market
          )}
          {openSections.market && (
            <nav className="mt-1 space-y-0.5" aria-label="Filter by market">
              <button
                type="button"
                onClick={() => {
                  setMarket("all");
                  onSelectMobile?.();
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
                  market === "all"
                    ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                    : "text-[#141821] hover:bg-white"
                )}
              >
                <span>All markets</span>
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    market === "all" ? "text-[#1D4ED8]" : "text-[#5C6475]"
                  )}
                >
                  {marketCounts.total}
                </span>
              </button>
              {marketCounts.entries.map(([mkt, cnt]) => {
                const active = market === mkt;
                return (
                  <button
                    key={mkt}
                    type="button"
                    onClick={() => {
                      setMarket(mkt);
                      onSelectMobile?.();
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
                      active
                        ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                        : "text-[#141821] hover:bg-white"
                    )}
                  >
                    <span className="truncate">{mkt}</span>
                    <span
                      className={cn(
                        "ml-2 font-mono text-xs tabular-nums",
                        active ? "text-[#1D4ED8]" : "text-[#5C6475]"
                      )}
                    >
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Period 2-level picker */}
        <div>
          <div className="mb-1.5 px-2 text-xs font-semibold text-[#5C6475]">
            Period
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "last3", label: "Last 3 mo" },
                { id: "all", label: "All time" },
              ] as const
            ).map((preset) => {
              const active = period === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setPeriod(preset.id);
                    onSelectMobile?.();
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-2 py-1.5 text-center text-xs font-medium transition-colors",
                    active
                      ? "border-[#1D4ED8] bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                      : "border-[#E2E6EE] bg-white text-[#141821] hover:bg-[#F6F7F9]"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {availableYears.length > 0 && (
            <div className="mt-1.5 space-y-1">
              {availableYears.map((yr) => {
                const isExpanded = expandedYear === yr;
                const yearMonths = monthsByYear.get(yr);
                const isYearAll = period === `year:${yr}`;
                const isMonthInYear = period.startsWith(`${yr}-`);
                const activeMonthBadge = isYearAll
                  ? "All"
                  : isMonthInYear
                    ? MONTH_SHORT[Number(period.slice(5, 7)) - 1] ??
                      period.slice(5)
                    : null;

                return (
                  <div
                    key={yr}
                    className="overflow-hidden rounded-lg border border-[#E2E6EE] bg-white"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedYear((prev) => (prev === yr ? null : yr))
                      }
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-[#F6F7F9]",
                        activeMonthBadge
                          ? "font-semibold text-[#141821]"
                          : "font-medium text-[#141821]"
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        {isExpanded ? (
                          <ChevronDown className="size-3.5 shrink-0 text-[#5C6475]" />
                        ) : (
                          <ChevronRight className="size-3.5 shrink-0 text-[#5C6475]" />
                        )}
                        <span className="font-mono tabular-nums">{yr}</span>
                      </span>
                      {activeMonthBadge && (
                        <span className="text-xs font-semibold text-[#1D4ED8]">
                          {activeMonthBadge}
                        </span>
                      )}
                    </button>

                    {isExpanded && (
                      <div className="space-y-1.5 border-t border-[#ECEFF4] bg-[#F8F9FB] p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPeriod(`year:${yr}`);
                            onSelectMobile?.();
                          }}
                          className={cn(
                            "w-full cursor-pointer rounded-md px-2 py-1 text-left text-xs font-medium transition-colors",
                            isYearAll
                              ? "bg-[#1D4ED8] text-white"
                              : "bg-white text-[#141821] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                          )}
                        >
                          All of {yr}
                        </button>
                        <div className="grid grid-cols-4 gap-1">
                          {MONTH_SHORT.map((label, idx) => {
                            const ym = `${yr}-${String(idx + 1).padStart(2, "0")}`;
                            const hasData = yearMonths?.has(ym) ?? false;
                            const active = period === ym;
                            return (
                              <button
                                key={ym}
                                type="button"
                                disabled={!hasData}
                                onClick={() => {
                                  setPeriod(ym);
                                  onSelectMobile?.();
                                }}
                                className={cn(
                                  "rounded-md py-1 text-center text-[11px] font-medium transition-colors",
                                  active
                                    ? "cursor-pointer bg-[#1D4ED8] text-white"
                                    : hasData
                                      ? "cursor-pointer bg-white text-[#141821] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                                      : "cursor-not-allowed bg-transparent text-[#C0C6D4]"
                                )}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bug category list */}
        <div>
          {renderSectionToggle(
            "category",
            "Bug category",
            moduleFilter === "all" ? "All" : moduleFilter
          )}
          {openSections.category && (
            <nav
              className="mt-1 space-y-0.5"
              aria-label="Filter by bug category"
            >
              <button
                type="button"
                onClick={() => {
                  setModuleFilter("all");
                  onSelectMobile?.();
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
                  moduleFilter === "all"
                    ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                    : "text-[#141821] hover:bg-white"
                )}
              >
                <span>All categories</span>
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    moduleFilter === "all" ? "text-[#1D4ED8]" : "text-[#5C6475]"
                  )}
                >
                  {moduleCounts.total}
                </span>
              </button>
              {visibleModules.map((mod) => {
                const active = moduleFilter === mod;
                const cnt = moduleCounts.map.get(mod) ?? 0;
                return (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => {
                      setModuleFilter(mod);
                      onSelectMobile?.();
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
                      active
                        ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                        : "text-[#141821] hover:bg-white"
                    )}
                  >
                    <span className="truncate">{mod}</span>
                    <span
                      className={cn(
                        "ml-2 font-mono text-xs tabular-nums",
                        active ? "text-[#1D4ED8]" : "text-[#5C6475]"
                      )}
                    >
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Request type segmented control */}
        <div>
          <div className="mb-1.5 px-2 text-xs font-semibold text-[#5C6475]">
            Type
          </div>
          <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-[#E2E6EE] bg-white p-0.5 text-xs font-medium">
            {(["all", "Bug", "Feature"] as const).map((tp) => {
              const active = requestTypeFilter === tp;
              return (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setRequestTypeFilter(tp)}
                  className={cn(
                    "cursor-pointer rounded-md py-1 text-center transition-colors",
                    active
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#475063] hover:bg-[#F6F7F9]"
                  )}
                >
                  {tp === "all" ? "All" : tp}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderDetailPane = (ticket: BugTicket, isMobileDrawer: boolean) => {
    const style = STATUS_STYLE[ticket.status];
    const detailItems: { label: string; value: string; mono?: boolean }[] = [
      { label: "Reporter", value: ticket.reporter || "-", mono: true },
    ];
    if (ticket.rawCategory) {
      detailItems.push({ label: "Sheet category", value: ticket.rawCategory });
    }
    if (ticket.descriptionSwapped) {
      detailItems.push({
        label: "Source note",
        value: "Description read from Category column",
      });
    }
    if (ticket.ccEmail) {
      detailItems.push({ label: "CC email", value: ticket.ccEmail, mono: true });
    }
    if (ticket.assignedTo) {
      detailItems.push({ label: "Assigned to", value: ticket.assignedTo });
    }
    if (ticket.deadline) {
      detailItems.push({ label: "Deadline", value: ticket.deadline, mono: true });
    }
    if (ticket.resolvedDate) {
      detailItems.push({
        label: "Resolved date",
        value: ticket.resolvedDate,
        mono: true,
      });
    }

    return (
      <div className="flex flex-col">
        {/* Top bar inside detail pane */}
        <div className="flex items-center justify-between gap-2 border-b border-[#ECEFF4] pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyRowId(ticket.rowNumber)}
              title="Click to copy row number"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E6EE] bg-[#F6F7F9] px-2.5 py-1 font-mono text-xs font-semibold text-[#141821] hover:border-[#1D4ED8]"
            >
              <span>#{ticket.rowNumber}</span>
              {copiedRowPill === ticket.rowNumber ? (
                <Check className="size-3.5 text-emerald-600" />
              ) : (
                <Copy className="size-3 text-[#5C6475]" />
              )}
            </button>
            <div className="inline-flex items-center rounded-md border border-[#E2E6EE] bg-white">
              <button
                type="button"
                onClick={() => stepSelection(-1)}
                disabled={selectedIndex <= 0}
                aria-label="Previous ticket"
                className="flex h-7 w-7 cursor-pointer items-center justify-center border-r border-[#E2E6EE] text-[#475063] hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronUp className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => stepSelection(1)}
                disabled={
                  selectedIndex < 0 ||
                  selectedIndex >= orderedVisibleTickets.length - 1
                }
                aria-label="Next ticket"
                className="flex h-7 w-7 cursor-pointer items-center justify-center text-[#475063] hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronDown className="size-4" />
              </button>
            </div>
          </div>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              aria-label="Close ticket details"
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E6EE] text-[#475063] hover:bg-[#F6F7F9]"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Status, Market, Date, Request type */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
              style.pill
            )}
          >
            <span className={cn("size-1.5 rounded-full", style.dot)} />
            {ticket.status}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#E2E6EE] bg-[#F6F7F9] px-2.5 py-0.5 text-xs font-medium text-[#141821]">
            {ticket.market}
          </span>
          <span className="font-mono text-xs text-[#5C6475]">
            {ticket.dateIso || ticket.timestampRaw || "No date"}
          </span>
          {ticket.requestType === "Feature" && (
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Feature
            </span>
          )}
        </div>

        {/* Bug category heading */}
        <h2 className="mt-3.5 text-base font-semibold leading-snug tracking-[-0.015em] [font-variation-settings:normal] text-[#141821]">
          {ticket.module}
        </h2>

        {/* Full description */}
        <div className="mt-3 max-w-[68ch] whitespace-pre-line break-words text-[15px] leading-[1.68] text-[#141821]">
          {ticket.displayText}
        </div>

        {/* Vendor remark */}
        {ticket.remarks && (
          <div className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
            <div className="text-xs font-semibold text-amber-900">
              Vendor remark
            </div>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-amber-950">
              {ticket.remarks}
            </p>
          </div>
        )}

        {/* Attachments */}
        {ticket.mediaLinks.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-semibold text-[#475063]">
              Attachments
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {ticket.mediaLinks.map((url, idx) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] px-3 py-1.5 text-xs font-medium text-[#141821] hover:border-[#1D4ED8] hover:bg-white"
                >
                  <Paperclip className="size-3.5 text-[#5C6475]" />
                  Drive file {idx + 1}
                  <ExternalLink className="size-3 text-[#5C6475]" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Ticket details key-value grid */}
        <div className="mt-5 border-t border-[#ECEFF4] pt-4">
          <div className="text-xs font-semibold text-[#475063]">
            Ticket details
          </div>
          <dl className="mt-2.5 grid grid-cols-1 gap-y-2 text-xs sm:grid-cols-[110px_1fr] sm:gap-x-3">
            {detailItems.map((item) => (
              <React.Fragment key={item.label}>
                <dt className="font-medium text-[#5C6475]">{item.label}</dt>
                <dd
                  className={cn(
                    "break-words text-[#141821]",
                    item.mono && "font-mono"
                  )}
                >
                  {item.value}
                </dd>
              </React.Fragment>
            ))}
          </dl>
        </div>

        {/* Bottom action bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#ECEFF4] pt-4">
          <button
            type="button"
            onClick={() => void handleCopySingleWa(ticket)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            {copiedSingleRow === ticket.rowNumber ? (
              <Check className="size-3.5" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copiedSingleRow === ticket.rowNumber
              ? "Copied for WA"
              : "Copy this ticket for WA"}
          </button>
          {sheetUrl && (
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-white px-3 text-xs font-medium text-[#141821] hover:bg-[#F6F7F9]"
            >
              <ExternalLink className="size-3.5 text-[#5C6475]" />
              Open Google Sheet
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[14px] leading-normal text-[#141821]">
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

      {!accessToken ? (
        <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
          <section className="w-full max-w-md rounded-xl border border-[#E2E6EE] bg-white p-7 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] text-[#1D4ED8]">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold leading-tight tracking-[-0.015em] [font-variation-settings:normal] text-[#141821]">
                  Bug Sheets
                </h1>
                <p className="text-xs text-[#5C6475]">Private triage access</p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#475063]">
              Read-only triage view connected to your Google account. Your
              session stays active for 1 hour across page refreshes.
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-800">
                {error}
              </div>
            )}

            <div className="mt-5">
              <button
                type="button"
                onClick={() => handleSignIn("select_account")}
                disabled={!gisReady || loading}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogIn className="size-4" />
                {gisReady ? "Sign in with Google" : "Loading Google Sign-In..."}
              </button>
            </div>
          </section>
        </main>
      ) : (
        <>
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-30 h-14 border-b border-[#E2E6EE] bg-white">
            <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-baseline gap-3">
                <h1 className="whitespace-nowrap text-base font-semibold leading-none tracking-[-0.015em] [font-variation-settings:normal] text-[#141821]">
                  Bug Sheets
                </h1>
                <span className="hidden truncate font-mono text-xs text-[#5C6475] sm:inline">
                  {lastSynced
                    ? `Synced ${lastSynced} (${tickets.length} rows)`
                    : "Read-only"}
                </span>
              </div>

              {/* Search */}
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#5C6475]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search #row, campaign, KOL, email, remarks..."
                  className="h-9 w-full rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] pr-8 pl-9 text-sm text-[#141821] placeholder:text-[#5C6475] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#5C6475] hover:text-[#141821]"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              {/* Right actions */}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-white px-2.5 text-xs font-medium text-[#141821] hover:bg-[#F6F7F9] lg:hidden"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>Filters</span>
                  {activeFilterChipsCount > 0 && (
                    <span className="rounded-full bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      {activeFilterChipsCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyWhatsApp()}
                  disabled={filteredTickets.length === 0}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  {copiedWa ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  <span>
                    {copiedWa
                      ? "Copied"
                      : `Copy WA (${filteredTickets.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void fetchSheetData(
                      accessToken,
                      resolvedSheetId,
                      activeSheetTab
                    )
                  }
                  disabled={loading}
                  title="Refresh from Google Sheets"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-white px-2.5 text-xs font-medium text-[#141821] hover:bg-[#F6F7F9] disabled:opacity-50 sm:px-3"
                >
                  <RefreshCw
                    className={cn("size-3.5", loading && "animate-spin")}
                  />
                  <span className="hidden md:inline">Refresh</span>
                </button>

                {sheetUrl && (
                  <a
                    href={sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open Google Sheet"
                    className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-white px-3 text-xs font-medium text-[#141821] hover:bg-[#F6F7F9] md:inline-flex"
                  >
                    <ExternalLink className="size-3.5 text-[#5C6475]" />
                    <span>Sheet</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={toggleSettings}
                  aria-label="Sheet settings"
                  title="Sheet settings"
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E6EE] hover:bg-[#F6F7F9]",
                    showSettings ? "bg-[#EFF6FF] text-[#1D4ED8]" : "bg-white text-[#475063]"
                  )}
                >
                  <Settings className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-white px-2.5 text-xs font-medium text-[#475063] hover:bg-[#F6F7F9] sm:px-3"
                >
                  <LogOut className="size-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Settings & Error Banners */}
          {(showSettings || error) && (
            <div className="mx-auto max-w-[1440px] space-y-3 px-4 pt-3 sm:px-6">
              {showSettings && renderSettingsPanel()}
              {error && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    aria-label="Dismiss error"
                    className="shrink-0 cursor-pointer rounded-md p-1 hover:bg-red-100"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3-Zone Triage Workbench */}
          <div className="mx-auto flex max-w-[1440px] items-start gap-5 px-4 py-4 sm:px-6">
            {/* Zone 1: Left Filter Rail (Desktop lg+) */}
            <aside className="sticky top-[72px] hidden max-h-[calc(100vh-88px)] w-60 shrink-0 overflow-y-auto pr-1 lg:block">
              {renderFilterRail()}
            </aside>

            {/* Zone 2: Center Ticket List */}
            <main className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[#E2E6EE] bg-white">
              {/* List Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6EE] bg-white px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#475063]">
                  <span className="font-semibold text-[#141821] tabular-nums">
                    {filteredTickets.length}{" "}
                    {filteredTickets.length === 1 ? "ticket" : "tickets"}
                  </span>
                  {visibleTickets.length < filteredTickets.length && (
                    <span className="text-[#5C6475]">
                      (showing {visibleTickets.length})
                    </span>
                  )}
                  {(activeFilterChipsCount > 0 || search) && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="cursor-pointer font-medium text-[#1D4ED8] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-lg border border-[#E2E6EE] bg-[#F6F7F9] p-0.5 text-xs font-medium">
                    {(
                      [
                        { id: "status", label: "By status" },
                        { id: "module", label: "By category" },
                        { id: "flat", label: "Flat" },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setGroupBy(mode.id)}
                        className={cn(
                          "cursor-pointer rounded-md px-2.5 py-1 transition-colors",
                          groupBy === mode.id
                            ? "bg-white font-semibold text-[#141821] shadow-2xs"
                            : "text-[#5C6475] hover:text-[#141821]"
                        )}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSortDir((d) => (d === "newest" ? "oldest" : "newest"))
                    }
                    className="h-7 cursor-pointer rounded-lg border border-[#E2E6EE] bg-white px-2.5 text-xs font-medium text-[#475063] hover:bg-[#F6F7F9]"
                  >
                    {sortDir === "newest" ? "Newest" : "Oldest"}
                  </button>
                </div>
              </div>

              {/* Ticket rows or empty/loading */}
              {loading && tickets.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#5C6475]">
                  Loading rows from Google Sheets...
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-[#141821]">
                    No tickets match these filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-lg bg-[#1D4ED8] px-3 text-xs font-medium text-white hover:bg-[#1E40AF]"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div>
                  {groupedSections.map((section) => (
                    <section key={section.key}>
                      {groupBy !== "flat" && (
                        <div className="sticky top-0 z-10 flex items-center justify-between border-y border-[#E2E6EE] bg-[#F8F9FB] px-4 py-2 text-xs font-semibold text-[#475063] first:border-t-0">
                          <span className="flex items-center gap-2">
                            {section.dotClass && (
                              <span
                                className={cn(
                                  "size-2 rounded-full",
                                  section.dotClass
                                )}
                              />
                            )}
                            <span>{section.title}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[#5C6475]">
                            {section.items.length}
                          </span>
                        </div>
                      )}

                      <div className="divide-y divide-[#ECEFF4]">
                        {section.items.map((t) => {
                          const isSelected =
                            effectiveSelectedTicket?.rowNumber === t.rowNumber;
                          const dotClass = STATUS_STYLE[t.status].dot;

                          return (
                            <button
                              key={t.rowNumber}
                              type="button"
                              onClick={() => {
                                setSelectedRowNumber(t.rowNumber);
                                setMobileDetailOpen(true);
                              }}
                              className={cn(
                                "w-full cursor-pointer border-l-2 px-4 py-3 text-left transition-colors",
                                isSelected
                                  ? "border-l-[#1D4ED8] bg-[#EFF6FF]/70"
                                  : "border-l-transparent bg-white hover:bg-[#F8FAFC]"
                              )}
                            >
                              {/* Line 1: dot + #row + clean 1-line headline */}
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    dotClass
                                  )}
                                />
                                <span className="shrink-0 font-mono text-xs font-medium text-[#5C6475]">
                                  #{t.rowNumber}
                                </span>
                                <span className="min-w-0 truncate text-sm font-medium text-[#141821]">
                                  {t.headline}
                                </span>
                              </div>

                              {/* Line 2: subtle module, market, date, optional Feature / Remark / Drive count */}
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-4 text-xs text-[#5C6475]">
                                <span className="truncate">{t.module}</span>
                                <span className="font-medium text-[#475063]">
                                  {t.marketCode}
                                </span>
                                <span className="font-mono">
                                  {t.dateIso || "No date"}
                                </span>
                                {t.requestType === "Feature" && (
                                  <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0 text-[11px] font-medium text-amber-800">
                                    Feature
                                  </span>
                                )}
                                {t.remarks && (
                                  <span
                                    className="inline-flex items-center gap-1 text-amber-800"
                                    title="Has vendor remark"
                                  >
                                    <MessageSquare className="size-3" />
                                    <span>Remark</span>
                                  </span>
                                )}
                                {t.mediaLinks.length > 0 && (
                                  <span
                                    className="inline-flex items-center gap-1"
                                    title={`${t.mediaLinks.length} attachment(s)`}
                                  >
                                    <Paperclip className="size-3" />
                                    <span className="tabular-nums">
                                      {t.mediaLinks.length}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}

                  {filteredTickets.length > renderLimit && (
                    <div className="flex justify-center border-t border-[#ECEFF4] bg-[#F8F9FB] p-3">
                      <button
                        type="button"
                        onClick={() =>
                          setRenderLimitState({
                            key: filterKey,
                            limit: renderLimit + 150,
                          })
                        }
                        className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-[#E2E6EE] bg-white px-4 text-xs font-medium text-[#141821] hover:bg-[#F6F7F9]"
                      >
                        Load more ({filteredTickets.length - renderLimit}{" "}
                        remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </main>

            {/* Zone 3: Right Reading Pane (Desktop xl+) */}
            <aside className="sticky top-[72px] hidden max-h-[calc(100vh-88px)] w-[440px] shrink-0 overflow-y-auto rounded-xl border border-[#E2E6EE] bg-white p-5 xl:block">
              {effectiveSelectedTicket ? (
                renderDetailPane(effectiveSelectedTicket, false)
              ) : (
                <div className="py-12 text-center text-sm text-[#5C6475]">
                  Select a ticket from the list to read full details.
                </div>
              )}
            </aside>
          </div>

          {/* Mobile / Tablet Left Filter Drawer (<lg) */}
          {mobileFiltersOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-slate-900/30"
                onClick={() => setMobileFiltersOpen(false)}
              />
              <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E2E6EE] bg-[#F6F7F9] p-4 shadow-xl">
                <div className="mb-4 flex items-center justify-between border-b border-[#E2E6EE] pb-3">
                  <span className="text-sm font-semibold text-[#141821]">
                    Filters
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    aria-label="Close filters"
                    className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-[#E2E6EE] bg-white text-[#475063]"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto pr-1">
                  {renderFilterRail(() => setMobileFiltersOpen(false))}
                </div>
              </div>
            </div>
          )}

          {/* Mobile / Tablet Reading Pane Slide-over Drawer (<xl) */}
          {mobileDetailOpen && effectiveSelectedTicket && (
            <div className="fixed inset-0 z-50 flex justify-end xl:hidden">
              <div
                className="fixed inset-0 bg-slate-900/30"
                onClick={() => setMobileDetailOpen(false)}
              />
              <div className="relative z-10 h-full w-full max-w-lg overflow-y-auto border-l border-[#E2E6EE] bg-white p-5 shadow-xl">
                <div className="mb-2 xl:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#5C6475] hover:text-[#141821]"
                  >
                    <ChevronLeft className="size-3.5" />
                    Back to list
                  </button>
                </div>
                {renderDetailPane(effectiveSelectedTicket, true)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
