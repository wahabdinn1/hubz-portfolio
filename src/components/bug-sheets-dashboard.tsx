"use client";

import * as React from "react";
import {
  Check,
  ChevronLeft,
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
import { BugSheetsDetailPane } from "@/components/bug-sheets-detail";
import {
  BugSheetsFilterRail,
  MARKET_ORDER,
  STATUS_STYLE,
  type FilterSectionKey,
  type GroupMode,
  type SortDir,
} from "@/components/bug-sheets-filters";
import {
  BUG_MODULES,
  STATUS_ORDER,
  extractSpreadsheetId,
  formatForWhatsApp,
  formatLocalDateIso,
  isOpenStatus,
  isTicketNewToday,
  parseSheetValues,
  statusMatches,
  statusToSheetCellValue,
  type BugModule,
  type BugTicket,
  type EditableBugStatus,
  type StatusFilter,
} from "@/lib/bug-sheets";
import { cn } from "@/lib/utils";

const AUTO_REFRESH_MS = 2 * 60 * 1000;
const VISIBILITY_REFRESH_MIN_AGE_MS = 30 * 1000;

const LS_KEYS = {
  sheetId: "hubz_bug_sheets_id",
  sheetTab: "hubz_bug_sheets_tab",
} as const;

const STORAGE_SYNC_EVENT = "hubz-bug-sheets-storage";

type AuthStatus = "checking" | "signed_out" | "signed_in";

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

function getLatestThreeMonths(tickets: BugTicket[]): Set<string> {
  const months = Array.from(
    new Set(tickets.map((t) => t.monthKey).filter(Boolean))
  ).sort((a, b) => b.localeCompare(a));
  return new Set(months.slice(0, 3));
}

export function BugSheetsDashboard() {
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

  const activeSheetIdInput = storedSheetId ?? "";
  const activeSheetTab = storedSheetTab ?? "";
  const resolvedSheetId = React.useMemo(
    () => extractSpreadsheetId(activeSheetIdInput),
    [activeSheetIdInput]
  );

  const [showSettings, setShowSettings] = React.useState(false);
  const [draftSheetId, setDraftSheetId] = React.useState("");
  const [draftSheetTab, setDraftSheetTab] = React.useState("");

  const [authStatus, setAuthStatus] = React.useState<AuthStatus>("checking");
  const authStatusRef = React.useRef<AuthStatus>("checking");
  const hasCheckedAuthRef = React.useRef(false);
  const loadingRef = React.useRef(false);
  const abortControllerRef = React.useRef<AbortController | null>(null);
  const requestSeqRef = React.useRef(0);
  const lastSyncedAtRef = React.useRef(0);
  const copyTimersRef = React.useRef<{
    wa: number | null;
    single: number | null;
    rowPill: number | null;
    statusSaved: number | null;
  }>({ wa: null, single: null, rowPill: null, statusSaved: null });

  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [tickets, setTickets] = React.useState<BugTicket[]>([]);
  const [serverSheetUrl, setServerSheetUrl] = React.useState<string | null>(
    null
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastSynced, setLastSynced] = React.useState<string | null>(null);
  const [todayIso, setTodayIso] = React.useState<string>(() =>
    formatLocalDateIso()
  );
  const [updatingStatusRow, setUpdatingStatusRow] = React.useState<
    number | null
  >(null);
  const [statusSavedNotice, setStatusSavedNotice] = React.useState<
    string | null
  >(null);

  const [period, setPeriod] = React.useState<string>("last3");
  const [expandedYear, setExpandedYear] = React.useState<string | null>(null);
  const [openSections, setOpenSections] = React.useState<
    Record<FilterSectionKey, boolean>
  >({
    status: true,
    market: true,
    category: true,
  });
  const toggleSection = (key: FilterSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const [market, setMarket] = React.useState<string>("Indonesia");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("open");
  const [onlyWithRemark, setOnlyWithRemark] = React.useState(false);
  const [moduleFilter, setModuleFilter] = React.useState<string>("all");
  const [requestTypeFilter, setRequestTypeFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const [groupBy, setGroupBy] = React.useState<GroupMode>("status");
  const [sortDir, setSortDir] = React.useState<SortDir>("newest");

  const [selectedRowNumber, setSelectedRowNumber] = React.useState<number | null>(
    null
  );
  const [mobileDetailOpen, setMobileDetailOpen] = React.useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  const [copiedWa, setCopiedWa] = React.useState(false);
  const [copiedSingleRow, setCopiedSingleRow] = React.useState<number | null>(
    null
  );
  const [copiedRowPill, setCopiedRowPill] = React.useState<number | null>(null);
  const [renderLimitState, setRenderLimitState] = React.useState<{
    key: string;
    limit: number;
  }>({ key: "", limit: 120 });

  const filterKey = `${period}|${market}|${statusFilter}|${moduleFilter}|${requestTypeFilter}|${onlyWithRemark ? "remark" : "all"}|${search}|${groupBy}|${sortDir}`;
  const renderLimit =
    renderLimitState.key === filterKey ? renderLimitState.limit : 120;

  const scheduleCopyReset = (
    slot: "wa" | "single" | "rowPill" | "statusSaved",
    reset: () => void,
    delayMs: number
  ) => {
    const existing = copyTimersRef.current[slot];
    if (existing !== null) {
      window.clearTimeout(existing);
    }
    copyTimersRef.current[slot] = window.setTimeout(() => {
      copyTimersRef.current[slot] = null;
      reset();
    }, delayMs);
  };

  React.useEffect(() => {
    const timers = copyTimersRef.current;
    return () => {
      if (timers.wa !== null) window.clearTimeout(timers.wa);
      if (timers.single !== null) window.clearTimeout(timers.single);
      if (timers.rowPill !== null) window.clearTimeout(timers.rowPill);
      if (timers.statusSaved !== null) window.clearTimeout(timers.statusSaved);
      abortControllerRef.current?.abort();
    };
  }, []);

  const fetchSheetData = React.useCallback(
    async ({
      sid,
      tab,
      silent = false,
      initialCheck = false,
    }: {
      sid: string;
      tab: string;
      silent?: boolean;
      initialCheck?: boolean;
    }): Promise<boolean> => {
      if (silent && loadingRef.current) return false;
      if (!silent && loadingRef.current) {
        abortControllerRef.current?.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const seq = ++requestSeqRef.current;
      loadingRef.current = true;

      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await fetch("/api/bug-sheets", {
          method: "POST",
          credentials: "same-origin",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sheetId: sid.trim() || undefined,
            sheetTab: tab.trim() || undefined,
          }),
        });

        if (seq !== requestSeqRef.current) return false;

        if (!res.ok) {
          let apiErr = "";
          try {
            const j = (await res.json()) as { error?: string };
            apiErr = typeof j?.error === "string" ? j.error : "";
          } catch {
            // ignore json parse error
          }
          if (res.status === 401) {
            authStatusRef.current = "signed_out";
            setAuthStatus("signed_out");
            setUserEmail(null);
            setTickets([]);
            setServerSheetUrl(null);
            setLastSynced(null);
            lastSyncedAtRef.current = 0;
            if (initialCheck) {
              return false;
            }
            throw new Error(
              apiErr || "Session expired. Sign in with Google again."
            );
          }
          if (res.status === 404 && !apiErr) {
            if (authStatusRef.current === "checking") {
              authStatusRef.current = "signed_in";
              setAuthStatus("signed_in");
            }
            throw new Error(
              "API /api/bug-sheets is unavailable on this server. Run with wrangler dev locally or deploy to Cloudflare."
            );
          }
          if (res.status >= 500 && authStatusRef.current === "checking") {
            authStatusRef.current = "signed_out";
            setAuthStatus("signed_out");
          } else if (res.status < 500) {
            // 400/403/404 past Worker cookie check: keep dashboard mounted so user can edit Settings.
            authStatusRef.current = "signed_in";
            setAuthStatus("signed_in");
          }
          throw new Error(
            apiErr || `Failed to load sheet data (HTTP ${res.status}).`
          );
        }

        const data = (await res.json()) as {
          values?: string[][];
          sheetUrl?: string;
          email?: string;
        };
        if (seq !== requestSeqRef.current) return false;

        const parsed = parseSheetValues(data.values ?? []);
        authStatusRef.current = "signed_in";
        setAuthStatus("signed_in");
        setTickets(parsed);
        setServerSheetUrl(data.sheetUrl ?? null);
        if (typeof data.email === "string" && data.email) {
          setUserEmail(data.email);
        }
        setError(null);
        lastSyncedAtRef.current = Date.now();
        setTodayIso(formatLocalDateIso());
        setLastSynced(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
        return true;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return false;
        }
        if (seq !== requestSeqRef.current) return false;
        if (initialCheck && authStatusRef.current === "checking") {
          authStatusRef.current = "signed_out";
          setAuthStatus("signed_out");
        }
        setError(
          err instanceof Error ? err.message : "Failed to load sheet data."
        );
        return false;
      } finally {
        if (seq === requestSeqRef.current) {
          loadingRef.current = false;
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          if (!silent) {
            setLoading(false);
          }
        }
      }
    },
    []
  );

  React.useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;

      const params = new URLSearchParams(window.location.search);
      const authErrCode = params.get("auth_error");
      if (authErrCode) {
        window.history.replaceState({}, "", window.location.pathname);
        const authMessages: Record<string, string> = {
          access_denied: "Google sign-in was cancelled or denied.",
          unauthorized:
            "Access denied. This Google account is not in ALLOWED_EMAILS.",
          invalid_state:
            "Login state expired or invalid. Click Sign in with Google again.",
          token_exchange:
            "Google OAuth token exchange failed. Check Client ID, Secret, and redirect URI.",
          server_config:
            "Server OAuth secrets are not configured in Cloudflare Workers yet.",
        };
        authStatusRef.current = "signed_out";
        hasCheckedAuthRef.current = true;
        setAuthStatus("signed_out");
        setError(
          authMessages[authErrCode] || "Google sign-in failed. Try again."
        );
        return;
      }

      if (hasCheckedAuthRef.current && authStatusRef.current === "signed_out") {
        return;
      }

      const initialCheck = !hasCheckedAuthRef.current;
      hasCheckedAuthRef.current = true;
      await fetchSheetData({
        sid: resolvedSheetId,
        tab: activeSheetTab,
        initialCheck,
      });
    })();
    return () => {
      active = false;
    };
  }, [fetchSheetData, resolvedSheetId, activeSheetTab]);

  React.useEffect(() => {
    if (authStatus !== "signed_in") return;
    const intervalId = window.setInterval(() => {
      setTodayIso(formatLocalDateIso());
      if (document.visibilityState === "visible" && !loadingRef.current) {
        void fetchSheetData({
          sid: resolvedSheetId,
          tab: activeSheetTab,
          silent: true,
        });
      }
    }, AUTO_REFRESH_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      setTodayIso(formatLocalDateIso());
      if (loadingRef.current) return;
      if (Date.now() - lastSyncedAtRef.current >= VISIBILITY_REFRESH_MIN_AGE_MS) {
        void fetchSheetData({
          sid: resolvedSheetId,
          tab: activeSheetTab,
          silent: true,
        });
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [authStatus, fetchSheetData, resolvedSheetId, activeSheetTab]);

  const handleSignOut = async () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    requestSeqRef.current += 1;
    loadingRef.current = false;
    setLoading(false);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Clear client state even if revoke fails
    }
    authStatusRef.current = "signed_out";
    setAuthStatus("signed_out");
    setUserEmail(null);
    setTickets([]);
    setServerSheetUrl(null);
    setLastSynced(null);
    lastSyncedAtRef.current = 0;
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
    } catch {
      // ignore storage errors
    }
    emitStorageSync();
    setShowSettings(false);
  };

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

  const remarkCount = React.useMemo(() => {
    let count = 0;
    for (const t of marketPeriodTickets) {
      if (!statusMatches(t.status, statusFilter)) continue;
      if (t.remarks) count += 1;
    }
    return count;
  }, [marketPeriodTickets, statusFilter]);

  const moduleCounts = React.useMemo(() => {
    const map = new Map<BugModule, number>();
    let total = 0;
    for (const t of marketPeriodTickets) {
      if (!statusMatches(t.status, statusFilter)) continue;
      if (onlyWithRemark && !t.remarks) continue;
      map.set(t.module, (map.get(t.module) ?? 0) + 1);
      total += 1;
    }
    return { total, map };
  }, [marketPeriodTickets, statusFilter, onlyWithRemark]);

  const filteredTickets = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const qNum = q.startsWith("#") ? q.slice(1) : q;

    const list = marketPeriodTickets.filter((t) => {
      if (!statusMatches(t.status, statusFilter)) return false;
      if (onlyWithRemark && !t.remarks) return false;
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
    onlyWithRemark,
    moduleFilter,
    requestTypeFilter,
    search,
    sortDir,
  ]);

  const visibleTickets = React.useMemo(
    () => filteredTickets.slice(0, renderLimit),
    [filteredTickets, renderLimit]
  );

  const todayNewCount = React.useMemo(
    () =>
      filteredTickets.filter((t) => isTicketNewToday(t.dateIso, todayIso))
        .length,
    [filteredTickets, todayIso]
  );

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

  const allRowNumbers = React.useMemo(
    () => new Set(tickets.map((t) => t.rowNumber)),
    [tickets]
  );

  const effectiveSelectedTicket = React.useMemo(() => {
    if (filteredTickets.length === 0) return null;
    if (selectedRowNumber !== null) {
      const match = filteredTickets.find(
        (t) => t.rowNumber === selectedRowNumber
      );
      if (match) return match;
    }
    return orderedVisibleTickets[0] ?? filteredTickets[0];
  }, [filteredTickets, orderedVisibleTickets, selectedRowNumber]);

  const handleJumpToRow = (rowNumber: number) => {
    const target = tickets.find((t) => t.rowNumber === rowNumber);
    if (!target) return;
    if (!orderedVisibleTickets.some((t) => t.rowNumber === rowNumber)) {
      const nextPeriod = "all";
      const nextMarket =
        market !== "all" && target.market !== market ? target.market : market;
      const nextStatus = "all" as const;
      const nextModule = "all";
      const nextReqType = "all";
      const nextRemark = false;
      const nextSearch = "";
      const nextKey = `${nextPeriod}|${nextMarket}|${nextStatus}|${nextModule}|${nextReqType}|${nextRemark ? "remark" : "all"}|${nextSearch}|${groupBy}|${sortDir}`;

      setPeriod(nextPeriod);
      setExpandedYear(null);
      if (nextMarket !== market) setMarket(nextMarket);
      setStatusFilter(nextStatus);
      setModuleFilter(nextModule);
      setRequestTypeFilter(nextReqType);
      setOnlyWithRemark(nextRemark);
      setSearch(nextSearch);
      setRenderLimitState({
        key: nextKey,
        limit: Math.max(120, tickets.length),
      });
    }
    setSelectedRowNumber(rowNumber);
  };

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
      scheduleCopyReset("wa", () => setCopiedWa(false), 2000);
    } catch {
      setError("Clipboard copy failed. Check browser permissions.");
    }
  };

  const handleCopySingleWa = async (ticket: BugTicket) => {
    const text = formatForWhatsApp([ticket], "", "flat");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSingleRow(ticket.rowNumber);
      scheduleCopyReset("single", () => setCopiedSingleRow(null), 1800);
    } catch {
      setError("Clipboard copy failed. Check browser permissions.");
    }
  };

  const handleCopyRowId = async (rowNumber: number) => {
    try {
      await navigator.clipboard.writeText(`#${rowNumber}`);
      setCopiedRowPill(rowNumber);
      scheduleCopyReset("rowPill", () => setCopiedRowPill(null), 1400);
    } catch {
      // ignore
    }
  };

  const handleUpdateStatus = async (
    ticket: BugTicket,
    nextStatus: EditableBugStatus
  ) => {
    setUpdatingStatusRow(ticket.rowNumber);
    setError(null);
    try {
      const res = await fetch("/api/bug-sheets", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sheetId: resolvedSheetId.trim() || undefined,
          sheetTab: activeSheetTab.trim() || undefined,
          rowNumber: ticket.rowNumber,
          status: nextStatus,
          expectedTimestamp: ticket.timestampRaw,
          expectedReporter: ticket.reporter,
        }),
      });

      if (res.status === 401) {
        authStatusRef.current = "signed_out";
        setAuthStatus("signed_out");
        setUserEmail(null);
        setTickets([]);
        setServerSheetUrl(null);
        setLastSynced(null);
        lastSyncedAtRef.current = 0;
        setError("Session expired. Sign in with Google again.");
        return;
      }

      if (!res.ok) {
        let apiErr = "";
        try {
          const j = (await res.json()) as { error?: string };
          apiErr = typeof j?.error === "string" ? j.error : "";
        } catch {
          // ignore
        }
        if (res.status === 409) {
          void fetchSheetData({
            sid: resolvedSheetId,
            tab: activeSheetTab,
            silent: true,
          });
        }
        setError(apiErr || `Failed to update status (HTTP ${res.status}).`);
        return;
      }

      const nextRaw = statusToSheetCellValue(nextStatus);
      setTickets((prev) =>
        prev.map((t) =>
          t.rowNumber === ticket.rowNumber
            ? {
                ...t,
                status: nextStatus,
                rawStatus: nextRaw,
                isOpen: isOpenStatus(nextStatus),
              }
            : t
        )
      );
      setStatusSavedNotice(`Saved #${ticket.rowNumber}: ${nextStatus}`);
      scheduleCopyReset(
        "statusSaved",
        () => setStatusSavedNotice(null),
        2500
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update ticket status."
      );
    } finally {
      setUpdatingStatusRow(null);
    }
  };

  const resetAllFilters = () => {
    setPeriod("last3");
    setExpandedYear(null);
    setMarket("Indonesia");
    setStatusFilter("open");
    setOnlyWithRemark(false);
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
    (onlyWithRemark ? 1 : 0) +
    (moduleFilter !== "all" ? 1 : 0) +
    (requestTypeFilter !== "all" ? 1 : 0);

  const isMobileDetailVisible =
    mobileDetailOpen && Boolean(effectiveSelectedTicket);

  const renderSettingsPanel = () => (
    <form
      onSubmit={handleSaveSettings}
      className="rounded-xl border border-bs-border bg-bs-surface p-4 shadow-xs"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-bs-ink-secondary">
          Spreadsheet URL or ID (optional override)
          <input
            type="text"
            value={draftSheetId}
            onChange={(e) => setDraftSheetId(e.target.value)}
            placeholder="Leave blank to use server secret"
            className="h-9 rounded-lg border border-bs-border bg-bs-canvas px-3 font-mono text-xs text-bs-ink focus-visible:border-bs-accent focus-visible:bg-bs-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-bs-accent"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-bs-ink-secondary">
          Sheet tab name (optional override)
          <input
            type="text"
            value={draftSheetTab}
            onChange={(e) => setDraftSheetTab(e.target.value)}
            placeholder="Leave blank to use server default"
            className="h-9 rounded-lg border border-bs-border bg-bs-canvas px-3 font-mono text-xs text-bs-ink focus-visible:border-bs-accent focus-visible:bg-bs-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-bs-accent"
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-bs-ink-muted">
          Leave sheet fields blank to use Cloudflare Secrets. Overrides stay in
          this browser only.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings(false)}
            className="h-8 cursor-pointer rounded-lg border border-bs-border bg-bs-surface px-3 text-xs font-medium text-bs-ink-secondary hover:bg-bs-canvas"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-bs-accent px-3 text-xs font-medium text-bs-accent-ink hover:bg-bs-accent-hover"
          >
            Save & reload
          </button>
        </div>
      </div>
    </form>
  );

  const filterRailProps = {
    statusFilter,
    setStatusFilter,
    statusCounts,
    onlyWithRemark,
    setOnlyWithRemark,
    remarkCount,
    market,
    setMarket,
    marketCounts,
    period,
    setPeriod,
    expandedYear,
    setExpandedYear,
    availableYears,
    monthsByYear,
    moduleFilter,
    setModuleFilter,
    moduleCounts,
    requestTypeFilter,
    setRequestTypeFilter,
    openSections,
    toggleSection,
  };

  return (
    <div className="bug-sheets-scroll min-h-screen bg-bs-canvas text-[14px] leading-normal text-bs-ink">
      {authStatus === "checking" ? (
        <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
          <section className="w-full max-w-md rounded-xl border border-bs-border bg-bs-surface p-7 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg border border-bs-border bg-bs-canvas text-bs-accent">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold leading-tight tracking-[-0.015em] [font-variation-settings:normal] text-bs-ink">
                  Bug Sheets
                </h1>
                <p className="text-xs text-bs-ink-muted">Checking session…</p>
              </div>
            </div>
          </section>
        </main>
      ) : authStatus === "signed_out" ? (
        <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
          <section className="w-full max-w-md rounded-xl border border-bs-border bg-bs-surface p-7 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg border border-bs-border bg-bs-canvas text-bs-accent">
                <ShieldCheck className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold leading-tight tracking-[-0.015em] [font-variation-settings:normal] text-bs-ink">
                  Bug Sheets
                </h1>
                <p className="text-xs text-bs-ink-muted">Private triage access</p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-bs-ink-secondary">
              Private triage view connected to your Google account. Your
              session stays active for 24 hours across page refreshes.
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-bs-danger-border bg-bs-danger-bg px-3.5 py-2.5 text-xs leading-relaxed text-bs-danger-ink">
                {error}
              </div>
            )}

            <div className="mt-5">
              <a
                href="/api/auth/login"
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-bs-accent px-4 text-sm font-medium text-bs-accent-ink transition-colors hover:bg-bs-accent-hover"
              >
                <LogIn className="size-4" />
                Sign in with Google
              </a>
            </div>
          </section>
        </main>
      ) : (
        <>
          <header className="sticky top-0 z-30 h-14 border-b border-bs-border bg-bs-surface">
            <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-baseline gap-3">
                <h1 className="whitespace-nowrap text-base font-semibold leading-none tracking-[-0.015em] [font-variation-settings:normal] text-bs-ink">
                  Bug Sheets
                </h1>
                <span className="hidden truncate font-mono text-xs text-bs-ink-muted sm:inline">
                  {lastSynced
                    ? `Synced ${lastSynced} (${tickets.length} rows, auto 2m)`
                    : userEmail || "Signed in"}
                </span>
              </div>

              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-bs-ink-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search #row, campaign, KOL, email, remarks…"
                  className="h-9 w-full rounded-lg border border-bs-border bg-bs-canvas pr-8 pl-9 text-sm text-bs-ink placeholder:text-bs-ink-muted focus-visible:border-bs-accent focus-visible:bg-bs-surface focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-bs-accent"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-bs-ink-muted hover:text-bs-ink"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-2.5 text-xs font-medium text-bs-ink hover:bg-bs-canvas lg:hidden"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>Filters</span>
                  {activeFilterChipsCount > 0 && (
                    <span className="rounded-full bg-bs-accent-soft px-1.5 py-0.5 font-mono text-xs font-semibold text-bs-accent">
                      {activeFilterChipsCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyWhatsApp()}
                  disabled={filteredTickets.length === 0}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-bs-accent px-3 text-xs font-medium text-bs-accent-ink transition-colors hover:bg-bs-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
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
                    void fetchSheetData({
                      sid: resolvedSheetId,
                      tab: activeSheetTab,
                    })
                  }
                  disabled={loading}
                  title="Refresh from Google Sheets"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-2.5 text-xs font-medium text-bs-ink hover:bg-bs-canvas disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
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
                    className="hidden h-9 items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-3 text-xs font-medium text-bs-ink hover:bg-bs-canvas md:inline-flex"
                  >
                    <ExternalLink className="size-3.5 text-bs-ink-muted" />
                    <span>Sheet</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={toggleSettings}
                  aria-label="Sheet settings"
                  title="Sheet settings"
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center rounded-lg border border-bs-border hover:bg-bs-canvas",
                    showSettings
                      ? "bg-bs-accent-soft text-bs-accent"
                      : "bg-bs-surface text-bs-ink-secondary"
                  )}
                >
                  <Settings className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={userEmail ? `Sign out (${userEmail})` : "Sign out"}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-2.5 text-xs font-medium text-bs-ink-secondary hover:bg-bs-canvas sm:px-3"
                >
                  <LogOut className="size-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            </div>
          </header>

          {(showSettings || error) && (
            <div className="mx-auto max-w-[1440px] space-y-3 px-4 pt-3 sm:px-6">
              {showSettings && renderSettingsPanel()}
              {error && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-bs-danger-border bg-bs-danger-bg px-4 py-3 text-sm text-bs-danger-ink">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    aria-label="Dismiss error"
                    className="shrink-0 cursor-pointer rounded-md p-1 hover:bg-bs-danger-border"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="mx-auto flex max-w-[1440px] items-start gap-5 px-4 py-4 sm:px-6">
            <aside className="sticky top-[72px] hidden max-h-[calc(100vh-88px)] w-60 shrink-0 overflow-y-auto pr-1 lg:block">
              <BugSheetsFilterRail {...filterRailProps} />
            </aside>

            <main className="min-w-0 flex-1 overflow-hidden rounded-xl border border-bs-border bg-bs-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bs-border bg-bs-surface px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-bs-ink-secondary">
                  <span className="font-semibold text-bs-ink tabular-nums">
                    {filteredTickets.length}{" "}
                    {filteredTickets.length === 1 ? "ticket" : "tickets"}
                  </span>
                  {todayNewCount > 0 && (
                    <span className="inline-flex items-center rounded-full border border-bs-success-border bg-bs-success-bg px-2 py-0.5 text-xs font-medium text-bs-success-ink tabular-nums">
                      {todayNewCount} new today
                    </span>
                  )}
                  {statusSavedNotice && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-bs-success-border bg-bs-success-bg px-2 py-0.5 text-xs font-medium text-bs-success-ink">
                      <Check className="size-3" />
                      <span>{statusSavedNotice}</span>
                    </span>
                  )}
                  {visibleTickets.length < filteredTickets.length && (
                    <span className="text-bs-ink-muted">
                      (showing {visibleTickets.length})
                    </span>
                  )}
                  {(activeFilterChipsCount > 0 || search) && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="cursor-pointer font-medium text-bs-accent hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex overflow-hidden rounded-lg border border-bs-border bg-bs-canvas p-0.5 text-xs font-medium">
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
                            ? "bg-bs-surface font-semibold text-bs-ink shadow-2xs"
                            : "text-bs-ink-muted hover:text-bs-ink"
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
                    className="h-7 cursor-pointer rounded-lg border border-bs-border bg-bs-surface px-2.5 text-xs font-medium text-bs-ink-secondary hover:bg-bs-canvas"
                  >
                    {sortDir === "newest" ? "Newest" : "Oldest"}
                  </button>
                </div>
              </div>

              {loading && tickets.length === 0 ? (
                <div className="p-10 text-center text-sm text-bs-ink-muted">
                  Loading rows from Google Sheets…
                </div>
              ) : filteredTickets.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-bs-ink">
                    No tickets match these filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-lg bg-bs-accent px-3 text-xs font-medium text-bs-accent-ink hover:bg-bs-accent-hover"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div>
                  {groupedSections.map((section) => (
                    <section key={section.key}>
                      {groupBy !== "flat" && (
                        <div className="sticky top-14 z-10 flex items-center justify-between border-y border-bs-border bg-bs-subtle px-4 py-2 text-xs font-semibold text-bs-ink-secondary first:border-t-0">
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
                          <span className="font-mono tabular-nums text-bs-ink-muted">
                            {section.items.length}
                          </span>
                        </div>
                      )}

                      <div className="divide-y divide-bs-divider">
                        {section.items.map((t) => {
                          const isSelected =
                            effectiveSelectedTicket?.rowNumber === t.rowNumber;
                          const dotClass = STATUS_STYLE[t.status].dot;
                          const isNewToday = isTicketNewToday(
                            t.dateIso,
                            todayIso
                          );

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
                                  ? "border-l-bs-accent bg-bs-accent-soft/70"
                                  : "border-l-transparent bg-bs-surface hover:bg-bs-subtle"
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    dotClass
                                  )}
                                />
                                <span className="shrink-0 font-mono text-xs font-medium text-bs-ink-muted">
                                  #{t.rowNumber}
                                </span>
                                {isNewToday && (
                                  <span className="shrink-0 rounded-full border border-bs-success-border bg-bs-success-bg px-2 py-0 text-xs font-semibold text-bs-success-ink">
                                    New
                                  </span>
                                )}
                                <span className="min-w-0 truncate text-sm font-medium text-bs-ink">
                                  {t.headline}
                                </span>
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-4 text-xs text-bs-ink-muted">
                                <span className="truncate">{t.module}</span>
                                <span className="font-medium text-bs-ink-secondary">
                                  {t.marketCode}
                                </span>
                                <span className="font-mono">
                                  {t.dateIso || "No date"}
                                </span>
                                {t.requestType === "Feature" && (
                                  <span className="rounded border border-bs-warn-border bg-bs-warn-bg px-1.5 py-0 text-xs font-medium text-bs-warn-ink">
                                    Feature
                                  </span>
                                )}
                                {t.remarks && (
                                  <span
                                    className="inline-flex items-center gap-1 text-bs-warn-ink"
                                    title="Has VP remark"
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
                    <div className="flex justify-center border-t border-bs-divider bg-bs-subtle p-3">
                      <button
                        type="button"
                        onClick={() =>
                          setRenderLimitState({
                            key: filterKey,
                            limit: renderLimit + 150,
                          })
                        }
                        className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-bs-border bg-bs-surface px-4 text-xs font-medium text-bs-ink hover:bg-bs-canvas"
                      >
                        Load more ({filteredTickets.length - renderLimit}{" "}
                        remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </main>

            <aside className="sticky top-[72px] hidden max-h-[calc(100vh-88px)] w-[440px] shrink-0 overflow-y-auto rounded-xl border border-bs-border bg-bs-surface p-5 xl:block">
              {effectiveSelectedTicket ? (
                <BugSheetsDetailPane
                  ticket={effectiveSelectedTicket}
                  todayIso={todayIso}
                  isMobileDrawer={false}
                  selectedIndex={selectedIndex}
                  totalCount={orderedVisibleTickets.length}
                  stepSelection={stepSelection}
                  allRowNumbers={allRowNumbers}
                  onJumpToRow={handleJumpToRow}
                  copiedRowPill={copiedRowPill}
                  onCopyRowId={(n) => void handleCopyRowId(n)}
                  copiedSingleRow={copiedSingleRow}
                  onCopySingleWa={(t) => void handleCopySingleWa(t)}
                  updatingStatusRow={updatingStatusRow}
                  onUpdateStatus={(t, st) => void handleUpdateStatus(t, st)}
                  sheetUrl={sheetUrl}
                  onCloseMobile={() => setMobileDetailOpen(false)}
                />
              ) : (
                <div className="py-12 text-center text-sm text-bs-ink-muted">
                  Select a ticket from the list to read full details.
                </div>
              )}
            </aside>
          </div>

          <div
            aria-hidden={!mobileFiltersOpen}
            inert={!mobileFiltersOpen}
            className={cn(
              "fixed inset-0 z-50 flex transition-[visibility] duration-300 lg:hidden",
              mobileFiltersOpen
                ? "pointer-events-auto visible"
                : "pointer-events-none invisible"
            )}
          >
            <div
              onClick={() => setMobileFiltersOpen(false)}
              className={cn(
                "fixed inset-0 bg-bs-overlay transition-opacity duration-[250ms] ease-out",
                mobileFiltersOpen ? "opacity-100" : "opacity-0"
              )}
            />
            <div
              className={cn(
                "relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-bs-border bg-bs-canvas p-4 shadow-xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                mobileFiltersOpen ? "translate-x-0" : "-translate-x-full"
              )}
            >
              <div className="mb-4 flex items-center justify-between border-b border-bs-border pb-3">
                <span className="text-sm font-semibold text-bs-ink">
                  Filters
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-bs-border bg-bs-surface text-bs-ink-secondary"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto pr-1">
                <BugSheetsFilterRail
                  {...filterRailProps}
                  onSelectMobile={() => setMobileFiltersOpen(false)}
                />
              </div>
            </div>
          </div>

          <div
            aria-hidden={!isMobileDetailVisible}
            inert={!isMobileDetailVisible}
            className={cn(
              "fixed inset-0 z-50 flex justify-end transition-[visibility] duration-300 xl:hidden",
              isMobileDetailVisible
                ? "pointer-events-auto visible"
                : "pointer-events-none invisible"
            )}
          >
            <div
              onClick={() => setMobileDetailOpen(false)}
              className={cn(
                "fixed inset-0 bg-bs-overlay transition-opacity duration-[250ms] ease-out",
                isMobileDetailVisible ? "opacity-100" : "opacity-0"
              )}
            />
            <div
              className={cn(
                "relative z-10 h-full w-full max-w-lg overflow-y-auto border-l border-bs-border bg-bs-surface p-5 shadow-xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                isMobileDetailVisible ? "translate-x-0" : "translate-x-full"
              )}
            >
              {effectiveSelectedTicket && (
                <>
                  <div className="mb-2 xl:hidden">
                    <button
                      type="button"
                      onClick={() => setMobileDetailOpen(false)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-bs-ink-muted hover:text-bs-ink"
                    >
                      <ChevronLeft className="size-3.5" />
                      Back to list
                    </button>
                  </div>
                  <BugSheetsDetailPane
                    ticket={effectiveSelectedTicket}
                    todayIso={todayIso}
                    isMobileDrawer
                    selectedIndex={selectedIndex}
                    totalCount={orderedVisibleTickets.length}
                    stepSelection={stepSelection}
                    allRowNumbers={allRowNumbers}
                    onJumpToRow={handleJumpToRow}
                    copiedRowPill={copiedRowPill}
                    onCopyRowId={(n) => void handleCopyRowId(n)}
                    copiedSingleRow={copiedSingleRow}
                    onCopySingleWa={(t) => void handleCopySingleWa(t)}
                    updatingStatusRow={updatingStatusRow}
                    onUpdateStatus={(t, st) => void handleUpdateStatus(t, st)}
                    sheetUrl={sheetUrl}
                    onCloseMobile={() => setMobileDetailOpen(false)}
                  />
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
