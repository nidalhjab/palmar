import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { updateSale } from "@/server/services/sale.service";
import { saleInputSchema } from "@/schemas/sale";
import { revalidateCatalog } from "@/server/revalidate";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/admin/sales/:id — replaces the sale's target, discount and dates. */
export const PUT = handle<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const sale = await updateSale((await params).id, await parseJson(req, saleInputSchema));
  revalidateCatalog();
  return ok(sale);
});
