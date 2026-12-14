import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogView, CatalogViewSkeleton } from "@/components/storefront/catalog-view";
import { getCategories } from "@/server/catalog";
import { isLocale } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/localized";
import { pageMetadata } from "@/lib/seo";

export async function generateStaticParams() {
  return [{ category: "hoodies" }, { category: "pajamas" }];
}

async function findCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/shop/[category]">): Promise<Metadata> {
  const { locale, category } = await params;
  if (!isLocale(locale)) return {};
  const c = await findCategory(category);
  if (!c) return {};
  return pageMetadata({ locale, path: `/shop/${c.slug}`, title: pick(locale, c.nameEn, c.nameAr), description: pick(locale, c.descriptionEn, c.descriptionAr) });
}

export default function CategoryPage({ params, searchParams }: PageProps<"/[locale]/shop/[category]">) {
  // The category segment is URL data: resolve it inside Suspense so navigation stays instant.
  return (
    <Suspense fallback={<CatalogViewSkeleton />}>
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/[locale]/shop/[category]">) {
  const { locale, category } = await params;
  if (!isLocale(locale)) notFound();
  const c = await findCategory(category);
  if (!c) notFound();
  return (
    <CatalogView
      locale={locale}
      category={c.slug}
      title={pick(locale, c.nameEn, c.nameAr)}
      description={pick(locale, c.descriptionEn, c.descriptionAr)}
      searchParams={searchParams}
    />
  );
}
