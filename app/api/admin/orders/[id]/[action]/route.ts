import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { transitionOrder } from "@/server/services/order.service";
import { orderActionSchema } from "@/schemas/order";
import { ORDER_ACTIONS, type OrderAction } from "@/lib/orders/status";
import { notFound } from "@/lib/errors";
import { revalidateCatalog } from "@/server/revalidate";

/**
 * POST /api/admin/orders/:id/(approve|decline|dispatch|complete|cancel)
 * The acting admin comes from the session, never from the request body.
 */
export const POST = handle<{ params: Promise<{ id: string; action: string }> }>(async (req, { params }) => {
  const admin = await requireAdmin(req);
  const { id, action } = await params;
  if (!(ORDER_ACTIONS as readonly string[]).includes(action)) throw notFound("Action");
  const hasBody = Number(req.headers.get("content-length") ?? 0) > 0;
  const { note } = hasBody ? await parseJson(req, orderActionSchema) : { note: undefined };
  const result = await transitionOrder(id, action as OrderAction, admin.id, note);
  if (result.stockChanged) revalidateCatalog();
  return ok(result);
});
