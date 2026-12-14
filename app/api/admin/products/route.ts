import { handle, ok, parseJson, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { createProduct, listAdminProducts } from "@/server/services/product.service";
import { adminProductListQuerySchema, productInputSchema } from "@/schemas/product";
import { revalidateCatalog } from "@/server/revalidate";

export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await listAdminProducts(parseQuery(req, adminProductListQuerySchema)));
});

export const POST = handle(async (req) => {
  await requireAdmin(req);
  const input = await parseJson(req, productInputSchema);
  const product = await createProduct(input);
  revalidateCatalog();
  return ok(product, { status: 201 });
});
