import { clientIp, handle, ok, parseJson } from "@/server/http";
import { validateCart } from "@/server/services/order.service";
import { cartValidationSchema } from "@/schemas/order";
import { rateLimit } from "@/server/rate-limit";

/** POST /api/cart/validate — authoritative availability and prices for cart lines. */
export const POST = handle(async (req) => {
  rateLimit(`cart:${clientIp(req)}`, 120, 60_000);
  const { items } = await parseJson(req, cartValidationSchema);
  return ok(await validateCart(items));
});
