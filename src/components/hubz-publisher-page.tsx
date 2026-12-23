"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  FolderInput,
  Mail,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PageShell } from "@/components/page-shell";
import { PlatformSpecs } from "@/components/platform-specs";
import { SectionHeading } from "@/components/section-heading";
import { buttonVariants } from "@/components/ui/button";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";

const STEP_ICONS = [FolderInput, SlidersHorizontal, UploadCloud, BarChart3];

export function HubzPublisherPage() {
  const { site: copy } = useI18n();
  const page = copy.productPage;

  return (
    <PageShell pathname="/works/hubz-publisher">
      <div className="pt-10 sm:pt-12">
        <BackLink href="/works" label={page.backLabel} />
      </div>

      <section
        aria-labelledby="product-heading"
        className="mt-8 space-y-6 border-b border-border pb-10"
      >
        <div className="flex items-start justify-between gap-4">
          <h1
            id="product-heading"
            className="text-[clamp(2.25rem,6vw,4.5rem)] font-normal leading-[1.05] tracking-[-0.025em] uppercase"
          >
            {page.heading}
          </h1>
          <Image
            src="/hubz-publisher-logo.png"
            alt="Hubz Publisher logo"
            width={64}
            height={64}
            className="hidden size-16 shrink-0 rounded-2xl border border-border sm:block"
          />
        </div>
        <p className="max-w-[60ch] text-lg text-muted sm:text-xl">{page.subtitle}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/terms"
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            <Scale strokeWidth={2} aria-hidden="true" />
            <span>{copy.specSection.termsLabel}</span>
          </Link>
          <Link
            href="/privacy"
            className={buttonVariants({ variant: "neutral", size: "lg" })}
          >
            <ShieldCheck strokeWidth={2} aria-hidden="true" />
            <span>{copy.specSection.privacyLabel}</span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="workflow-heading" className="space-y-8 pt-16 sm:pt-20">
        <SectionHeading id="workflow-heading" title={page.workflowHeading} />
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {page.workflowSteps.map((item, idx) => {
            const StepIcon = STEP_ICONS[idx % STEP_ICONS.length];
            return (
              <li
                key={item.step}
                className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-secondary-background/50 p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-11 place-items-center rounded-xl bg-accent-soft font-heading text-base font-medium text-main"
                  >
                    {item.step}
                  </span>
                  <span
                    aria-hidden="true"
                    className="grid size-9 place-items-center rounded-xl border border-border bg-background text-muted"
                  >
                    <StepIcon className="size-4" strokeWidth={2} />
                  </span>
                </div>
                <h3 className="text-lg font-medium">{item.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{item.detail}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="api-heading" className="space-y-8 pt-16 sm:pt-20">
        <SectionHeading id="api-heading" title={page.apiHeading} intro={page.apiIntro} />
        <PlatformSpecs />
      </section>

      <section className="grid gap-6 pt-16 sm:pt-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div
          aria-labelledby="security-heading"
          role="region"
          className="space-y-6 rounded-2xl border border-border bg-secondary-background/60 p-7 sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-main"
            >
              <ShieldCheck className="size-5" strokeWidth={2} />
            </span>
            <h2 id="security-heading" className="text-[clamp(1.5rem,3vw,2.25rem)] font-medium">
              {page.securityHeading}
            </h2>
          </div>
          <ul className="space-y-4">
            {page.securityPoints.map((point) => (
              <li key={point} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-main"
                >
                  <Check className="size-3.5" strokeWidth={2.5} />
                </span>
                <span className="text-foreground/90">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          aria-labelledby="legal-heading"
          role="region"
          className="flex flex-col gap-6 rounded-2xl border border-border bg-background p-7 sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-main"
            >
              <Scale className="size-5" strokeWidth={2} />
            </span>
            <h2 id="legal-heading" className="text-[clamp(1.5rem,3vw,2.25rem)] font-medium">
              {page.legalHeading}
            </h2>
          </div>
          <p className="text-muted">{page.legalIntro}</p>
          <div className="flex flex-col items-start gap-3">
            <Link href="/terms" className={buttonVariants({ variant: "default" })}>
              <Scale strokeWidth={2} aria-hidden="true" />
              <span>{copy.specSection.termsLabel}</span>
              <ArrowUpRight strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link href="/privacy" className={buttonVariants({ variant: "neutral" })}>
              <ShieldCheck strokeWidth={2} aria-hidden="true" />
              <span>{copy.specSection.privacyLabel}</span>
              <ArrowUpRight strokeWidth={2} aria-hidden="true" />
            </Link>
            <a
              href={`mailto:${SITE_META.email}`}
              className="text-link inline-flex items-center gap-2 pt-1 break-all"
            >
              <Mail className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{SITE_META.email}</span>
            </a>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
