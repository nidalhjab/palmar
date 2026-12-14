import { describe, expect, it } from "vitest";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";
import { zonedRangeToUtc, formatDateTime } from "@/lib/dates";
import { createTranslator, type Dictionary } from "@/lib/i18n/translate";
import { localePath, stripLocale, dirOf } from "@/lib/i18n/config";

describe("date range filtering (Asia/Riyadh, UTC+3)", () => {
  it("converts calendar days in the display timezone to a UTC half-open range", () => {
    const { gte, lt } = zonedRangeToUtc("2026-12-01", "2026-12-01", "Asia/Riyadh");
    expect(gte?.toISOString()).toBe("2026-11-30T21:00:00.000Z");
    expect(lt?.toISOString()).toBe("2026-12-01T21:00:00.000Z");
  });
  it("handles open-ended ranges and month ends", () => {
    expect(zonedRangeToUtc(undefined, "2026-12-31", "Asia/Riyadh").lt?.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(zonedRangeToUtc("2026-03-01", undefined, "Asia/Riyadh").lt).toBeUndefined();
  });
  it("formats stored UTC timestamps in the display timezone", () => {
    expect(formatDateTime("2026-12-14T22:30:00.000Z", "en", "Asia/Riyadh")).toContain("15 Dec 2026");
  });
});

function keys(d: Dictionary, prefix = ""): string[] {
  return Object.entries(d).flatMap(([k, v]) => (typeof v === "string" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)));
}

describe("translations", () => {
  it("English and Arabic define exactly the same keys", () => {
    const enKeys = keys(en as Dictionary).sort();
    const arKeys = keys(ar as Dictionary).sort();
    expect(arKeys.filter((k) => !enKeys.includes(k))).toEqual([]);
    expect(enKeys.filter((k) => !arKeys.includes(k))).toEqual([]);
  });
  // Arabic singular forms (_one) spell the number out in words, so they may omit {count}.
  it("keeps the same {placeholders} in both languages", () => {
    const flat = (d: Dictionary) => Object.fromEntries(keys(d).map((k) => [k, k.split(".").reduce<unknown>((n, p) => (n as Dictionary)[p], d) as string]));
    const e = flat(en as Dictionary);
    const a = flat(ar as Dictionary);
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    const mismatched = Object.keys(e).filter((k) => !k.endsWith("_one") && a[k] !== undefined && JSON.stringify(vars(e[k])) !== JSON.stringify(vars(a[k])));
    expect(mismatched).toEqual([]);
  });
  it("interpolates variables and picks plural forms", () => {
    const t = createTranslator({ items_one: "{count} item", items_other: "{count} items", hi: "Hi {name}" });
    expect(t("items", { count: 1 })).toBe("1 item");
    expect(t("items", { count: 3 })).toBe("3 items");
    expect(t("hi", { name: "Lina" })).toBe("Hi Lina");
    expect(t("missing.key")).toBe("missing.key");
  });
});

describe("locale routing helpers", () => {
  it("keeps English unprefixed and Arabic under /ar", () => {
    expect(localePath("en", "/shop")).toBe("/shop");
    expect(localePath("ar", "/shop")).toBe("/ar/shop");
    expect(stripLocale("/ar/shop/hoodies")).toBe("/shop/hoodies");
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
  });
});
