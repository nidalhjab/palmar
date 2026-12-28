import "server-only";
import type { getT } from "@/lib/i18n/server";

export function productCardLabels(t: ReturnType<typeof getT>) {
  return {
    limited: t("shop.limited"),
    soldOut: t("shop.soldOut"),
    colors: (count: number) => t("shop.colorsCount", { count }),
    salePrice: t("product.salePrice"),
    regularPrice: t("product.regularPrice"),
    percentOff: (percent: number) => t("product.percentOff", { percent }),
  };
}
