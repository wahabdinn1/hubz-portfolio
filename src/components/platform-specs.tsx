"use client";

import { Camera, Music2, Play, Share2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/lib/i18n";

const PLATFORM_ICONS: Record<string, typeof Play> = {
  "YouTube Shorts": Play,
  "Facebook Reels": Share2,
  "Instagram Reels": Camera,
  TikTok: Music2,
};

function PlatformBadge({ platform }: { platform: string }) {
  const Icon = PLATFORM_ICONS[platform] ?? Play;
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-main"
      >
        <Icon className="size-4" strokeWidth={2} />
      </span>
      <span>{platform}</span>
    </span>
  );
}

function ScopeChips({
  scopes,
  optionalScopes,
  optionalLabel,
}: {
  scopes: string;
  optionalScopes?: string;
  optionalLabel: string;
}) {
  const split = (value?: string) => (value ? value.split(", ") : []);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {split(scopes).map((scope) => (
        <code
          key={scope}
          className="rounded-md border border-border bg-secondary-background px-2 py-0.5 font-mono text-xs text-foreground break-all"
        >
          {scope}
        </code>
      ))}
      {optionalScopes && (
        <>
          <span className="text-xs font-medium text-muted">{optionalLabel}:</span>
          {split(optionalScopes).map((scope) => (
            <code
              key={scope}
              className="rounded-md border border-dashed border-border-strong bg-background px-2 py-0.5 font-mono text-xs text-muted break-all"
            >
              {scope}
            </code>
          ))}
        </>
      )}
    </div>
  );
}

/** Platform envelope: clean editorial table on lg+, one card per platform below. */
export function PlatformSpecs() {
  const { site: copy } = useI18n();
  const { columns, optionalLabel } = copy.specSection;

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-border bg-background lg:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary-background">
              <TableHead>{columns.platform}</TableHead>
              <TableHead>{columns.duration}</TableHead>
              <TableHead>{columns.delivery}</TableHead>
              <TableHead>{columns.scopes}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {copy.platformSpecs.map((row) => (
              <TableRow key={row.platform}>
                <TableCell className="align-top font-heading font-medium whitespace-nowrap">
                  <PlatformBadge platform={row.platform} />
                </TableCell>
                <TableCell className="align-top whitespace-nowrap text-muted tabular-nums">
                  {row.duration}
                </TableCell>
                <TableCell className="align-top text-muted">{row.delivery}</TableCell>
                <TableCell className="align-top">
                  <ScopeChips
                    scopes={row.scopes}
                    optionalScopes={row.optionalScopes}
                    optionalLabel={optionalLabel}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:hidden">
        {copy.platformSpecs.map((row) => (
          <li
            key={row.platform}
            className="min-w-0 space-y-3 rounded-2xl border border-border bg-background p-5"
          >
            <h3 className="text-lg font-medium">
              <PlatformBadge platform={row.platform} />
            </h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted">{columns.duration}</dt>
                <dd className="tabular-nums text-foreground">{row.duration}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">{columns.delivery}</dt>
                <dd className="text-muted">{row.delivery}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted">{columns.scopes}</dt>
                <dd>
                  <ScopeChips
                    scopes={row.scopes}
                    optionalScopes={row.optionalScopes}
                    optionalLabel={optionalLabel}
                  />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
