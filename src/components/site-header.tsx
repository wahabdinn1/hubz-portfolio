"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Grip, Mail, X } from "lucide-react";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";
import type { Locale } from "@/lib/locale";

export function SiteHeader({ pathname }: { pathname: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { locale, setLocale, site: copy } = useI18n();

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const pageItems = [
    { label: copy.nav.home, href: "/" },
    { label: copy.nav.works, href: "/works" },
    { label: SITE_META.appName, href: "/works/hubz-publisher" },
  ];

  const legalItems = [
    { label: copy.specSection.termsLabel, href: "/terms" },
    { label: copy.specSection.privacyLabel, href: "/privacy" },
  ];

  const isActive = (href: string) => pathname === href;

  const langButton = (target: Locale, label: string) => {
    const active = locale === target;
    return (
      <button
        type="button"
        onClick={() => setLocale(target)}
        aria-pressed={active}
        className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-3.5 text-xs font-medium transition-colors ${
          active
            ? "bg-main text-main-foreground"
            : "text-muted hover:text-foreground"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <header>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:border focus:border-border-strong focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-shadow-sm"
      >
        {copy.nav.skipToContent}
      </a>

      <div
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-foreground/35 transition-opacity duration-300 ease-out ${
          menuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <div
        id="site-menu-panel"
        role="dialog"
        aria-modal={menuOpen}
        aria-hidden={!menuOpen}
        aria-label={copy.nav.menuLabel}
        inert={!menuOpen}
        className={`fixed inset-x-4 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+4.5rem)] z-50 mx-auto max-h-[calc(100dvh-7.5rem)] w-auto max-w-[780px] origin-bottom overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-shadow transition-[opacity,transform,visibility] duration-[380ms] ease-[cubic-bezier(0.16,1,0.3,1)] sm:inset-x-6 sm:p-10 ${
          menuOpen
            ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
            : "pointer-events-none invisible translate-y-6 scale-[0.96] opacity-0"
        }`}
      >
        <div
          className={`transition-opacity duration-300 ${
            menuOpen ? "delay-75 opacity-100" : "opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="group inline-flex items-center gap-3"
            >
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-xl bg-main font-heading text-xs font-semibold text-main-foreground"
              >
                WS
              </span>
              <span className="flex flex-col">
                <span className="font-heading text-base leading-tight font-medium text-foreground">
                  {SITE_META.name}
                </span>
                <span className="font-mono text-xs text-muted">
                  {SITE_META.domainLabel}
                </span>
              </span>
            </Link>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex rounded-full border border-border bg-secondary-background p-0.5"
            >
              {langButton("en", "EN")}
              {langButton("id", "ID")}
            </div>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            <nav aria-label="Primary navigation">
              <p className="mb-2.5 px-3 text-xs font-medium text-muted">
                {copy.nav.pagesHeading}
              </p>
              <ul className="flex flex-col gap-1">
                {pageItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-10 items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                          active
                            ? "bg-accent-soft text-main"
                            : "text-foreground/85 hover:bg-secondary-background hover:text-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <nav aria-label="Legal navigation">
              <p className="mb-2.5 px-3 text-xs font-medium text-muted">
                {copy.nav.legalHeading}
              </p>
              <ul className="flex flex-col gap-1">
                {legalItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-10 items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                          active
                            ? "bg-accent-soft text-main"
                            : "text-foreground/85 hover:bg-secondary-background hover:text-foreground"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div>
              <p className="mb-2.5 px-3 text-xs font-medium text-muted">
                {copy.nav.contactHeading}
              </p>
              <ul className="flex flex-col gap-1">
                <li>
                  <a
                    href={`mailto:${SITE_META.email}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-foreground/85 transition-colors hover:bg-secondary-background hover:text-foreground"
                  >
                    <Mail className="size-4 shrink-0 text-muted" aria-hidden="true" />
                    <span className="break-all">{SITE_META.email}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_META.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-foreground/85 transition-colors hover:bg-secondary-background hover:text-foreground"
                  >
                    <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                    <span>
                      {copy.footer.githubLabel} ({SITE_META.githubHandle})
                    </span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
        <div
          className={`pointer-events-auto inline-flex items-center rounded-full border border-main-foreground/20 bg-main p-1.5 text-main-foreground shadow-shadow transition-[gap,padding,transform] duration-[340ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            menuOpen ? "gap-0 px-2" : "gap-2.5"
          }`}
        >
          <div
            className={`grid transition-[grid-template-columns,opacity] duration-[340ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              menuOpen
                ? "pointer-events-none grid-cols-[0fr] opacity-0"
                : "grid-cols-[1fr] opacity-100"
            }`}
          >
            <div className="min-w-0 overflow-hidden">
              <Link
                href="/"
                aria-label={SITE_META.name}
                aria-hidden={menuOpen}
                tabIndex={menuOpen ? -1 : 0}
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3.5 font-heading text-sm font-semibold text-main-foreground transition-opacity duration-200 hover:opacity-85"
              >
                WS
              </Link>
            </div>
          </div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="site-menu-panel"
            aria-label={menuOpen ? copy.nav.menuClose : copy.nav.menuOpen}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium text-main-foreground transition-[background-color,transform] duration-200 hover:bg-main-foreground/10 active:scale-[0.97]"
          >
            <span>{menuOpen ? copy.nav.closeLabel : copy.nav.menuLabel}</span>
            <span className="relative grid size-4 place-items-center" aria-hidden="true">
              <Grip
                strokeWidth={2}
                className={`size-4 transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  menuOpen ? "rotate-90 scale-75 opacity-0" : "rotate-0 scale-100 opacity-100"
                }`}
              />
              <X
                strokeWidth={2}
                className={`absolute size-4 transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  menuOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-75 opacity-0"
                }`}
              />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
