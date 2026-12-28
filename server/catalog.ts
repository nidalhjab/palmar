import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CatalogQuery } from "@/schemas/product";
import {
  queryCategories,
  queryCategoryCovers,
  queryFeaturedProducts,
  queryFilterOptions,
  queryProductBySlug,
  queryProducts,
  queryProductSlugs,
} from "@/server/services/catalog.queries";
import { secondsToNextSaleChange } from "@/server/services/sale.service";

/**
 * Cached catalog reads for the storefront. Every admin mutation that affects the catalog
 * (product edits, stock updates, order approval/cancellation) calls `revalidateCatalog()`.
 */
export const CATALOG_TAG = "catalog";

/** Normal lifetime of priced reads ("minutes" preset), in seconds. */
const PRICED_REVALIDATE = 60;

/**
 * Cache lifetime for reads that include prices: the usual "minutes" profile, shortened so the entry
 * expires the moment a sale starts or ends (no admin action happens then to revalidate the tag).
 */
function pricedLifetime(secondsToSaleChange: number | null) {
  if (secondsToSaleChange === null || secondsToSaleChange >= 3600) return null;
  const s = Math.max(1, secondsToSaleChange);
  return { stale: Math.min(300, s), revalidate: Math.min(PRICED_REVALIDATE, s), expire: s + 1 };
}

export async function getCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return queryCategories();
}

export async function getFilterOptions(categorySlug?: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return queryFilterOptions(categorySlug);
}

export async function getProducts(query: CatalogQuery) {
  "use cache";
  cacheTag(CATALOG_TAG);
  const [result, untilSaleChange] = await Promise.all([queryProducts(query), secondsToNextSaleChange()]);
  const life = pricedLifetime(untilSaleChange);
  if (life) cacheLife(life);
  else cacheLife("minutes");
  return result;
}

export async function getFeaturedProducts(limit = 8) {
  "use cache";
  cacheTag(CATALOG_TAG);
  const [result, untilSaleChange] = await Promise.all([queryFeaturedProducts(limit), secondsToNextSaleChange()]);
  const life = pricedLifetime(untilSaleChange);
  if (life) cacheLife(life);
  else cacheLife("minutes");
  return result;
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag(CATALOG_TAG, `product:${slug}`);
  const [result, untilSaleChange] = await Promise.all([queryProductBySlug(slug), secondsToNextSaleChange()]);
  const life = pricedLifetime(untilSaleChange);
  if (life) cacheLife(life);
  else cacheLife("minutes");
  return result;
}

export async function getProductSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return queryProductSlugs();
}

export async function getCategoryCovers() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return queryCategoryCovers();
}
