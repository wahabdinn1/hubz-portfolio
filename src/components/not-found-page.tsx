"use client";

import Link from "next/link";
import { PageShell } from "@/components/page-shell";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function NotFoundPage() {
  const { site: copy } = useI18n();
  const page = copy.notFound;

  return (
    <PageShell pathname="/404">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-20 text-center sm:py-28">
        <p
          aria-hidden="true"
          className="font-heading text-7xl font-normal tracking-tight text-main sm:text-8xl"
        >
          404
        </p>
        <div className="max-w-[46ch] space-y-3">
          <h1 className="text-3xl font-medium sm:text-5xl">{page.heading}</h1>
          <p className="text-base text-muted sm:text-lg">{page.body}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            {page.homeCta}
          </Link>
          <Link
            href="/terms"
            className={buttonVariants({ variant: "neutral", size: "lg" })}
          >
            {page.termsCta}
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
