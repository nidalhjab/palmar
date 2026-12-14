import { handle, ok, parseQuery } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { listInventory } from "@/server/services/inventory.service";
import { inventoryListQuerySchema } from "@/schemas/product";

export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await listInventory(parseQuery(req, inventoryListQuerySchema)));
});
