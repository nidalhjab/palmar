import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken, verifyAccessToken } from "@/server/auth/tokens";

describe("admin access tokens", () => {
  it("expire after one hour", async () => {
    const now = new Date();
    const { token, expiresAt } = await signAccessToken("admin1", "session1", now);
    expect(ACCESS_TOKEN_TTL_SECONDS).toBe(3600);
    expect(expiresAt.getTime() - now.getTime()).toBeLessThanOrEqual(3600_000);
    const ok = await verifyAccessToken(token);
    expect(ok).toMatchObject({ valid: true, claims: { adminId: "admin1", sessionId: "session1" } });
  });
  it("are rejected once expired", async () => {
    const { token } = await signAccessToken("admin1", "session1", new Date(Date.now() - 2 * 3600_000));
    expect(await verifyAccessToken(token)).toEqual({ valid: false, reason: "expired" });
  });
  it("reject tampered, foreign-key and malformed tokens", async () => {
    const { token } = await signAccessToken("admin1", "session1");
    const [h, p, s] = token.split(".");
    const forgedPayload = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, "base64url").toString()), sub: "attacker" })).toString("base64url");
    expect((await verifyAccessToken(`${h}.${forgedPayload}.${s}`)).valid).toBe(false);

    const foreign = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("admin1").setJti("x").setIssuer("palmar").setAudience("palmar-admin").setExpirationTime("1h").sign(new TextEncoder().encode("a-completely-different-secret-value-123456"));
    expect(await verifyAccessToken(foreign)).toEqual({ valid: false, reason: "invalid" });
    expect(await verifyAccessToken("not-a-jwt")).toEqual({ valid: false, reason: "invalid" });
  });
});
