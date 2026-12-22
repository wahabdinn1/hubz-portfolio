import * as React from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Paperclip,
  X,
} from "lucide-react";
import { STATUS_STYLE } from "@/components/bug-sheets-filters";
import type { BugTicket } from "@/lib/bug-sheets";
import { cn } from "@/lib/utils";

interface BugSheetsDetailPaneProps {
  ticket: BugTicket;
  isMobileDrawer: boolean;
  selectedIndex: number;
  totalCount: number;
  stepSelection: (delta: number) => void;
  copiedRowPill: number | null;
  onCopyRowId: (rowNumber: number) => void;
  copiedSingleRow: number | null;
  onCopySingleWa: (ticket: BugTicket) => void;
  sheetUrl: string | null;
  onCloseMobile: () => void;
}

export function BugSheetsDetailPane({
  ticket,
  isMobileDrawer,
  selectedIndex,
  totalCount,
  stepSelection,
  copiedRowPill,
  onCopyRowId,
  copiedSingleRow,
  onCopySingleWa,
  sheetUrl,
  onCloseMobile,
}: BugSheetsDetailPaneProps) {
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
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
            style.pill
          )}
        >
          <span className={cn("size-1.5 rounded-full", style.dot)} />
          {ticket.status}
        </span>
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
        {ticket.displayText}
      </div>

      {ticket.remarks && (
        <div className="mt-4 rounded-lg border border-bs-warn-border bg-bs-warn-bg p-3.5">
          <div className="text-xs font-semibold text-bs-warn-ink">
            Vendor remark
          </div>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-bs-warn-strong">
            {ticket.remarks}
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
                {item.value}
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
