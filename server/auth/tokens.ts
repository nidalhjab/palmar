import "server-only";
import { SignJWT, jwtVerify, errors as joseErrors } from "jose";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60; // 1 hour
const ISSUER = "palmar";
const AUDIENCE = "palmar-admin";

function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(secret);
}

export type AccessTokenClaims = { adminId: string; sessionId: string; expiresAt: Date };

export async function signAccessToken(adminId: string, sessionId: string, now = new Date()) {
  const iat = Math.floor(now.getTime() / 1000);
  const exp = iat + ACCESS_TOKEN_TTL_SECONDS;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(adminId)
    .setJti(sessionId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .sign(secretKey());
  return { token, expiresAt: new Date(exp * 1000) };
}

export type VerifyResult =
  | { valid: true; claims: AccessTokenClaims }
  | { valid: false; reason: "expired" | "invalid" };

/** Verifies signature, algorithm, issuer, audience and expiration. */
export async function verifyAccessToken(token: string): Promise<VerifyResult> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (!payload.sub || !payload.jti || !payload.exp) return { valid: false, reason: "invalid" };
    return {
      valid: true,
      claims: { adminId: payload.sub, sessionId: payload.jti, expiresAt: new Date(payload.exp * 1000) },
    };
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) return { valid: false, reason: "expired" };
    return { valid: false, reason: "invalid" };
  }
}
