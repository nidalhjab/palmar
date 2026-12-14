import "server-only";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";
import { AppError } from "@/lib/errors";
import { getDummyHash, hashPassword, verifyPassword } from "./password";
import { signAccessToken, verifyAccessToken } from "./tokens";
import { CSRF_COOKIE, CSRF_HEADER, SESSION_COOKIE, readCookie } from "./cookies";

export type AuthenticatedAdmin = {
  id: string;
  username: string;
  mustChangePassword: boolean;
  sessionId: string;
};

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_USERNAME = 5;
const MAX_FAILURES_PER_IP = 20;

async function assertNotRateLimited(username: string, ip: string, now: Date) {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  const [byUser, byIp] = await Promise.all([
    db.loginAttempt.count({ where: { username, success: false, createdAt: { gte: since } } }),
    db.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  if (byUser >= MAX_FAILURES_PER_USERNAME || byIp >= MAX_FAILURES_PER_IP) {
    throw new AppError("RATE_LIMITED", "Too many login attempts. Try again in 15 minutes.", 429);
  }
}

export type LoginResult = {
  token: string;
  csrfToken: string;
  expiresAt: Date;
  admin: { id: string; username: string; mustChangePassword: boolean };
};

export async function login(username: string, password: string, ip: string, now = new Date()): Promise<LoginResult> {
  const normalized = username.trim().toLowerCase();
  await assertNotRateLimited(normalized, ip, now);

  const admin = await db.admin.findUnique({ where: { username: normalized } });
  // Always run a hash verification so response time does not reveal whether the username exists.
  const passwordOk = await verifyPassword(admin?.passwordHash ?? (await getDummyHash()), password);
  const success = Boolean(admin && admin.isActive && passwordOk);

  await db.loginAttempt.create({ data: { username: normalized, ip, success } });
  if (!success || !admin) throw new AppError("INVALID_CREDENTIALS", "Invalid username or password", 401);

  const sessionId = randomUUID();
  const { token, expiresAt } = await signAccessToken(admin.id, sessionId, now);
  await db.adminSession.create({ data: { id: sessionId, adminId: admin.id, expiresAt } });
  // Housekeeping: old attempts and expired sessions are no longer needed.
  await Promise.all([
    db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } }),
    db.adminSession.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);

  return {
    token,
    csrfToken: randomBytes(32).toString("base64url"),
    expiresAt,
    admin: { id: admin.id, username: admin.username, mustChangePassword: admin.mustChangePassword },
  };
}

/** Resolves a raw access token into an active admin, or null. Checks signature, expiry, revocation and account state. */
export async function resolveToken(token: string | undefined): Promise<AuthenticatedAdmin | null> {
  if (!token) return null;
  const result = await verifyAccessToken(token);
  if (!result.valid) return null;
  const session = await db.adminSession.findUnique({
    where: { id: result.claims.sessionId },
    include: { admin: { select: { id: true, username: true, isActive: true, mustChangePassword: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  if (session.adminId !== result.claims.adminId || !session.admin.isActive) return null;
  return {
    id: session.admin.id,
    username: session.admin.username,
    mustChangePassword: session.admin.mustChangePassword,
    sessionId: session.id,
  };
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Rejects cross-origin state-changing requests (defence in depth alongside SameSite + CSRF token). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // Non-browser clients do not send Origin; they also cannot read our CSRF cookie.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AppError("CSRF_FAILED", "Invalid request origin", 403);
  }
  if (!host || originHost !== host) throw new AppError("CSRF_FAILED", "Invalid request origin", 403);
}

export function assertCsrf(req: Request) {
  assertSameOrigin(req);
  const cookie = readCookie(req, CSRF_COOKIE);
  const header = req.headers.get(CSRF_HEADER);
  if (!cookie || !header || !safeEqual(cookie, header)) {
    throw new AppError("CSRF_FAILED", "Invalid or missing CSRF token", 403);
  }
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Authorizes an admin API request. Every admin route handler calls this, independent of any page-level checks.
 * State-changing requests must also pass CSRF validation.
 */
export async function requireAdmin(req: Request, opts: { allowPasswordChangePending?: boolean } = {}) {
  const admin = await resolveToken(readCookie(req, SESSION_COOKIE));
  if (!admin) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  if (!SAFE_METHODS.has(req.method)) assertCsrf(req);
  if (admin.mustChangePassword && !opts.allowPasswordChangePending) {
    throw new AppError("PASSWORD_CHANGE_REQUIRED", "You must change your password first", 403);
  }
  return admin;
}

export async function logout(sessionId: string) {
  await db.adminSession.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** Changes the password and revokes every other session of this admin. */
export async function changePassword(admin: AuthenticatedAdmin, currentPassword: string, newPassword: string) {
  const record = await db.admin.findUnique({ where: { id: admin.id } });
  if (!record || !(await verifyPassword(record.passwordHash, currentPassword))) {
    throw new AppError("INVALID_CREDENTIALS", "Current password is incorrect", 400);
  }
  if (await verifyPassword(record.passwordHash, newPassword)) {
    throw new AppError("VALIDATION_ERROR", "The new password must be different from the current one", 422);
  }
  const passwordHash = await hashPassword(newPassword);
  await db.$transaction([
    db.admin.update({ where: { id: admin.id }, data: { passwordHash, mustChangePassword: false } }),
    db.adminSession.updateMany({
      where: { adminId: admin.id, id: { not: admin.sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}
