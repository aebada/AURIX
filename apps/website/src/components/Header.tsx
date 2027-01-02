"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { navLinks, navSections, type NavLinkKey } from "./nav-links";
import { ThemeToggle } from "./ThemeToggle";
import { CurrencySelector } from "./CurrencySelector";
import { LanguageSelector } from "./LanguageSelector";
import { useAuth } from "@/lib/auth-context";
import { AUTH_LOGIN_HREF, AUTH_REGISTER_HREF } from "@/lib/auth-urls";
import { AuthNavLink } from "@/components/AuthNavLink";
import { BrandLogo } from "@/components/BrandLogo";
import { useLanguage } from "@/lib/i18n/language-context";

const WEB_APP_HREF = "/app/";

/** Short blurbs for featured links in the mobile drawer. */
const FEATURED_HINTS: Partial<Record<NavLinkKey, string>> = {
  home: "Back to the AURIX homepage",
  markets: "Live gold & silver quotes",
  vouchers: "Gift or spend across partners",
  spend: "Cards, expenses, bills, and month-end",
  sparen: "Retirement, children, employee benefit",
  kidsInvest: "Adult saves monthly for a child",
  invest: "Stocks, ETFs, metal · recorded Phase 5",
  send: "Move value in measured steps",
  business: "Monthly employee Sachbezug",
};

const SECTION_LABEL_KEY = {
  product: "Product",
  investment: "Investment",
  company: "Company",
  explore: "Explore",
} as const;

function navLinkClass(active: boolean) {
  return [
    "whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-semibold transition-colors xl:px-2.5",
    active
      ? "bg-navy text-white dark:bg-[var(--color-heading)] dark:text-[var(--color-paper)]"
      : "text-muted hover:bg-[var(--color-surface)] hover:text-heading",
  ].join(" ");
}

/** Match paths with or without trailing slash (static export uses trailingSlash). */
function isActivePath(pathname: string, href: string) {
  const current = pathname.replace(/\/$/, "") || "/";
  const target = href.replace(/\/$/, "") || "/";
  return current === target;
}

function DrawerSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <p className="px-1 font-display text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold-dark">
        {label}
      </p>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const { token, logout } = useAuth();
  const { t } = useLanguage();
  const pathname = usePathname();

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    if (!open) {
      delete root.dataset.aurixMobileNav;
      window.dispatchEvent(new CustomEvent("aurix:mobile-nav", { detail: { open: false } }));
      return;
    }

    const scrollY = window.scrollY;
    root.dataset.aurixMobileNav = "open";
    const prev = {
      htmlOverflow: root.style.overflow,
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      touchAction: body.style.touchAction,
    };
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.touchAction = "none";
    window.dispatchEvent(new CustomEvent("aurix:mobile-nav", { detail: { open: true } }));

    return () => {
      delete root.dataset.aurixMobileNav;
      root.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.overflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.width = prev.width;
      body.style.touchAction = prev.touchAction;
      window.scrollTo(0, scrollY);
      window.dispatchEvent(new CustomEvent("aurix:mobile-nav", { detail: { open: false } }));
    };
  }, [open]);

  const mobileNav =
    open && portalReady
      ? createPortal(
          <nav
            id="aurix-mobile-nav"
            className="fixed inset-x-0 z-[200] flex flex-col xl:hidden"
            style={{
              top: "4rem",
              bottom: 0,
              height: "calc(100dvh - 4rem)",
              maxHeight: "calc(100dvh - 4rem)",
              isolation: "isolate",
              pointerEvents: "auto",
              transform: "translateZ(0)",
            }}
            aria-label="Mobile"
          >
            {/* Opaque sheet — blocks page chrome bleed-through */}
            <div
              className="absolute inset-0 bg-[var(--color-paper)]"
              style={{
                backgroundImage:
                  "radial-gradient(ellipse 90% 40% at 100% 0%, color-mix(in srgb, var(--color-gold, #c9a227) 14%, transparent), transparent 55%), linear-gradient(180deg, color-mix(in srgb, var(--color-navy, #12162c) 4%, transparent) 0%, transparent 28%)",
              }}
              aria-hidden
            />

            <div
              className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 pt-5 sm:px-7"
              style={{
                WebkitOverflowScrolling: "touch",
                paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
              }}
            >
              <div className="mb-5 flex items-end justify-between gap-3">
                <div>
                  <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold-dark">
                    AURIX
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-heading">
                    Menu
                  </p>
                </div>
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className="mb-0.5 inline-flex min-h-10 touch-manipulation items-center gap-1.5 rounded-full border border-navy/15 bg-white px-3.5 text-sm font-bold text-navy shadow-sm transition hover:border-gold/50 hover:bg-gold/10"
                >
                  <span aria-hidden>←</span>
                  {t.nav.home}
                </Link>
              </div>

              <div className="flex flex-col gap-7 pb-4">
                {navSections.map((section) => {
                  const labelKey = SECTION_LABEL_KEY[section.id];
                  const compact = section.id === "explore";
                  return (
                    <DrawerSection
                      key={section.id}
                      label={t.footer.sections[labelKey]}
                    >
                      {section.links.map((link) => {
                        const active = isActivePath(pathname, link.href);
                        const hint = FEATURED_HINTS[link.key];
                        const featured =
                          link.key === "vouchers" ||
                          link.key === "sparen" ||
                          link.key === "kidsInvest" ||
                          link.key === "invest" ||
                          link.key === "home" ||
                          link.key === "markets";
                        if (compact) {
                          return (
                            <li key={link.href}>
                              <Link
                                href={link.href}
                                onClick={() => setOpen(false)}
                                className={`block min-h-10 touch-manipulation rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                                  active
                                    ? "bg-navy/90 text-white"
                                    : "text-muted hover:bg-[var(--color-surface)] hover:text-heading"
                                }`}
                                aria-current={active ? "page" : undefined}
                              >
                                {t.nav[link.key]}
                              </Link>
                            </li>
                          );
                        }
                        return (
                          <li key={link.href}>
                            <Link
                              href={link.href}
                              onClick={() => setOpen(false)}
                              className={`group flex min-h-12 touch-manipulation items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition ${
                                active
                                  ? "bg-navy text-white shadow-md shadow-navy/20"
                                  : featured
                                    ? "border border-gold/35 bg-gold/[0.07] text-heading hover:border-gold/55"
                                    : "text-heading hover:bg-[var(--color-surface)]"
                              }`}
                              aria-current={active ? "page" : undefined}
                            >
                              <span className="min-w-0">
                                <span
                                  className={`block font-display text-[15px] font-bold tracking-tight ${
                                    active ? "text-white" : "text-heading"
                                  }`}
                                >
                                  {t.nav[link.key]}
                                </span>
                                {hint ? (
                                  <span
                                    className={`mt-0.5 block text-xs leading-snug ${
                                      active ? "text-white/65" : "text-muted"
                                    }`}
                                  >
                                    {hint}
                                  </span>
                                ) : null}
                              </span>
                              <span
                                className={`shrink-0 text-sm transition group-hover:translate-x-0.5 ${
                                  active ? "text-gold-light" : "text-gold-dark/70"
                                }`}
                                aria-hidden
                              >
                                →
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </DrawerSection>
                  );
                })}

                <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)]/60 p-4">
                  <LanguageSelector variant="panel" />
                </div>
              </div>
            </div>

            {/* Sticky account CTA — always reachable */}
            <div
              className="relative shrink-0 border-t border-[var(--color-line)] bg-[var(--color-paper)] px-5 pt-3 sm:px-7"
              style={{
                paddingBottom: "calc(0.85rem + env(safe-area-inset-bottom, 0px))",
                boxShadow: "0 -12px 32px -20px rgba(18,22,44,0.28)",
              }}
            >
              {token ? (
                <div className="flex gap-2">
                  <Link
                    href={WEB_APP_HREF}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 flex-1 touch-manipulation items-center justify-center rounded-full bg-gradient-gold px-4 text-sm font-bold text-navy shadow-sm"
                  >
                    {t.header.dashboard}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setOpen(false);
                    }}
                    className="min-h-11 touch-manipulation rounded-full border border-[var(--color-line)] px-4 text-sm font-semibold text-heading"
                  >
                    {t.header.signout}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <AuthNavLink
                    href={AUTH_LOGIN_HREF}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 flex-1 touch-manipulation items-center justify-center rounded-full border border-navy/20 px-4 text-sm font-bold text-heading"
                  >
                    {t.header.login}
                  </AuthNavLink>
                  <AuthNavLink
                    href={AUTH_REGISTER_HREF}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 flex-1 touch-manipulation items-center justify-center rounded-full bg-gradient-gold px-4 text-sm font-bold text-navy shadow-sm"
                  >
                    {t.header.signup}
                  </AuthNavLink>
                </div>
              )}
            </div>
          </nav>,
          // Portal onto <html>, not <body>: iOS Safari drops taps on
          // position:fixed children of a position:fixed body.
          document.documentElement,
        )
      : null;

  return (
    <>
      <header
        className={`sticky top-0 border-b bg-[var(--color-paper)]/95 backdrop-blur-lg transition-shadow duration-300 ${
          open ? "z-[210]" : "z-[90]"
        } ${
          scrolled
            ? "border-[var(--color-line)] shadow-[0_8px_24px_-16px_rgba(18,22,44,0.35)]"
            : "border-transparent"
        }`}
      >
        <div className="mx-auto grid h-16 w-full max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="relative z-20 flex shrink-0 items-center py-1 transition-opacity hover:opacity-80"
            onClick={() => setOpen(false)}
          >
            <BrandLogo priority />
          </Link>

          {/* Full primary nav only when there is room — avoids logo/USD overlap */}
          <nav
            className="hidden min-w-0 items-center justify-center overflow-hidden xl:flex"
            aria-label="Primary"
          >
            <div className="flex max-w-full flex-nowrap items-center justify-center gap-0.5">
              {navLinks.map((link) => {
                const active = isActivePath(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={navLinkClass(active)}
                    aria-current={active ? "page" : undefined}
                  >
                    {t.nav[link.key]}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Compact actions below xl: currency + theme + menu */}
          <div className="relative z-20 flex items-center justify-end gap-1.5 sm:gap-2 xl:hidden">
            <CurrencySelector className="w-[4.25rem] shrink-0" />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className={`relative z-[91] flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border-2 transition-colors ${
                open
                  ? "border-navy bg-navy text-white dark:border-gold-light dark:bg-navy-soft dark:text-gold-light"
                  : "border-navy bg-white text-navy shadow-sm hover:bg-[var(--color-paper)] dark:border-gold-light dark:bg-navy dark:text-gold-light dark:hover:bg-navy-soft"
              }`}
              aria-label="Toggle menu"
              aria-expanded={open}
              aria-controls="aurix-mobile-nav"
            >
              <span className="sr-only">Toggle menu</span>
              {open ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path
                    d="M5 7h14M5 12h14M5 17h14"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>

          {/* Wide desktop: tools + auth */}
          <div className="relative z-20 hidden items-center justify-end gap-2 xl:flex">
            <div className="flex shrink-0 items-center gap-1.5">
              <CurrencySelector className="w-[4.5rem] shrink-0" />
              <LanguageSelector className="max-w-[6.75rem] shrink-0" />
              <ThemeToggle />
            </div>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--color-line)]" aria-hidden />
            {token ? (
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={WEB_APP_HREF}
                  className="whitespace-nowrap text-sm font-semibold text-muted transition-colors hover:text-heading"
                >
                  {t.header.dashboard}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="whitespace-nowrap rounded-full bg-navy px-4 py-2 text-sm font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 hover:shadow-lg active:translate-y-0"
                >
                  {t.header.signout}
                </button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <AuthNavLink
                  href={AUTH_LOGIN_HREF}
                  className="whitespace-nowrap text-sm font-semibold text-muted transition-colors hover:text-heading"
                >
                  {t.header.login}
                </AuthNavLink>
                <AuthNavLink
                  href={AUTH_REGISTER_HREF}
                  className="whitespace-nowrap rounded-full bg-gradient-gold px-4 py-2 text-sm font-bold text-navy shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-gold/25 active:translate-y-0"
                >
                  {t.header.signup}
                </AuthNavLink>
              </div>
            )}
          </div>
        </div>
      </header>
      {mobileNav}
    </>
  );
}
