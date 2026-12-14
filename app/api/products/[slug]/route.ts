import { handle, ok } from "@/server/http";
import { getProductBySlug } from "@/server/catalog";
import { notFound } from "@/lib/errors";

/** GET /api/products/:slug — a published product with public variant availability. */
export const GET = handle<{ params: Promise<{ slug: string }> }>(async (_req, { params }) => {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) throw notFound("Product");
  return ok(product);
});
