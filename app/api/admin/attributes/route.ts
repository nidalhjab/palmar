import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { listAttributes } from "@/server/services/product.service";

/** GET /api/admin/attributes — categories, colors and sizes for admin forms and filters. */
export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await listAttributes());
});
