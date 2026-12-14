import "server-only";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";
import type { Locale } from "./config";
import { createTranslator, type Dictionary } from "./translate";

const dictionaries: Record<Locale, Dictionary> = { en, ar };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function getT(locale: Locale) {
  return createTranslator(dictionaries[locale], dictionaries.en);
}

/** Picks the Arabic field when browsing in Arabic and it is filled in, else the English one. */
export function localized(locale: Locale, en: string, ar?: string | null) {
  return locale === "ar" && ar ? ar : en;
}
