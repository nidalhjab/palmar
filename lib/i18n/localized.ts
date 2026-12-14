import type { Locale } from "./config";

/** Client-safe variant of `localized`: Arabic field when browsing in Arabic and available, else English. */
export function pick(locale: Locale, en: string, ar?: string | null) {
  return locale === "ar" && ar ? ar : en;
}
