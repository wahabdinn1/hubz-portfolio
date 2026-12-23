"use client";

import Link from "next/link";
import { ArrowUpRight, Briefcase, Layers } from "lucide-react";
import { GitHubIcon } from "@/components/github-icon";
import { PageShell } from "@/components/page-shell";
import { ProjectCards } from "@/components/project-cards";
import { SectionHeading } from "@/components/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Marquee from "@/components/ui/marquee";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";

const splitList = (value: string) => value.split(", ");

export function PortfolioHome() {
  const { site: copy } = useI18n();
  const marqueeItems = [
    ...new Set([
      ...copy.platformSpecs.map((row) => row.platform),
      ...splitList(copy.practiceSection.stackList),
    ]),
  ];

  return (
    <PageShell pathname="/">
      {/* Centered editorial hero */}
      <section
        aria-labelledby="hero-heading"
        className="mx-auto max-w-[920px] pt-16 pb-14 text-center sm:pt-24 sm:pb-20"
      >
        <p className="text-sm font-medium text-muted">{copy.hero.roles}</p>
        <h1
          id="hero-heading"
          className="mt-5 text-[clamp(2.5rem,7vw,5.25rem)] font-normal leading-[1.06] tracking-[-0.03em] uppercase text-foreground"
        >
          {SITE_META.name}
        </h1>
        <p className="mx-auto mt-6 max-w-[48ch] text-lg leading-relaxed text-muted sm:text-xl">
          {copy.hero.statement}
        </p>
      </section>

      {/* Quiet stack marquee */}
      <div className="overflow-hidden rounded-2xl border border-border">
        <Marquee items={marqueeItems} label={copy.nav.marqueeLabel} />
      </div>

      {/* Selected work */}
      <section id="work" aria-labelledby="work-heading" className="space-y-8 pt-20 sm:pt-24">
        <SectionHeading
          id="work-heading"
          title={copy.workSection.heading}
          intro={copy.workSection.intro}
        />
        <ProjectCards projects={copy.projects} />
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>{copy.specSection.legalNotePrefix}</span>
          <Link href="/terms" className="text-link">
            {copy.specSection.termsLabel}
          </Link>
          <Link href="/privacy" className="text-link">
            {copy.specSection.privacyLabel}
          </Link>
        </p>
      </section>

      {/* Experience */}
      <section id="experience" aria-labelledby="experience-heading" className="space-y-8 pt-20 sm:pt-24">
        <SectionHeading
          id="experience-heading"
          title={copy.experienceSection.heading}
          intro={copy.experienceSection.intro}
        />
        <ol className="space-y-4">
          {copy.experience.map((item, index) => {
            const isCurrent = index === 0;
            const stepNumber = String(index + 1).padStart(2, "0");
            return (
              <li
                key={`${item.company}-${item.period}`}
                className={`grid gap-5 rounded-2xl border border-border p-6 transition-colors duration-200 sm:p-7 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8 ${
                  isCurrent
                    ? "border-l-4 border-l-main bg-background shadow-sm"
                    : "bg-secondary-background/55 hover:border-border-strong hover:bg-background"
                }`}
              >
                <div className="border-b border-border pb-4 md:border-r md:border-b-0 md:pr-6 md:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-muted">
                      {stepNumber}
                    </span>
                    {isCurrent && (
                      <Badge variant="default">{copy.experienceSection.currentLabel}</Badge>
                    )}
                  </div>
                  <p className="mt-3 text-sm font-medium text-foreground tabular-nums">
                    {item.period}
                  </p>
                  <p className="mt-1 text-xs text-muted">{item.location}</p>
                </div>

                <div className="min-w-0">
                  <h3 className="text-xl font-medium text-foreground">{item.role}</h3>
                  <p className="mt-1 text-sm font-medium text-main">{item.company}</p>
                  <p className="mt-3 max-w-[64ch] text-sm leading-relaxed text-muted sm:text-base">
                    {item.summary}
                  </p>
                  <ul aria-label={item.company} className="mt-4 flex flex-wrap gap-1.5">
                    {item.tags.map((tag) => (
                      <li key={tag}>
                        <Badge variant="neutral">{tag}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Practice and stack */}
      <section aria-labelledby="practice-heading" className="space-y-8 pt-20 sm:pt-24">
        <SectionHeading id="practice-heading" title={copy.practiceSection.heading} />
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="bg-secondary-background/50">
            <CardHeader className="flex flex-row items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-main"
              >
                <Briefcase className="size-5" strokeWidth={2} />
              </span>
              <CardTitle>
                <h3 className="text-xl font-medium">{copy.practiceSection.leftHeading}</h3>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted">{copy.practiceSection.leftBody}</p>
            </CardContent>
          </Card>
          <Card className="bg-secondary-background/50">
            <CardHeader className="flex flex-row items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-main"
              >
                <Layers className="size-5" strokeWidth={2} />
              </span>
              <CardTitle>
                <h3 className="text-xl font-medium">{copy.practiceSection.rightHeading}</h3>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-muted">{copy.practiceSection.rightBody}</p>
              <ul aria-label={copy.practiceSection.stackLabel} className="flex flex-wrap gap-2">
                {splitList(copy.practiceSection.stackList).map((tool) => (
                  <li key={tool}>
                    <Badge variant="neutral">{tool}</Badge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <a
          href={SITE_META.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="group flex flex-col justify-between gap-4 rounded-2xl bg-main p-7 text-main-foreground transition-colors hover:bg-foreground sm:flex-row sm:items-center sm:p-9"
        >
          <span className="space-y-1.5">
            <span className="inline-flex items-center gap-2 font-mono text-sm font-medium text-main-foreground/85">
              <GitHubIcon className="size-4" />
              <span>{SITE_META.githubHandle}</span>
            </span>
            <span className="block font-heading text-2xl font-medium">
              {copy.practiceSection.githubTitle}
            </span>
            <span className="block text-sm text-main-foreground/80">
              {copy.practiceSection.githubCta}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-main-foreground/25 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          >
            <ArrowUpRight className="size-5" strokeWidth={2} />
          </span>
        </a>
      </section>
    </PageShell>
  );
}
