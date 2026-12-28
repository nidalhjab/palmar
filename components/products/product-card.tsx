import Link from "next/link";
import { ProductImage } from "./product-image";
import { PriceTag, SaleBadge } from "./price-tag";
import { localePath, type Locale } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/localized";
import type { ProductCardDTO } from "@/types/dto";

export function ProductCard({
  product,
  locale,
  labels,
  priority,
}: {
  product: ProductCardDTO;
  locale: Locale;
  labels: {
    limited: string;
    soldOut: string;
    colors: (count: number) => string;
    salePrice: string;
    regularPrice: string;
    percentOff: (percent: number) => string;
  };
  priority?: boolean;
}) {
  const title = pick(locale, product.title, product.titleAr);
  return (
    <article className="group relative flex flex-col gap-3">
      <Link href={localePath(locale, `/products/${product.slug}`)} className="relative block aspect-[4/5] overflow-hidden rounded-md bg-surface-2 transition-shadow duration-300 group-hover:shadow-lift">
        <ProductImage
          src={product.image?.url}
          alt={product.image?.alt || title}
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw"
          priority={priority}
          className="transition-transform duration-[900ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.04]"
        />
        {product.hoverImage && (
          // Second photo crossfades in on hover; decorative, the first image carries the alt text.
          <ProductImage
            src={product.hoverImage.url}
            alt=""
            sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw"
            className="opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
          />
        )}
        {(product.soldOut || product.limited) && (
          <span className="absolute start-3 top-3 z-10 rounded-full bg-surface/90 px-2.5 py-1 text-xs font-medium text-fg backdrop-blur">
            {product.soldOut ? labels.soldOut : labels.limited}
          </span>
        )}
        {product.sale && !product.soldOut && (
          <SaleBadge percentOff={product.sale.percentOff} label={labels.percentOff(product.sale.percentOff)} className="absolute end-3 top-3 z-10 shadow-soft" />
        )}
        <span className="sr-only">{title}</span>
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="truncate text-sm font-medium text-fg">
            <Link href={localePath(locale, `/products/${product.slug}`)} className="after:absolute after:inset-0">
              {title}
            </Link>
          </h3>
          {product.colors.length > 0 && (
            <div className="flex items-center gap-1.5" aria-label={labels.colors(product.colors.length)}>
              {product.colors.slice(0, 5).map((c) => (
                <span
                  key={c.id}
                  title={pick(locale, c.nameEn, c.nameAr)}
                  className="size-3 rounded-full border border-black/10 dark:border-white/20"
                  style={{ backgroundColor: c.hexCode }}
                />
              ))}
              {product.colors.length > 5 && <span className="text-xs text-muted">+{product.colors.length - 5}</span>}
            </div>
          )}
        </div>
        <p className="flex shrink-0 justify-end">
          <PriceTag price={product.price} compareAtPrice={product.compareAtPrice} locale={locale} labels={labels} className="justify-end" />
        </p>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="skeleton aspect-[4/5] rounded-md" />
      <div className="skeleton h-4 w-2/3 rounded" />
      <div className="skeleton h-3 w-1/4 rounded" />
    </div>
  );
}
