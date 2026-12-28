import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { endSale } from "@/server/services/sale.service";
import { revalidateCatalog } from "@/server/revalidate";

/** POST /api/admin/sales/:id/end — takes the sale off the storefront now (ends a running sale, deletes others). */
export const POST = handle<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  await requireAdmin(req);
  const result = await endSale((await params).id);
  revalidateCatalog();
  return ok(result);
});
