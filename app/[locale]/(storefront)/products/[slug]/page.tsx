import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProductBySlug, getProducts, getProductSlugs } from "@/server/catalog";
import { getT } from "@/lib/i18n/server";
import { isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/localized";
import { pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { CURRENCY } from "@/lib/money";
import { ProductDetail } from "@/components/products/product-detail";
import { ProductCard, ProductCardSkeleton } from "@/components/products/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { productCardLabels } from "@/server/labels";
import { catalogQuerySchema } from "@/schemas/product";

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  // At least one value is required for prerendering; unknown slugs render on demand.
  return slugs.length ? slugs.slice(0, 50).map((s) => ({ slug: s.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/[locale]/products/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const product = await getProductBySlug(slug);
  if (!product) return { title: getT(locale)("meta.notFoundTitle"), robots: { index: false } };
  const title = pick(locale, product.title, product.titleAr);
  const description = pick(locale, product.description, product.descriptionAr).slice(0, 160);
  return pageMetadata({ locale, path: `/products/${product.slug}`, title, description, image: product.image?.url });
}

export default function ProductPage({ params }: PageProps<"/[locale]/products/[slug]">) {
  // The slug is URL data: keep it inside Suspense so navigation can show the skeleton instantly.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: PageProps<"/[locale]/products/[slug]">["params"] }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const t = getT(locale);

  const anyAvailable = product.variants.some((v) => v.available);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: pick(locale, product.title, product.titleAr),
    description: pick(locale, product.description, product.descriptionAr),
    sku: product.id,
    category: pick(locale, product.category.nameEn, product.category.nameAr),
    brand: { "@type": "Brand", name: "Palmar" },
    image: product.images.map((i) => absoluteUrl(i.url)),
    offers: {
      "@type": "Offer",
      url: absoluteUrl(localePath(locale, `/products/${product.slug}`)),
      priceCurrency: CURRENCY,
      price: product.price.toFixed(2),
      availability: anyAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-10 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ProductDetail product={product} />
      <section className="mt-24">
        <h2 className="font-display text-3xl font-medium tracking-tight">{t("product.related")}</h2>
        <Suspense fallback={<RelatedSkeleton />}>
          <Related locale={locale} category={product.category.slug} excludeId={product.id} />
        </Suspense>
      </section>
    </div>
  );
}

async function Related({ locale, category, excludeId }: { locale: Locale; category: string; excludeId: string }) {
  const t = getT(locale);
  const { items } = await getProducts(catalogQuerySchema.parse({ category, pageSize: 5 }));
  const related = items.filter((p) => p.id !== excludeId).slice(0, 4);
  if (related.length === 0) return null;
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {related.map((p) => (
        <ProductCard key={p.id} product={p} locale={locale} labels={productCardLabels(t)} />
      ))}
    </div>
  );
}

function RelatedSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-10 lg:px-8" aria-busy="true">
      <div className="grid gap-10 md:grid-cols-2 lg:gap-16">
        <Skeleton className="aspect-[4/5] w-full rounded-lg" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="mt-6 h-10 w-48" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="mt-4 h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
