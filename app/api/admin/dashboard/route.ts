import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";
import { getDashboardStats } from "@/server/services/dashboard.service";

export const GET = handle(async (req) => {
  await requireAdmin(req);
  return ok(await getDashboardStats());
});
