"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_META } from "@/content/site";
import { useI18n } from "@/lib/i18n";
import type { Locale } from "@/lib/locale";

export function SiteHeader({ pathname }: { pathname: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { locale, setLocale, site: copy } = useI18n();

  const navItems = [
    { label: copy.nav.home, href: "/" },
    { label: copy.nav.works, href: "/works" },
  ];

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const langButton = (target: Locale, label: string) => {
    const active = locale === target;
    return (
      <button
        type="button"
        onClick={() => setLocale(target)}
        aria-pressed={active}
        className={`inline-flex min-h-10 cursor-pointer items-center px-3 text-xs font-bold ${
          active
            ? "bg-foreground text-secondary-background"
            : "bg-secondary-background hover:bg-main"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-base focus:border-2 focus:border-border focus:bg-main focus:px-4 focus:py-2 focus:text-sm focus:font-bold"
      >
        {copy.nav.skipToContent}
      </a>

      <div className="mx-auto w-full max-w-[1200px] overflow-hidden rounded-base border-3 border-border bg-secondary-background shadow-shadow">
        <div className="flex min-h-[60px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <Link
            href="/"
            aria-label={SITE_META.name}
            onClick={() => setMobileOpen(false)}
            className="group inline-flex shrink-0 items-center"
          >
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-base border-2 border-border bg-main font-heading text-base font-extrabold shadow-sm transition-transform group-hover:-rotate-6"
            >
              WS
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
              {navItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-base border-2 px-3 text-sm font-bold ${
                      active
                        ? "border-border bg-main shadow-sm"
                        : "border-transparent hover:border-border hover:bg-main"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex overflow-hidden rounded-base border-2 border-border [&>button+button]:border-l-2 [&>button+button]:border-border"
            >
              {langButton("en", "EN")}
              {langButton("id", "ID")}
            </div>

            <Button
              variant="neutral"
              size="icon"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? copy.nav.menuClose : copy.nav.menuOpen}
              className="sm:hidden"
            >
              {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </Button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="border-t-3 border-border bg-background px-3 py-3 sm:hidden"
          >
            <ul className="flex flex-col gap-2">
              {navItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`flex min-h-11 items-center rounded-base border-2 border-border px-4 font-bold shadow-sm ${
                        active ? "bg-main" : "bg-secondary-background"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
