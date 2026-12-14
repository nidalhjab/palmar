import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { archiveProduct, getAdminProduct, setProductFlags, updateProduct } from "@/server/services/product.service";
import { productInputSchema, productPatchSchema } from "@/schemas/product";
import { revalidateCatalog } from "@/server/revalidate";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  return ok(await getAdminProduct((await params).id));
});

/** PUT — full update (details, variants, images). */
export const PUT = handle<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const input = await parseJson(req, productInputSchema);
  const product = await updateProduct((await params).id, input);
  revalidateCatalog();
  return ok(product);
});

/** PATCH — publish/hide and feature flags. */
export const PATCH = handle<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const flags = await parseJson(req, productPatchSchema);
  await setProductFlags((await params).id, flags);
  revalidateCatalog();
  return ok({ id: (await params).id, ...flags });
});

/** DELETE — archives (soft-deletes) the product; order history is preserved. */
export const DELETE = handle<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  await archiveProduct((await params).id);
  revalidateCatalog();
  return ok({ id: (await params).id });
});
