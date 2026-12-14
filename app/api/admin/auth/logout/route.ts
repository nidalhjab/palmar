import { NextResponse } from "next/server";
import { handle } from "@/server/http";
import { assertCsrf, logout, resolveToken } from "@/server/auth/session";
import { CSRF_COOKIE, SESSION_COOKIE, readCookie } from "@/server/auth/cookies";

/** POST /api/admin/auth/logout — revokes the session server-side and clears cookies. */
export const POST = handle(async (req) => {
  const admin = await resolveToken(readCookie(req, SESSION_COOKIE));
  if (admin) {
    assertCsrf(req);
    await logout(admin.sessionId);
  }
  const res = NextResponse.json({ ok: true, data: null });
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(CSRF_COOKIE);
  return res;
});
