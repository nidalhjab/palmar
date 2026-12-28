import { handle, ok, parseJson, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { createSale, listSales } from "@/server/services/sale.service";
import { saleInputSchema, saleListQuerySchema } from "@/schemas/sale";
import { revalidateCatalog } from "@/server/revalidate";

/** GET /api/admin/sales — sales filtered by status, with per-status counts. */
export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await listSales(parseQuery(req, saleListQuerySchema)));
});

/** POST /api/admin/sales — creates a sale on a product or a whole category. */
export const POST = handle(async (req) => {
  await requireAdmin(req);
  const sale = await createSale(await parseJson(req, saleInputSchema));
  revalidateCatalog();
  return ok(sale, { status: 201 });
});
