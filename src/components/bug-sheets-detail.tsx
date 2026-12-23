import * as React from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Paperclip,
  RefreshCw,
  X,
} from "lucide-react";
import { STATUS_STYLE } from "@/components/bug-sheets-filters";
import {
  EDITABLE_STATUSES,
  collapseBlankLines,
  isTicketNewToday,
  tokenizeRichText,
  type BugTicket,
  type EditableBugStatus,
} from "@/lib/bug-sheets";
import { cn } from "@/lib/utils";

interface BugSheetsDetailPaneProps {
  ticket: BugTicket;
  todayIso: string;
  isMobileDrawer: boolean;
  selectedIndex: number;
  totalCount: number;
  stepSelection: (delta: number) => void;
  allRowNumbers: Set<number>;
  onJumpToRow: (rowNumber: number) => void;
  copiedRowPill: number | null;
  onCopyRowId: (rowNumber: number) => void;
  copiedSingleRow: number | null;
  onCopySingleWa: (ticket: BugTicket) => void;
  updatingStatusRow: number | null;
  onUpdateStatus: (ticket: BugTicket, nextStatus: EditableBugStatus) => void;
  sheetUrl: string | null;
  onCloseMobile: () => void;
}

function RichText({
  text,
  allRowNumbers,
  onJumpToRow,
  copiedValue,
  onCopyValue,
}: {
  text: string;
  allRowNumbers: Set<number>;
  onJumpToRow: (rowNumber: number) => void;
  copiedValue: string | null;
  onCopyValue: (val: string) => void;
}) {
  const normalized = collapseBlankLines(text);
  const tokens = React.useMemo(() => tokenizeRichText(normalized), [normalized]);

  return (
    <>
      {tokens.map((token, idx) => {
        if (token.type === "text") {
          return <React.Fragment key={idx}>{token.value}</React.Fragment>;
        }
        if (token.type === "email") {
          const isCopied = copiedValue === token.value;
          return (
            <span
              key={idx}
              className="inline-flex max-w-full flex-wrap items-baseline gap-1"
            >
              <a
                href={`mailto:${token.value}`}
                className="break-all font-medium text-bs-accent underline decoration-bs-accent underline-offset-2 hover:text-bs-accent-hover"
              >
                {token.value}
              </a>
              <button
                type="button"
                onClick={() => onCopyValue(token.value)}
                aria-label={`Copy email ${token.value}`}
                title={isCopied ? "Copied email" : `Copy ${token.value}`}
                className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border border-bs-border bg-bs-canvas text-bs-ink-muted hover:border-bs-accent hover:text-bs-accent"
              >
                {isCopied ? (
                  <Check className="size-3 text-bs-success" />
                ) : (
                  <Copy className="size-3" />
                )}
              </button>
            </span>
          );
        }
        if (token.type === "url") {
          const isCopied = copiedValue === token.value;
          return (
            <span
              key={idx}
              className="inline-flex max-w-full flex-wrap items-baseline gap-1"
            >
              <a
                href={token.href}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-medium text-bs-accent underline decoration-bs-accent underline-offset-2 hover:text-bs-accent-hover"
              >
                {token.value}
              </a>
              <button
                type="button"
                onClick={() => onCopyValue(token.value)}
                aria-label={`Copy link ${token.value}`}
                title={isCopied ? "Copied link" : "Copy link"}
                className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border border-bs-border bg-bs-canvas text-bs-ink-muted hover:border-bs-accent hover:text-bs-accent"
              >
                {isCopied ? (
                  <Check className="size-3 text-bs-success" />
                ) : (
                  <Copy className="size-3" />
                )}
              </button>
            </span>
          );
        }
        if (token.type === "ticket") {
          if (!allRowNumbers.has(token.rowNumber)) {
            return <React.Fragment key={idx}>{token.value}</React.Fragment>;
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onJumpToRow(token.rowNumber)}
              title={`Open ticket ${token.value}`}
              className="inline-flex cursor-pointer items-center rounded bg-bs-accent-soft px-1.5 py-0.5 font-mono text-xs font-semibold text-bs-accent transition-colors hover:bg-bs-accent hover:text-bs-accent-ink"
            >
              {token.value}
            </button>
          );
        }
        const isCopied = copiedValue === token.value;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onCopyValue(token.value)}
            title={isCopied ? "Copied handle" : `Copy ${token.value}`}
            className="inline-flex cursor-pointer items-center gap-1 rounded bg-bs-subtle px-1.5 py-0.5 font-mono text-xs font-medium text-bs-ink hover:bg-bs-accent-soft hover:text-bs-accent"
          >
            <span>{token.value}</span>
            {isCopied ? (
              <Check className="size-3 text-bs-success" />
            ) : (
              <Copy className="size-3 text-bs-ink-muted" />
            )}
          </button>
        );
      })}
    </>
  );
}

