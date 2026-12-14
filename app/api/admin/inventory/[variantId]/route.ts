import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { updateVariantStock } from "@/server/services/inventory.service";
import { inventoryUpdateSchema } from "@/schemas/product";
import { revalidateCatalog } from "@/server/revalidate";

/** PATCH /api/admin/inventory/:variantId — { stockQuantity } sets a count; { adjustBy } adjusts atomically. */
export const PATCH = handle<{ params: Promise<{ variantId: string }> }>(async (req, { params }) => {
  await requireAdmin(req);
  const change = await parseJson(req, inventoryUpdateSchema);
  const result = await updateVariantStock((await params).variantId, change);
  revalidateCatalog();
  return ok(result);
});
