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

/**
 * Cached catalog reads for the storefront. Every admin mutation that affects the catalog
 * (product edits, stock updates, order approval/cancellation) calls `revalidateCatalog()`.
 */
export const CATALOG_TAG = "catalog";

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
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return queryProducts(query);
}

export async function getFeaturedProducts(limit = 8) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  return queryFeaturedProducts(limit);
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, `product:${slug}`);
  return queryProductBySlug(slug);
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
