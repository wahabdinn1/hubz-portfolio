"use client";

import Link from "next/link";
import { BookOpen, Calendar, Mail, Scale, ShieldCheck } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageShell } from "@/components/page-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";

export function LegalDocumentPage({ doc }: { doc: "terms" | "privacy" }) {
  const { site, legal, setLocale } = useI18n();
  const documentData = legal[doc];
  const nav = site.nav;
  const pathname = doc === "terms" ? "/terms" : "/privacy";
  const DocIcon = doc === "terms" ? Scale : ShieldCheck;

  return (
    <PageShell pathname={pathname}>
      <div className="pt-10 sm:pt-12">
        <BackLink href="/" label={documentData.backLabel} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        <nav
          aria-label={nav.onThisPage}
          className="hidden rounded-2xl border border-border bg-secondary-background/50 p-5 lg:sticky lg:top-8 lg:block"
        >
          <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
            <BookOpen className="size-4 shrink-0 text-main" strokeWidth={2} aria-hidden="true" />
            <span>{nav.onThisPage}</span>
          </p>
          <ol className="space-y-1 text-sm">
            {documentData.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block rounded-lg px-2.5 py-1.5 font-medium text-muted transition-colors hover:bg-background hover:text-foreground"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0 overflow-hidden rounded-2xl border border-border bg-background">
          <header className="space-y-4 border-b border-border bg-secondary-background/40 p-6 sm:p-10">
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-[clamp(2.25rem,5vw,3.75rem)] font-normal leading-[1.06]">
                {documentData.title}
              </h1>
              <span
                aria-hidden="true"
                className="hidden size-12 shrink-0 place-items-center rounded-xl bg-accent-soft text-main sm:grid"
              >
                <DocIcon className="size-6" strokeWidth={2} />
              </span>
            </div>
            <p className="max-w-[62ch] text-base leading-relaxed text-muted sm:text-lg">
              {documentData.summary}
            </p>
            <Badge variant="neutral" className="gap-1.5 px-3 py-1 text-sm">
              <Calendar className="size-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
              <span>
                {documentData.effectiveDateLabel}:{" "}
                <time className="font-medium text-foreground">{documentData.effectiveDate}</time>
              </span>
            </Badge>
          </header>

          <div className="space-y-10 p-6 sm:p-10">
            {documentData.authorityNotice && (
              <div
                role="note"
                className="max-w-[70ch] rounded-xl border border-border bg-accent-soft p-5"
              >
                <p className="text-foreground">{documentData.authorityNotice}</p>
                <p className="mt-2">
                  <button
                    type="button"
                    onClick={() => setLocale("en")}
                    className="text-link cursor-pointer break-all"
                  >
                    {SITE_META.domain}
                    {pathname}
                  </button>
                </p>
              </div>
            )}

            {documentData.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`heading-${section.id}`}
                className="max-w-[70ch] space-y-3"
              >
                <h2 id={`heading-${section.id}`} className="text-2xl font-medium">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="leading-relaxed text-foreground/90">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-3 text-foreground/90">
                        <span
                          aria-hidden="true"
                          className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-main"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-secondary-background/40 p-6 sm:px-10">
            <Link
              href={documentData.otherDocPath}
              className={buttonVariants({ variant: "neutral" })}
            >
              {documentData.otherDocLabel}
            </Link>
            <a
              href={`mailto:${SITE_META.email}`}
              className="text-link inline-flex items-center gap-2 break-all"
            >
              <Mail className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{SITE_META.email}</span>
            </a>
          </footer>
        </article>
      </div>
    </PageShell>
  );
}
