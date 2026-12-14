import type { Locale } from "@/lib/i18n/config";

/** Store currency (ISO 4217). Defaults to ILS, the currency used in Palmar's market (palmar.ps); override with NEXT_PUBLIC_CURRENCY. */
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || "ILS";

export function formatPrice(amount: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-PS" : "en-US", {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Decimal-like (Prisma.Decimal) or number -> number rounded to cents. */
export function toAmount(value: { toString(): string } | number): number {
  return Math.round(Number(value.toString()) * 100) / 100;
}
