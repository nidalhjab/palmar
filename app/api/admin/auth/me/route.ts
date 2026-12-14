import { handle, ok } from "@/server/http";
import { requireAdmin } from "@/server/auth/session";

export const GET = handle(async (req) => {
  const admin = await requireAdmin(req, { allowPasswordChangePending: true });
  return ok({ id: admin.id, username: admin.username, mustChangePassword: admin.mustChangePassword });
});
