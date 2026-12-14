import { handle, ok, parseJson } from "@/server/http";
import { changePassword, requireAdmin } from "@/server/auth/session";
import { changePasswordSchema } from "@/schemas/auth";

/** POST /api/admin/auth/change-password — required on first login; revokes the admin's other sessions. */
export const POST = handle(async (req) => {
  const admin = await requireAdmin(req, { allowPasswordChangePending: true });
  const input = await parseJson(req, changePasswordSchema);
  await changePassword(admin, input.currentPassword, input.newPassword);
  return ok({ mustChangePassword: false });
});
