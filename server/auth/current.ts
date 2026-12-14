import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./cookies";
import { resolveToken } from "./session";

/** Current admin for Server Components (reads the HTTP-only session cookie). */
export async function getCurrentAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return resolveToken(token);
}
