import { ChevronRight, MessageSquare } from "lucide-react";
import {
  BUG_MODULES,
  type BugModule,
  type BugStatus,
  type StatusFilter,
} from "@/lib/bug-sheets";
import { cn } from "@/lib/utils";

export type GroupMode = "status" | "module" | "flat";
export type SortDir = "newest" | "oldest";
export type FilterSectionKey = "status" | "market" | "category";

export const MARKET_ORDER = [
  "Indonesia",
  "Vietnam",
  "Philippines",
  "Singapore",
  "Australia",
  "Malaysia",
] as const;

export const MONTH_SHORT = [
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

export const STATUS_STYLE: Record<BugStatus, { dot: string; pill: string }> = {
  Empty: {
    dot: "bg-bs-danger",
    pill: "bg-bs-danger-bg text-bs-danger-ink border-bs-danger-border",
  },
  "To-Do": {
    dot: "bg-bs-warn",
    pill: "bg-bs-warn-bg text-bs-warn-ink border-bs-warn-border",
  },
  "Need Clarity": {
    dot: "bg-bs-clarity",
    pill: "bg-bs-clarity-bg text-bs-clarity-ink border-bs-clarity-border",
  },
  "In - Progress": {
    dot: "bg-bs-info",
    pill: "bg-bs-info-bg text-bs-info-ink border-bs-info-border",
  },
  "Not A Bug": {
    dot: "bg-bs-neutral",
    pill: "bg-bs-neutral-bg text-bs-neutral-ink border-bs-neutral-border",
  },
  Done: {
    dot: "bg-bs-success",
    pill: "bg-bs-success-bg text-bs-success-ink border-bs-success-border",
  },
  "On Hold": {
    dot: "bg-bs-neutral",
    pill: "bg-bs-neutral-bg text-bs-neutral-ink border-bs-neutral-border",
  },
  Deprecated: {
    dot: "bg-bs-neutral",
    pill: "bg-bs-neutral-bg text-bs-neutral-ink border-bs-neutral-border",
  },
  "Not Live": {
    dot: "bg-bs-neutral",
    pill: "bg-bs-neutral-bg text-bs-neutral-ink border-bs-neutral-border",
  },
  Other: {
    dot: "bg-bs-neutral",
    pill: "bg-bs-neutral-bg text-bs-neutral-ink border-bs-neutral-border",
  },
};

function CollapsibleBody({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
        open
          ? "grid-rows-[1fr] opacity-100"
          : "pointer-events-none grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

interface BugSheetsFilterRailProps {
  statusFilter: StatusFilter;
  setStatusFilter: (next: StatusFilter) => void;
  statusCounts: Record<string, number>;
  onlyWithRemark: boolean;
  setOnlyWithRemark: React.Dispatch<React.SetStateAction<boolean>>;
  remarkCount: number;
  market: string;
  setMarket: (next: string) => void;
  marketCounts: { total: number; entries: [string, number][] };
  period: string;
  setPeriod: (next: string) => void;
  expandedYear: string | null;
  setExpandedYear: React.Dispatch<React.SetStateAction<string | null>>;
  availableYears: string[];
  monthsByYear: Map<string, Set<string>>;
  moduleFilter: string;
  setModuleFilter: (next: string) => void;
  moduleCounts: { total: number; map: Map<BugModule, number> };
  requestTypeFilter: string;
  setRequestTypeFilter: (next: string) => void;
  openSections: Record<FilterSectionKey, boolean>;
  toggleSection: (key: FilterSectionKey) => void;
  onSelectMobile?: () => void;
}

export function BugSheetsFilterRail({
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
  onSelectMobile,
}: BugSheetsFilterRailProps) {
  const statusItems: {
    key: StatusFilter;
    label: string;
    dotClass: string;
  }[] = [
    { key: "open", label: "Open", dotClass: "bg-bs-accent" },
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
    { key: "not_done", label: "All non-Done", dotClass: "bg-bs-ink-secondary" },
  ];

  const visibleModules = BUG_MODULES.filter(
    (m) => (moduleCounts.map.get(m) ?? 0) > 0 || moduleFilter === m
  );

  const activeStatusLabel =
    statusItems.find((item) => item.key === statusFilter)?.label ?? statusFilter;

  const renderSectionToggle = (
    key: FilterSectionKey,
    label: string,
    activeSummary: string
  ) => {
    const isOpen = openSections[key];
    return (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => toggleSection(key)}
        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-semibold text-bs-ink-muted transition-colors hover:bg-bs-surface hover:text-bs-ink"
      >
        <span className="flex items-center gap-1.5">
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-200 ease-out",
              isOpen && "rotate-90"
            )}
          />
          <span>{label}</span>
        </span>
        {!isOpen && (
          <span className="ml-2 truncate font-medium text-bs-accent">
            {activeSummary}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-3.5">
      <div>
        {renderSectionToggle("status", "Status", activeStatusLabel)}
        <CollapsibleBody open={openSections.status}>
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
                      ? "bg-bs-accent-soft font-semibold text-bs-accent"
                      : "text-bs-ink hover:bg-bs-surface"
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
                      active ? "text-bs-accent" : "text-bs-ink-muted"
                    )}
                  >
                    {statusCounts[item.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </nav>
        </CollapsibleBody>
      </div>

      <div>
        <button
          type="button"
          aria-pressed={onlyWithRemark}
          onClick={() => {
            setOnlyWithRemark((prev) => !prev);
            onSelectMobile?.();
          }}
          className={cn(
            "flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[13px] transition-colors",
            onlyWithRemark
              ? "border-bs-warn-border bg-bs-warn-bg font-semibold text-bs-warn-ink"
              : "border-bs-border bg-bs-surface text-bs-ink hover:bg-bs-canvas"
          )}
        >
          <span className="flex items-center gap-2 truncate">
            <MessageSquare
              className={cn(
                "size-3.5 shrink-0",
                onlyWithRemark ? "text-bs-warn-ink" : "text-bs-ink-muted"
              )}
            />
            <span className="truncate">Has VP Remark</span>
          </span>
          <span
            className={cn(
              "ml-2 font-mono text-xs tabular-nums",
              onlyWithRemark ? "text-bs-warn-ink" : "text-bs-ink-muted"
            )}
          >
            {remarkCount}
          </span>
        </button>
      </div>

      <div>
        {renderSectionToggle(
          "market",
          "Market",
          market === "all" ? "All markets" : market
        )}
        <CollapsibleBody open={openSections.market}>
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
                  ? "bg-bs-accent-soft font-semibold text-bs-accent"
                  : "text-bs-ink hover:bg-bs-surface"
              )}
            >
              <span>All markets</span>
              <span
                className={cn(
                  "font-mono text-xs tabular-nums",
                  market === "all" ? "text-bs-accent" : "text-bs-ink-muted"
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
                      ? "bg-bs-accent-soft font-semibold text-bs-accent"
                      : "text-bs-ink hover:bg-bs-surface"
                  )}
                >
                  <span className="truncate">{mkt}</span>
                  <span
                    className={cn(
                      "ml-2 font-mono text-xs tabular-nums",
                      active ? "text-bs-accent" : "text-bs-ink-muted"
                    )}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </nav>
        </CollapsibleBody>
      </div>

      <div>
        <div className="mb-1.5 px-2 text-xs font-semibold text-bs-ink-muted">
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
                    ? "border-bs-accent bg-bs-accent-soft font-semibold text-bs-accent"
                    : "border-bs-border bg-bs-surface text-bs-ink hover:bg-bs-canvas"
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
                  className="overflow-hidden rounded-lg border border-bs-border bg-bs-surface"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedYear((prev) => (prev === yr ? null : yr))
                    }
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 text-left text-[13px] text-bs-ink transition-colors hover:bg-bs-canvas",
                      activeMonthBadge ? "font-semibold" : "font-medium"
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <ChevronRight
                        className={cn(
                          "size-3.5 shrink-0 text-bs-ink-muted transition-transform duration-200 ease-out",
                          isExpanded && "rotate-90"
                        )}
                      />
                      <span className="font-mono tabular-nums">{yr}</span>
                    </span>
                    {activeMonthBadge && (
                      <span className="text-xs font-semibold text-bs-accent">
                        {activeMonthBadge}
                      </span>
                    )}
                  </button>

                  <CollapsibleBody open={isExpanded}>
                    <div className="space-y-1.5 border-t border-bs-divider bg-bs-subtle p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPeriod(`year:${yr}`);
                          onSelectMobile?.();
                        }}
                        className={cn(
                          "w-full cursor-pointer rounded-md px-2 py-1 text-left text-xs font-medium transition-colors",
                          isYearAll
                            ? "bg-bs-accent text-bs-accent-ink"
                            : "bg-bs-surface text-bs-ink hover:bg-bs-accent-soft hover:text-bs-accent"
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
                                "rounded-md py-1 text-center text-xs font-medium transition-colors",
                                active
                                  ? "cursor-pointer bg-bs-accent text-bs-accent-ink"
                                  : hasData
                                    ? "cursor-pointer bg-bs-surface text-bs-ink hover:bg-bs-accent-soft hover:text-bs-accent"
                                    : "cursor-not-allowed bg-transparent text-bs-ink-disabled"
                              )}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleBody>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        {renderSectionToggle(
          "category",
          "Bug category",
          moduleFilter === "all" ? "All" : moduleFilter
        )}
        <CollapsibleBody open={openSections.category}>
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
                  ? "bg-bs-accent-soft font-semibold text-bs-accent"
                  : "text-bs-ink hover:bg-bs-surface"
              )}
            >
              <span>All categories</span>
              <span
                className={cn(
                  "font-mono text-xs tabular-nums",
                  moduleFilter === "all"
                    ? "text-bs-accent"
                    : "text-bs-ink-muted"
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
                      ? "bg-bs-accent-soft font-semibold text-bs-accent"
                      : "text-bs-ink hover:bg-bs-surface"
                  )}
                >
                  <span className="truncate">{mod}</span>
                  <span
                    className={cn(
                      "ml-2 font-mono text-xs tabular-nums",
                      active ? "text-bs-accent" : "text-bs-ink-muted"
                    )}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </nav>
        </CollapsibleBody>
      </div>

      <div>
        <div className="mb-1.5 px-2 text-xs font-semibold text-bs-ink-muted">
          Type
        </div>
        <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-bs-border bg-bs-surface p-0.5 text-xs font-medium">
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
                    ? "bg-bs-accent text-bs-accent-ink"
                    : "text-bs-ink-secondary hover:bg-bs-canvas"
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
}
