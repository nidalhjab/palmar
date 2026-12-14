import { NextResponse } from "next/server";
import { clientIp, handle, parseJson } from "@/server/http";
import { assertSameOrigin, login } from "@/server/auth/session";
import { CSRF_COOKIE, SESSION_COOKIE, csrfCookieOptions, sessionCookieOptions } from "@/server/auth/cookies";
import { loginSchema } from "@/schemas/auth";

/** POST /api/admin/auth/login — rate limited; sets the HTTP-only session cookie and the CSRF cookie. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const { username, password } = await parseJson(req, loginSchema);
  const result = await login(username, password, clientIp(req));
  const res = NextResponse.json({ ok: true, data: { admin: result.admin, expiresAt: result.expiresAt.toISOString() } });
  res.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(result.expiresAt));
  res.cookies.set(CSRF_COOKIE, result.csrfToken, csrfCookieOptions(result.expiresAt));
  return res;
});
