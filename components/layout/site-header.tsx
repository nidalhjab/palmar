"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "./logo";
import { LanguageMenu, PreferenceToggles, ThemeMenu } from "./preferences";
import { BagIcon, CloseIcon, MenuIcon } from "@/components/ui/icons";
import { useI18n } from "@/providers/i18n-provider";
import { useCart } from "@/hooks/use-cart";
import { localePath, stripLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/cn";

export function SiteHeader() {
  const { t, locale } = useI18n();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);


  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300",
        scrolled ? "border-border bg-bg/85 backdrop-blur-md" : "border-transparent bg-bg",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        {t("common.skipToContent")}
      </a>
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-6 md:h-18 lg:px-8">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="-ms-2 inline-flex size-10 items-center justify-center rounded-md hover:bg-surface-2 md:hidden"
            aria-label={t("common.openMenu")}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            <MenuIcon />
          </button>
          <nav aria-label={t("common.menu")} className="hidden items-center gap-1 md:flex">
            <Suspense fallback={<DesktopLinks pathname={null} />}>
              <ActiveLinks variant="desktop" />
            </Suspense>
          </nav>
        </div>

        <Logo href={localePath(locale, "/")} />

        <div className="flex items-center justify-end gap-0.5">
          <div className="hidden items-center gap-0.5 sm:flex">
            <LanguageMenu />
            <ThemeMenu />
          </div>
          <Link
            href={localePath(locale, "/cart")}
            className="relative inline-flex size-10 items-center justify-center rounded-md hover:bg-surface-2"
            aria-label={t("nav.cartWithCount", { count })}
          >
            <BagIcon />
            {count > 0 && (
              <span
                key={count}
                className="absolute -end-0.5 top-0.5 flex h-4.5 min-w-4.5 animate-bump items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white"
              >
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" id="mobile-nav" role="dialog" aria-modal="true" aria-label={t("common.menu")}>
          <div className="absolute inset-0 animate-fade-in bg-[var(--overlay)]" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 flex w-[min(22rem,88vw)] animate-slide-in-start flex-col bg-bg shadow-lift">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <Logo href={localePath(locale, "/")} className="text-lg" />
              <button onClick={() => setOpen(false)} className="-me-2 inline-flex size-10 items-center justify-center rounded-md hover:bg-surface-2" aria-label={t("common.closeMenu")}>
                <CloseIcon />
              </button>
            </div>
            <nav className="flex flex-col px-3 py-4">
              <Suspense fallback={<MobileLinks pathname={null} onNavigate={() => setOpen(false)} />}>
                <ActiveLinks variant="mobile" onNavigate={() => setOpen(false)} />
              </Suspense>
            </nav>
            <div className="mt-auto border-t border-border p-5">
              <PreferenceToggles />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function useNavLinks(pathname: string | null) {
  const { t } = useI18n();
  return [
    { href: "/", label: t("nav.home"), active: pathname === "/" },
    { href: "/shop", label: t("nav.shop"), active: pathname === "/shop" },
    { href: "/shop/hoodies", label: t("nav.hoodies"), active: !!pathname?.startsWith("/shop/hoodies") },
    { href: "/shop/pajamas", label: t("nav.pajamas"), active: !!pathname?.startsWith("/shop/pajamas") },
  ];
}

/** Reads the current path (request-time data on dynamic routes), so it renders inside Suspense. */
function ActiveLinks({ variant, onNavigate }: { variant: "desktop" | "mobile"; onNavigate?: () => void }) {
  const pathname = stripLocale(usePathname());
  return variant === "desktop" ? <DesktopLinks pathname={pathname} /> : <MobileLinks pathname={pathname} onNavigate={onNavigate} />;
}

function DesktopLinks({ pathname }: { pathname: string | null }) {
  const { locale } = useI18n();
  return useNavLinks(pathname).map((l) => (
    <Link
      key={l.href}
      href={localePath(locale, l.href)}
      aria-current={l.active ? "page" : undefined}
      className={cn(
        "relative px-3 py-2 text-sm tracking-wide transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-fg after:transition-transform after:duration-300 hover:text-fg hover:after:scale-x-100",
        l.active ? "text-fg after:scale-x-100" : "text-muted",
      )}
    >
      {l.label}
    </Link>
  ));
}

function MobileLinks({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  const { locale } = useI18n();
  return useNavLinks(pathname).map((l, i) => (
    <Link
      key={l.href}
      href={localePath(locale, l.href)}
      onClick={onNavigate}
      aria-current={l.active ? "page" : undefined}
      style={{ "--delay": `${60 + i * 40}ms` } as React.CSSProperties}
      className={cn("reveal rounded-md px-3 py-3 font-display text-2xl font-light tracking-wide", l.active ? "text-fg" : "text-muted hover:text-fg")}
    >
      {l.label}
    </Link>
  ));
}
