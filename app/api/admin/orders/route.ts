import { handle, ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { listOrders } from "@/server/services/order.service";
import { orderListQuerySchema } from "@/schemas/order";

/** GET /api/admin/orders — filter by status, search, date range (display timezone), with sorting and pagination. */
export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await listOrders(parseQuery(req, orderListQuerySchema)));
});
