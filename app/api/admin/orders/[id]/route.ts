import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { getOrder } from "@/server/services/order.service";

export const GET = handle<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  await requireAdmin(req);
  return ok(await getOrder((await params).id));
});
