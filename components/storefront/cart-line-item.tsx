"use client";

import Link from "next/link";
import { ProductImage } from "@/components/products/product-image";
import { QuantityStepper } from "@/components/products/quantity-stepper";
import { TrashIcon } from "@/components/ui/icons";
import { useI18n } from "@/providers/i18n-provider";
import { formatPrice } from "@/lib/money";
import { localePath } from "@/lib/i18n/config";
import { pick } from "@/lib/i18n/localized";
import { cn } from "@/lib/cn";
import type { CartLine } from "@/lib/cart-store";
import type { CartValidationLine } from "@/types/dto";

export function CartLineItem({
  line,
  validation,
  onQuantity,
  onRemove,
  compact,
}: {
  line: CartLine;
  validation?: CartValidationLine;
  onQuantity?: (q: number) => void;
  onRemove?: () => void;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const title = pick(locale, line.title, line.titleAr);
  const color = pick(locale, line.colorEn ?? "", line.colorAr);
  const unitPrice = validation?.unitPrice ?? line.unitPrice;
  const compareAtPrice = validation?.unitPrice != null ? (validation.compareAtPrice ?? null) : (line.compareAtPrice ?? null);
  const onSale = compareAtPrice !== null && compareAtPrice > unitPrice;
  const unavailable = validation?.status === "unavailable" || validation?.status === "out_of_stock";

  return (
    <li className={cn("flex gap-4", compact ? "py-4" : "py-6", unavailable && "opacity-70")}>
      <Link href={localePath(locale, `/products/${line.slug}`)} className={cn("relative shrink-0 overflow-hidden rounded-md bg-surface-2", compact ? "h-20 w-16" : "h-32 w-24 sm:h-36 sm:w-28")}>
        <ProductImage src={line.image} alt={title} sizes="112px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={localePath(locale, `/products/${line.slug}`)} className="line-clamp-2 text-sm font-medium hover:underline">
              {title}
            </Link>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              {line.colorHex && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full border border-black/10 dark:border-white/20" style={{ backgroundColor: line.colorHex }} />
                  {color}
                </span>
              )}
              {line.size && (
                <span>
                  {t("product.size")}: {line.size}
                </span>
              )}
              {compact && <span>{t("checkout.qty", { count: line.quantity })}</span>}
            </p>
          </div>
          <p className="flex shrink-0 flex-col items-end text-sm tabular-nums">
            <span className={cn(onSale && "font-medium text-accent")}>
              {onSale && <span className="sr-only">{t("product.salePrice")}: </span>}
              {formatPrice(unitPrice * line.quantity, locale)}
            </span>
            {onSale && (
              <s className="text-xs text-muted">
                <span className="sr-only">{t("product.regularPrice")}: </span>
                {formatPrice(compareAtPrice * line.quantity, locale)}
              </s>
            )}
          </p>
        </div>
        {!compact && (
          <p className="text-xs text-muted tabular-nums">
            {t("cart.unitPrice")}: {formatPrice(unitPrice, locale)}
          </p>
        )}
        {validation && validation.status !== "ok" && (
          <p className={cn("text-xs font-medium", unavailable ? "text-danger" : "text-warning")} role="status">
            {validation.status === "unavailable" && t("cart.unavailable")}
            {validation.status === "out_of_stock" && t("cart.outOfStock")}
            {validation.status === "insufficient" && t("cart.insufficient", { count: validation.available })}
          </p>
        )}
        {validation?.status === "ok" && validation.lowStock ? (
          <p className="text-xs font-medium text-warning">{t("product.onlyLeft", { count: validation.lowStock })}</p>
        ) : null}
        {!compact && (
          <div className="mt-auto flex items-center justify-between pt-2">
            {onQuantity && !unavailable ? (
              <QuantityStepper
                size="sm"
                value={line.quantity}
                max={Math.max(1, validation?.available || line.maxQuantity)}
                onChange={onQuantity}
                labels={{ decrease: t("product.decrease"), increase: t("product.increase"), quantity: t("product.quantity") }}
              />
            ) : (
              <span />
            )}
            {onRemove && (
              <button onClick={onRemove} className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-danger" aria-label={t("cart.removeItem", { title })}>
                <TrashIcon size={16} />
                {t("cart.remove")}
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
