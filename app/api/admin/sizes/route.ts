import { handle, ok, parseJson } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { createSize } from "@/server/services/product.service";
import { sizeInputSchema } from "@/schemas/product";

export const POST = handle(async (req) => {
  await requireAdmin(req);
  return ok(await createSize(await parseJson(req, sizeInputSchema)), { status: 201 });
});
