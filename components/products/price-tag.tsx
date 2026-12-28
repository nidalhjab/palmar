import { formatPrice } from "@/lib/money";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/cn";

/**
 * Price with optional sale treatment: the sale price in the accent color, the regular price struck through.
 * Screen readers get explicit "Sale price / Regular price" labels because <s> is not announced.
 */
export function PriceTag({
  price,
  compareAtPrice,
  locale,
  labels,
  size = "sm",
  className,
}: {
  price: number;
  compareAtPrice: number | null | undefined;
  locale: Locale;
  labels: { salePrice: string; regularPrice: string };
  size?: "sm" | "lg";
  className?: string;
}) {
  const onSale = compareAtPrice != null && compareAtPrice > price;
  if (!onSale) return <span className={cn("text-fg tabular-nums", size === "lg" ? "text-xl" : "text-sm", className)}>{formatPrice(price, locale)}</span>;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums", className)}>
      <span className={cn("font-medium text-accent", size === "lg" ? "text-xl" : "text-sm")}>
        <span className="sr-only">{labels.salePrice}: </span>
        {formatPrice(price, locale)}
      </span>
      <s className={cn("text-muted decoration-1", size === "lg" ? "text-base" : "text-xs")}>
        <span className="sr-only">{labels.regularPrice}: </span>
        {formatPrice(compareAtPrice, locale)}
      </s>
    </span>
  );
}

/** "−20%" pill for sale items. */
export function SaleBadge({ percentOff, label, className }: { percentOff: number; label: string; className?: string }) {
  return (
    <span className={cn("rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-white tabular-nums dark:text-bg", className)} aria-label={label}>
      <span aria-hidden dir="ltr">
        −{percentOff}%
      </span>
    </span>
  );
}
