import Image from "next/image";
import { Suspense } from "react";
import { SOFT_EDIT } from "@/lib/brand";
import { getCategories, getFilterOptions, getProducts } from "@/server/catalog";
import { getT } from "@/lib/i18n/server";
import { localePath, type Locale } from "@/lib/i18n/config";
import { catalogQuerySchema } from "@/schemas/product";
import { productCardLabels } from "@/server/labels";
import { ProductCard, ProductCardSkeleton } from "@/components/products/product-card";
import { PaginationLinks } from "@/components/ui/pagination-links";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchIcon } from "@/components/ui/icons";
import { CatalogFilters, CatalogSort } from "./catalog-filters";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function CatalogView({
  locale,
  category,
  title,
  description,
  searchParams,
}: {
  locale: Locale;
  category?: string;
  title: string;
  description: string;
  searchParams: SearchParams;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-8 sm:px-6 md:pt-14 lg:px-8">
      <header className="flex items-end justify-between gap-10 pb-10 md:pb-14">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="reveal font-display text-5xl font-medium tracking-[-0.035em] sm:text-6xl">{title}</h1>
          <p className="reveal text-muted" style={{ "--delay": "80ms" } as React.CSSProperties}>
            {description}
          </p>
        </div>
        <HeaderFan photos={headerPhotos(category)} />
      </header>
      <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <Suspense fallback={<div className="skeleton hidden h-80 rounded-lg lg:block" />}>
            <Filters category={category} />
          </Suspense>
        </aside>
        <section aria-live="polite">
          <Suspense fallback={<GridSkeleton />}>
            <Results locale={locale} category={category} searchParams={searchParams} />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

async function Filters({ category }: { category?: string }) {
  const [categories, options] = await Promise.all([getCategories(), getFilterOptions(category)]);
  return <CatalogFilters categories={categories} colors={options.colors} sizes={options.sizes} activeCategory={category} />;
}

async function Results({ locale, category, searchParams }: { locale: Locale; category?: string; searchParams: SearchParams }) {
  const raw = await searchParams;
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = catalogQuerySchema.safeParse({ ...flat, category });
  const query = parsed.success ? parsed.data : catalogQuerySchema.parse({ category });
  const result = await getProducts(query);
  const t = getT(locale);
  const filtered = Boolean(query.color || query.size || query.q);

  const hrefFor = (page: number) => {
    const qs = new URLSearchParams(Object.entries(flat).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "page"));
    if (page > 1) qs.set("page", String(page));
    const s = qs.toString();
    return `${localePath(locale, category ? `/shop/${category}` : "/shop")}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
        <p className="text-sm text-muted">{t("common.results", { count: result.total })}</p>
        <CatalogSort />
      </div>
      {(query.color || query.size) && result.total > 0 && <p className="-mt-4 text-xs text-subtle">{t("shop.inStockNote")}</p>}
      {result.items.length === 0 ? (
        <EmptyState
          icon={<SearchIcon />}
          title={filtered ? t("shop.emptyTitle") : t("shop.noProductsYet")}
          body={filtered ? t("shop.emptyBody") : undefined}
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 xl:grid-cols-3">
          {result.items.map((p, i) => (
            <ProductCard key={p.id} product={p} locale={locale} labels={productCardLabels(t)} priority={i < 2} />
          ))}
        </div>
      )}
      <PaginationLinks
        page={result.page}
        totalPages={result.totalPages}
        hrefFor={hrefFor}
        labels={{ previous: t("common.previous"), next: t("common.next"), nav: t("common.pageOf", { page: result.page, total: result.totalPages }) }}
      />
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="skeleton h-10 rounded" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/** Whole-page placeholder used while route params resolve (keeps navigation instant). */
export function CatalogViewSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-8 sm:px-6 md:pt-14 lg:px-8" aria-busy="true">
      <div className="flex max-w-2xl flex-col gap-3 pb-10 md:pb-14">
        <div className="skeleton h-12 w-64 rounded-md" />
        <div className="skeleton h-5 w-96 max-w-full rounded-md" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
        <div className="skeleton hidden h-80 rounded-lg lg:block" />
        <GridSkeleton />
      </div>
    </div>
  );
}

/** Brand photos fanned beside the catalog title; they spread apart on hover. */
function headerPhotos(category?: string): string[] {
  if (category === "hoodies") return ["/brand/lookbook/hoodie-maroon.jpg", "/brand/lookbook/hoodie-navy-duo.jpg"];
  if (category === "pajamas") return [SOFT_EDIT[1].photo, SOFT_EDIT[0].photo, SOFT_EDIT[4].photo];
  return [SOFT_EDIT[2].photo, "/brand/lookbook/hoodie-navy-duo.jpg", SOFT_EDIT[0].photo];
}

function HeaderFan({ photos }: { photos: string[] }) {
  const mid = (photos.length - 1) / 2;
  return (
    <div aria-hidden className="group/fan relative hidden h-36 w-56 shrink-0 md:block">
      {photos.map((src, i) => {
        const offset = i - mid;
        return (
          <div
            key={src}
            className="reveal absolute bottom-0 left-1/2 h-36 w-28"
            style={{ "--delay": `${160 + i * 70}ms`, zIndex: i === Math.round(mid) ? 3 : 1 } as React.CSSProperties}
          >
            <div
              className="relative size-full overflow-hidden rounded-md shadow-lift ring-1 ring-black/5 transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] [transform:translateX(calc(-50%_+_var(--x)))_rotate(var(--r))] group-hover/fan:[transform:translateX(calc(-50%_+_var(--x)_*_1.7))_rotate(calc(var(--r)_*_1.6))]"
              style={{ "--x": `${offset * 56}px`, "--r": `${offset * 7}deg` } as React.CSSProperties}
            >
              <Image src={src} alt="" fill sizes="112px" className="object-cover" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
