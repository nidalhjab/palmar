import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { createColor } from "@/server/services/product.service";
import { colorInputSchema } from "@/schemas/product";

export const POST = handle(async (req) => {
  await requireAdmin(req);
  return ok(await createColor(await parseJson(req, colorInputSchema)), { status: 201 });
});
