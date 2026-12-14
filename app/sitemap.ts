import type { MetadataRoute } from "next";
import { getCategories, getProductSlugs } from "@/server/catalog";
import { localePath } from "@/lib/i18n/config";
import { absoluteUrl } from "@/lib/site";

function entry(path: string, lastModified?: Date, priority = 0.7): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(localePath("en", path)),
    lastModified,
    priority,
    alternates: { languages: { en: absoluteUrl(localePath("en", path)), ar: absoluteUrl(localePath("ar", path)) } },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([getCategories(), getProductSlugs()]);
  return [
    entry("/", undefined, 1),
    entry("/shop", undefined, 0.9),
    ...categories.map((c) => entry(`/shop/${c.slug}`, undefined, 0.8)),
    ...products.map((p) => entry(`/products/${p.slug}`, p.updatedAt)),
  ];
}
