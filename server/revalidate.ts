import "server-only";
import { revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/server/catalog";

/** Expires storefront catalog caches immediately so customers see current products and stock. */
export function revalidateCatalog() {
  try {
    revalidateTag(CATALOG_TAG, { expire: 0 });
  } catch (err) {
    // Outside a Next.js request (e.g. scripts/tests) there is no cache to revalidate.
    if (process.env.NODE_ENV !== "test") console.warn("[cache] revalidate failed", err);
  }
}
