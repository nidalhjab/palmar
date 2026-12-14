"use client";

import { createContext, use, useMemo, type ReactNode } from "react";
import { createTranslator, type Dictionary, type T } from "@/lib/i18n/translate";
import { dirOf, type Locale } from "@/lib/i18n/config";

type I18nValue = { locale: Locale; dir: "ltr" | "rtl"; t: T };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const value = useMemo(() => ({ locale, dir: dirOf(locale), t: createTranslator(dictionary) }), [locale, dictionary]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n() {
  const ctx = use(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
