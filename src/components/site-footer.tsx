"use client";

import Link from "next/link";
import { ArrowUp, Mail, Scale, Send, ShieldCheck } from "lucide-react";
import { GitHubIcon } from "@/components/github-icon";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";

const FOOTER_LINK =
  "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-main-foreground/20 px-3.5 text-xs font-medium text-main-foreground transition-colors hover:border-main-foreground hover:bg-main-foreground hover:text-foreground sm:text-sm";

export function SiteFooter() {
  const { site: copy } = useI18n();

  return (
    <footer className="mt-24 border-t border-border bg-foreground text-main-foreground">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 pt-14 pb-28 sm:px-6 sm:pb-24 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-8">
        <div className="min-w-0 space-y-2.5">
          <p className="font-heading text-2xl font-medium sm:text-3xl">
            {SITE_META.name}
          </p>
          <p className="text-sm text-main-foreground/75">
            {copy.footer.operatorNote}
          </p>
          <a
            href={`mailto:${SITE_META.email}`}
            className="inline-flex items-center gap-2 break-all text-base font-medium text-main-foreground underline decoration-main-foreground/40 underline-offset-4 transition-colors hover:decoration-main-foreground"
          >
            <Mail className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{SITE_META.email}</span>
          </a>
        </div>

        <nav aria-label="Footer navigation" className="shrink-0">
          <ul className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap">
            <li>
              <Link href="/works/hubz-publisher" className={FOOTER_LINK}>
                <Send className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{SITE_META.appName}</span>
              </Link>
            </li>
            <li>
              <Link
                href="/terms"
                title={copy.specSection.termsLabel}
                className={FOOTER_LINK}
              >
                <Scale className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.footer.termsLabel}</span>
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={FOOTER_LINK}>
                <ShieldCheck className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.footer.privacyLabel}</span>
              </Link>
            </li>
            <li>
              <a
                href={SITE_META.githubUrl}
                target="_blank"
                rel="noreferrer"
                className={FOOTER_LINK}
              >
                <GitHubIcon className="size-3.5 shrink-0" />
                <span>{copy.footer.githubLabel}</span>
              </a>
            </li>
            <li>
              <a
                href="#top"
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-main-foreground px-4 text-xs font-medium text-foreground transition-colors hover:bg-accent-soft sm:text-sm"
              >
                <ArrowUp className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.footer.backToTop}</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
