import type { Metadata } from "next";
import { localePath, type Locale } from "@/lib/i18n/config";
import { absoluteUrl } from "@/lib/site";

/** Canonical + hreflang alternates for a storefront path (path without locale prefix). */
export function alternatesFor(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: absoluteUrl(localePath(locale, path)),
    languages: {
      en: absoluteUrl(localePath("en", path)),
      ar: absoluteUrl(localePath("ar", path)),
      "x-default": absoluteUrl(localePath("en", path)),
    },
  };
}

export function pageMetadata(opts: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  image?: string | null;
  type?: "website" | "article";
}): Metadata {
  const images = opts.image ? [{ url: absoluteUrl(opts.image) }] : undefined;
  return {
    title: opts.title,
    description: opts.description,
    alternates: alternatesFor(opts.locale, opts.path),
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: absoluteUrl(localePath(opts.locale, opts.path)),
      siteName: "Palmar",
      locale: opts.locale === "ar" ? "ar_PS" : "en_US",
      type: opts.type ?? "website",
      images,
    },
    twitter: { card: images ? "summary_large_image" : "summary", title: opts.title, description: opts.description, images: images?.map((i) => i.url) },
  };
}
