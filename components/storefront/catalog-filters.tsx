"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "@/providers/i18n-provider";
import { pick } from "@/lib/i18n/localized";
import { localePath } from "@/lib/i18n/config";
import { cn } from "@/lib/cn";
import { CheckIcon, FilterIcon, SearchIcon } from "@/components/ui/icons";
import { Select } from "@/components/ui/input";
import type { CategoryDTO, ColorDTO, SizeDTO } from "@/types/dto";

type Props = {
  categories: CategoryDTO[];
  colors: ColorDTO[];
  sizes: SizeDTO[];
  activeCategory?: string;
};

/** Filters live in the URL (?color=&size=&q=&sort=&page=) so every state is shareable and server-rendered. */
export function CatalogFilters({ categories, colors, sizes, activeCategory }: Props) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);

  const color = params.get("color") ?? "";
  const size = params.get("size") ?? "";
  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };

  // Debounced search.
  useEffect(() => {
    const current = params.get("q") ?? "";
    if (query.trim() === current) return;
    const id = setTimeout(() => update({ q: query.trim() || null }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const hasFilters = Boolean(color || size || params.get("q"));
  const chip = (active: boolean) =>
    cn(
      "inline-flex h-9 min-w-11 items-center justify-center rounded-md border px-3 text-sm transition-colors",
      active ? "border-fg bg-fg text-bg" : "border-border text-fg hover:border-fg",
    );

  const panel = (
    <div className="flex flex-col gap-8">
      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("shop.searchPlaceholder")}
          aria-label={t("shop.searchPlaceholder")}
          className="h-11 w-full rounded-md border border-border bg-surface ps-10 pe-3 text-sm placeholder:text-subtle focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-display text-sm font-medium">{t("shop.category")}</legend>
        <div className="flex flex-col gap-1">
          {[{ slug: "", label: t("shop.allCategories") }, ...categories.map((c) => ({ slug: c.slug, label: pick(locale, c.nameEn, c.nameAr) }))].map((c) => {
            const active = (activeCategory ?? "") === c.slug;
            const qs = params.toString();
            return (
              <a
                key={c.slug || "all"}
                href={`${localePath(locale, c.slug ? `/shop/${c.slug}` : "/shop")}${qs ? `?${qs.replace(/(^|&)page=\d+/, "")}` : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  const next = new URLSearchParams(params.toString());
                  next.delete("page");
                  const q = next.toString();
                  startTransition(() => router.push(`${localePath(locale, c.slug ? `/shop/${c.slug}` : "/shop")}${q ? `?${q}` : ""}`));
                }}
                aria-current={active ? "page" : undefined}
                className={cn("flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors", active ? "font-medium text-fg" : "text-muted hover:text-fg")}
              >
                {c.label}
                {active && <CheckIcon size={16} />}
              </a>
            );
          })}
        </div>
      </fieldset>

      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-3 font-display text-sm font-medium">{t("shop.size")}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button key={s.id} type="button" aria-pressed={size === s.id} onClick={() => update({ size: size === s.id ? null : s.id })} className={chip(size === s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {colors.length > 0 && (
        <fieldset>
          <legend className="mb-3 font-display text-sm font-medium">{t("shop.color")}</legend>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((c) => {
              const active = color === c.id;
              const name = pick(locale, c.nameEn, c.nameAr);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={name}
                  title={name}
                  onClick={() => update({ color: active ? null : c.id })}
                  className={cn("rounded-full p-0.5 ring-1 transition-shadow", active ? "ring-fg ring-offset-2 ring-offset-bg" : "ring-transparent hover:ring-border-strong")}
                >
                  <span className="block size-7 rounded-full border border-black/10 dark:border-white/20" style={{ backgroundColor: c.hexCode }} />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {hasFilters && (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            update({ color: null, size: null, q: null });
          }}
          className="self-start text-sm text-muted underline underline-offset-4 hover:text-fg"
        >
          {t("common.clearAll")}
        </button>
      )}
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen((o) => !o)}
        aria-expanded={mobileOpen}
        aria-controls="catalog-filters"
        className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm lg:hidden"
      >
        <FilterIcon size={18} />
        {t("shop.filters")}
        {hasFilters && <span className="size-1.5 rounded-full bg-fg" />}
      </button>
      <div id="catalog-filters" className={cn("lg:block", mobileOpen ? "mt-4 block animate-fade-in rounded-lg border border-border bg-surface p-5 lg:mt-0 lg:border-0 lg:bg-transparent lg:p-0" : "hidden")}>
        {panel}
      </div>
      {pending && <div className="fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-brand" role="progressbar" aria-label={t("common.loading")} />}
    </>
  );
}

export function CatalogSort() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = params.get("sort") ?? "newest";
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="hidden sm:inline">{t("shop.sort")}</span>
      <Select
        value={sort}
        aria-label={t("shop.sort")}
        className="w-44 sm:w-52"
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          if (e.target.value === "newest") next.delete("sort");
          else next.set("sort", e.target.value);
          next.delete("page");
          const qs = next.toString();
          router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
        }}
      >
        <option value="newest">{t("shop.sortNewest")}</option>
        <option value="price_asc">{t("shop.sortPriceAsc")}</option>
        <option value="price_desc">{t("shop.sortPriceDesc")}</option>
      </Select>
    </label>
  );
}
