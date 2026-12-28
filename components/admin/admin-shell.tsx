"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/providers/i18n-provider";
import { useLogout } from "@/hooks/admin/use-admin-auth";
import { BoxIcon, CloseIcon, GridIcon, LogOutIcon, MenuIcon, PercentIcon, ReceiptIcon, SettingsIcon, StoreIcon, TagIcon } from "@/components/ui/icons";
import { PreferenceBar } from "./preference-bar";
import { stripLocale } from "@/lib/i18n/config";
import { cn } from "@/lib/cn";

export function AdminShell({ username, children }: { username: string; children: ReactNode }) {
  const { t } = useI18n();
  const pathname = stripLocale(usePathname());
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  // Close the mobile drawer whenever the route changes (state adjusted during render).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const nav = [
    { href: "/adminPalmar", label: t("admin.nav.dashboard"), icon: <GridIcon size={18} />, active: pathname === "/adminPalmar" },
    { href: "/adminPalmar/products", label: t("admin.nav.products"), icon: <TagIcon size={18} />, active: pathname.startsWith("/adminPalmar/products") },
    { href: "/adminPalmar/sales", label: t("admin.nav.sales"), icon: <PercentIcon size={18} />, active: pathname.startsWith("/adminPalmar/sales") },
    { href: "/adminPalmar/orders", label: t("admin.nav.orders"), icon: <ReceiptIcon size={18} />, active: pathname.startsWith("/adminPalmar/orders") },
    { href: "/adminPalmar/inventory", label: t("admin.nav.inventory"), icon: <BoxIcon size={18} />, active: pathname.startsWith("/adminPalmar/inventory") },
    { href: "/adminPalmar/settings", label: t("admin.nav.settings"), icon: <SettingsIcon size={18} />, active: pathname.startsWith("/adminPalmar/settings") },
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href="/adminPalmar" className="flex items-baseline gap-2">
          <span className="font-display text-lg font-medium tracking-[0.3em] uppercase" dir="ltr">
            Palmar
          </span>
          <span className="text-[10px] font-medium tracking-widest text-muted uppercase">Admin</span>
        </Link>
        <button onClick={() => setOpen(false)} className="inline-flex size-9 items-center justify-center rounded-md hover:bg-surface-2 lg:hidden" aria-label={t("common.closeMenu")}>
          <CloseIcon size={18} />
        </button>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label={t("common.menu")}>
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors",
              item.active ? "bg-brand text-brand-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            {item.icon}
            {item.label}
          </Link>
        ))}
        <a href="/" target="_blank" rel="noopener" className="mt-4 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg">
          <StoreIcon size={18} />
          {t("admin.nav.viewStore")}
        </a>
      </nav>
      <div className="flex flex-col gap-3 border-t border-border p-4">
        <p className="truncate px-1 text-xs text-muted">{t("admin.nav.signedInAs", { name: username })}</p>
        <button
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <LogOutIcon size={18} />
          {t("admin.nav.logout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-e border-border bg-surface lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 animate-fade-in bg-[var(--overlay)]" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 animate-slide-in-start bg-surface shadow-lift">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md sm:px-6">
          <button onClick={() => setOpen(true)} className="-ms-2 inline-flex size-10 items-center justify-center rounded-md hover:bg-surface-2 lg:hidden" aria-label={t("common.openMenu")}>
            <MenuIcon />
          </button>
          <span className="font-display text-sm tracking-[0.3em] uppercase lg:hidden" dir="ltr">
            Palmar
          </span>
          <div className="ms-auto">
            <PreferenceBar />
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminPageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-light tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