function StatusDropdown({
  ticket,
  isUpdating,
  onSelect,
}: {
  ticket: BugTicket;
  isUpdating: boolean;
  onSelect: (nextStatus: EditableBugStatus) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const style = STATUS_STYLE[ticket.status];
  const isOpenMenu = open && !isUpdating;

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        aria-label="Update ticket status (Column J)"
        aria-haspopup="listbox"
        aria-expanded={isOpenMenu}
        disabled={isUpdating}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bs-accent disabled:cursor-not-allowed disabled:opacity-70",
          style.pill
        )}
      >
        {isUpdating ? (
          <RefreshCw
            className="size-3 shrink-0 animate-spin"
            aria-hidden="true"
          />
        ) : (
          <span
            className={cn("size-1.5 shrink-0 rounded-full", style.dot)}
            aria-hidden="true"
          />
        )}
        <span>{ticket.status}</span>
        <ChevronDown
          className={cn(
            "size-3 shrink-0 opacity-75 transition-transform duration-150",
            isOpenMenu && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      <div
        role="listbox"
        aria-label="Ticket status options"
        aria-hidden={!isOpenMenu}
        inert={!isOpenMenu}
        className={cn(
          "absolute top-full left-0 z-30 mt-1.5 w-48 origin-top-left rounded-xl border border-bs-border bg-bs-surface p-1.5 shadow-lg transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]",
          isOpenMenu
            ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
            : "pointer-events-none invisible -translate-y-1 scale-[0.97] opacity-0"
        )}
      >
        {EDITABLE_STATUSES.map((st) => {
          const isActive = ticket.status === st;
          return (
            <button
              key={st}
              type="button"
              role="option"
              aria-selected={isActive}
              onClick={() => {
                setOpen(false);
                if (st !== ticket.status) {
                  onSelect(st);
                }
              }}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors",
                isActive
                  ? "bg-bs-accent-soft font-semibold text-bs-ink"
                  : "font-medium text-bs-ink-secondary hover:bg-bs-subtle hover:text-bs-ink"
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    STATUS_STYLE[st].dot
                  )}
                  aria-hidden="true"
                />
                <span>{st}</span>
              </span>
              {isActive && (
                <Check
                  className="size-3.5 shrink-0 text-bs-accent"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BugSheetsDetailPane({
  ticket,
  todayIso,
  isMobileDrawer,
  selectedIndex,
  totalCount,
  stepSelection,
  allRowNumbers,
  onJumpToRow,
  copiedRowPill,
  onCopyRowId,
  copiedSingleRow,
  onCopySingleWa,
  updatingStatusRow,
  onUpdateStatus,
  sheetUrl,
  onCloseMobile,
}: BugSheetsDetailPaneProps) {
  const [copiedValue, setCopiedValue] = React.useState<string | null>(null);
  const [copiedDesc, setCopiedDesc] = React.useState(false);
  const timersRef = React.useRef<{
    inline: number | null;
    desc: number | null;
  }>({ inline: null, desc: null });

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      if (timers.inline !== null) window.clearTimeout(timers.inline);
      if (timers.desc !== null) window.clearTimeout(timers.desc);
    };
  }, []);

  const handleCopyValue = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedValue(val);
      if (timersRef.current.inline !== null) {
        window.clearTimeout(timersRef.current.inline);
      }
      timersRef.current.inline = window.setTimeout(() => {
        timersRef.current.inline = null;
        setCopiedValue(null);
      }, 1600);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleCopyPlainText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(collapseBlankLines(text));
      setCopiedDesc(true);
      if (timersRef.current.desc !== null) {
        window.clearTimeout(timersRef.current.desc);
      }
      timersRef.current.desc = window.setTimeout(() => {
        timersRef.current.desc = null;
        setCopiedDesc(false);
      }, 1600);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const isNewToday = isTicketNewToday(ticket.dateIso, todayIso);
  const detailItems: {
    label: string;
    value: string;
    mono?: boolean;
    rich?: boolean;
  }[] = [{ label: "Reporter", value: ticket.reporter || "-", mono: true, rich: Boolean(ticket.reporter) }];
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
    detailItems.push({
      label: "CC email",
      value: ticket.ccEmail,
      mono: true,
      rich: true,
    });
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
      <div className="flex items-center justify-between gap-2 border-b border-bs-divider pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCopyRowId(ticket.rowNumber)}
            title="Click to copy row number"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-bs-border bg-bs-canvas px-2.5 py-1 font-mono text-xs font-semibold text-bs-ink hover:border-bs-accent"
          >
            <span>#{ticket.rowNumber}</span>
            {copiedRowPill === ticket.rowNumber ? (
              <Check className="size-3.5 text-bs-success" />
            ) : (
              <Copy className="size-3 text-bs-ink-muted" />
            )}
          </button>
          <div className="inline-flex items-center rounded-md border border-bs-border bg-bs-surface">
            <button
              type="button"
              onClick={() => stepSelection(-1)}
              disabled={selectedIndex <= 0}
              aria-label="Previous ticket"
              className="flex h-7 w-7 cursor-pointer items-center justify-center border-r border-bs-border text-bs-ink-secondary hover:bg-bs-canvas disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronUp className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => stepSelection(1)}
              disabled={selectedIndex < 0 || selectedIndex >= totalCount - 1}
              aria-label="Next ticket"
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-bs-ink-secondary hover:bg-bs-canvas disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronDown className="size-4" />
            </button>
          </div>
        </div>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close ticket details"
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-bs-border text-bs-ink-secondary hover:bg-bs-canvas"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Category heading placed above metadata pills to avoid eyebrow patterns */}
      <h2 className="mt-3.5 text-base font-semibold leading-snug tracking-[-0.015em] [font-variation-settings:normal] text-bs-ink">
        {ticket.module}
      </h2>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <StatusDropdown
          key={ticket.rowNumber}
          ticket={ticket}
          isUpdating={updatingStatusRow === ticket.rowNumber}
          onSelect={(next) => onUpdateStatus(ticket, next)}
        />
        {isNewToday && (
          <span className="inline-flex items-center rounded-full border border-bs-success-border bg-bs-success-bg px-2.5 py-0.5 text-xs font-medium text-bs-success-ink">
            New
          </span>
        )}
        <span className="inline-flex items-center rounded-full border border-bs-border bg-bs-canvas px-2.5 py-0.5 text-xs font-medium text-bs-ink">
          {ticket.market}
        </span>
        <span className="font-mono text-xs text-bs-ink-muted">
          {ticket.dateIso || ticket.timestampRaw || "No date"}
        </span>
        {ticket.requestType === "Feature" && (
          <span className="inline-flex items-center rounded-full border border-bs-warn-border bg-bs-warn-bg px-2.5 py-0.5 text-xs font-medium text-bs-warn-ink">
            Feature
          </span>
        )}
      </div>

      <div className="mt-3 max-w-[68ch] whitespace-pre-line break-words text-[15px] leading-[1.68] text-bs-ink">
        <RichText
          text={ticket.displayText}
          allRowNumbers={allRowNumbers}
          onJumpToRow={onJumpToRow}
          copiedValue={copiedValue}
          onCopyValue={(val) => void handleCopyValue(val)}
        />
      </div>

      {ticket.remarks && (
        <div className="mt-4 rounded-lg border border-bs-warn-border bg-bs-warn-bg p-3.5">
          <div className="text-xs font-semibold text-bs-warn-ink">
            VP Remark
          </div>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-bs-warn-strong">
            <RichText
              text={ticket.remarks}
              allRowNumbers={allRowNumbers}
              onJumpToRow={onJumpToRow}
              copiedValue={copiedValue}
              onCopyValue={(val) => void handleCopyValue(val)}
            />
          </p>
        </div>
      )}

      {ticket.mediaLinks.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-bs-ink-secondary">
            Attachments
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {ticket.mediaLinks.map((url, idx) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-bs-border bg-bs-canvas px-3 py-1.5 text-xs font-medium text-bs-ink hover:border-bs-accent hover:bg-bs-surface"
              >
                <Paperclip className="size-3.5 text-bs-ink-muted" />
                Drive file {idx + 1}
                <ExternalLink className="size-3 text-bs-ink-muted" />
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-bs-divider pt-4">
        <div className="text-xs font-semibold text-bs-ink-secondary">
          Ticket details
        </div>
        <dl className="mt-2.5 grid grid-cols-1 gap-y-2 text-xs sm:grid-cols-[110px_1fr] sm:gap-x-3">
          {detailItems.map((item) => (
            <React.Fragment key={item.label}>
              <dt className="font-medium text-bs-ink-muted">{item.label}</dt>
              <dd
                className={cn(
                  "break-words text-bs-ink",
                  item.mono && "font-mono"
                )}
              >
                {item.rich ? (
                  <RichText
                    text={item.value}
                    allRowNumbers={allRowNumbers}
                    onJumpToRow={onJumpToRow}
                    copiedValue={copiedValue}
                    onCopyValue={(val) => void handleCopyValue(val)}
                  />
                ) : (
                  item.value
                )}
              </dd>
            </React.Fragment>
          ))}
        </dl>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-bs-divider pt-4">
        <button
          type="button"
          onClick={() => onCopySingleWa(ticket)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-bs-accent px-3.5 text-xs font-medium text-bs-accent-ink hover:bg-bs-accent-hover"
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
        <button
          type="button"
          onClick={() => void handleCopyPlainText(ticket.displayText)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-3 text-xs font-medium text-bs-ink hover:bg-bs-canvas"
        >
          {copiedDesc ? (
            <Check className="size-3.5 text-bs-success" />
          ) : (
            <Copy className="size-3.5 text-bs-ink-muted" />
          )}
          {copiedDesc ? "Copied text" : "Copy text"}
        </button>
        {sheetUrl && (
          <a
            href={sheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-bs-border bg-bs-surface px-3 text-xs font-medium text-bs-ink hover:bg-bs-canvas"
          >
            <ExternalLink className="size-3.5 text-bs-ink-muted" />
            Open Google Sheet
          </a>
        )}
      </div>
    </div>
  );
}
