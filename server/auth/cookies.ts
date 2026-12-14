import "server-only";

export const SESSION_COOKIE = "palmar_session";
export const CSRF_COOKIE = "palmar_csrf";
export const CSRF_HEADER = "x-csrf-token";

const isProd = () => process.env.NODE_ENV === "production";

export function sessionCookieOptions(expires: Date) {
  return { httpOnly: true, secure: isProd(), sameSite: "strict" as const, path: "/", expires };
}

/** Double-submit CSRF cookie: readable by our own JS, sent back in the X-CSRF-Token header. */
export function csrfCookieOptions(expires: Date) {
  return { httpOnly: false, secure: isProd(), sameSite: "strict" as const, path: "/", expires };
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return undefined;
}
