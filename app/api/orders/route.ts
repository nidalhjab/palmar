import { clientIp, handle, ok, parseJson } from "@/server/http";
import { createOrder } from "@/server/services/order.service";
import { createOrderSchema } from "@/schemas/order";
import { rateLimit } from "@/server/rate-limit";
import { assertSameOrigin } from "@/server/auth/session";

/**
 * POST /api/orders — submit an order request (status PENDING_APPROVAL).
 * Prices and stock come from the database; the browser only sends variant ids and quantities.
 */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  rateLimit(`orders:${clientIp(req)}`, 10, 10 * 60_000);
  const input = await parseJson(req, createOrderSchema);
  const order = await createOrder(input);
  return ok({ orderNumber: order.orderNumber, duplicate: order.duplicate }, { status: order.duplicate ? 200 : 201 });
});
