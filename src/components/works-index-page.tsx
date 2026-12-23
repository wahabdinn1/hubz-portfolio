"use client";

import { ArrowUpRight, Mail } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageShell } from "@/components/page-shell";
import { ProjectCards } from "@/components/project-cards";
import { buttonVariants } from "@/components/ui/button";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";

export function WorksIndexPage() {
  const { site: copy } = useI18n();
  const page = copy.worksPage;

  return (
    <PageShell pathname="/works">
      <div className="pt-10 sm:pt-12">
        <BackLink href="/" label={page.backLabel} />
      </div>

      <section
        aria-labelledby="works-heading"
        className="mt-8 space-y-4 border-b border-border pb-10"
      >
        <h1
          id="works-heading"
          className="text-[clamp(2.25rem,6vw,4.25rem)] font-normal leading-[1.06] tracking-[-0.025em] uppercase"
        >
          {page.heading}
        </h1>
        <p className="max-w-[58ch] text-lg text-muted sm:text-xl">{page.subtitle}</p>
      </section>

      <section aria-label={copy.workSection.heading} className="pt-12 sm:pt-16">
        <ProjectCards projects={copy.projects} />
      </section>

      <section className="mt-14 flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-secondary-background/60 p-7 sm:flex-row sm:items-center sm:p-9">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-medium">{page.ctaHeading}</h2>
          <p className="max-w-[52ch] text-muted">{page.ctaBody}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <a
            href={`mailto:${SITE_META.email}`}
            className={buttonVariants({ variant: "default" })}
          >
            <Mail strokeWidth={2} aria-hidden="true" />
            <span>{copy.nav.emailAction}</span>
          </a>
          <a
            href={SITE_META.githubUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "neutral" })}
          >
            <span>{copy.footer.githubLabel}</span>
            <ArrowUpRight strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </section>
    </PageShell>
  );
}
