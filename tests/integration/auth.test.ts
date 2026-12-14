import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createAdmin, resetDb } from "../helpers";
import { Client } from "../http";
import { POST as loginRoute } from "@/app/api/admin/auth/login/route";
import { POST as logoutRoute } from "@/app/api/admin/auth/logout/route";
import { GET as meRoute } from "@/app/api/admin/auth/me/route";
import { POST as changePasswordRoute } from "@/app/api/admin/auth/change-password/route";
import { GET as dashboardRoute } from "@/app/api/admin/dashboard/route";
import { POST as createProductRoute } from "@/app/api/admin/products/route";
import { verifyPassword } from "@/server/auth/password";

beforeEach(async () => {
  await resetDb();
});

describe("admin authentication", () => {
  it("stores the password as an Argon2id hash, never in plain text", async () => {
    const admin = await createAdmin();
    expect(admin.passwordHash).toMatch(/^\$argon2id\$/);
    expect(admin.passwordHash).not.toContain("Palmar@Admin");
  });

  it("logs in with valid credentials and sets secure cookies", async () => {
    await createAdmin();
    const client = new Client();
    const res = await client.call(loginRoute, { body: { username: "admin", password: "Palmar@Admin" } });
    expect(res.status).toBe(200);
    expect(res.json?.data.admin).toMatchObject({ username: "admin", mustChangePassword: true });
    const setCookie = res.headers.getSetCookie().join("\n");
    expect(setCookie).toMatch(/palmar_session=[^;]+;.*HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=strict/i);
    expect(client.cookies.has("palmar_csrf")).toBe(true);
    // The token itself never appears in the response body.
    expect(JSON.stringify(res.json)).not.toContain(client.cookies.get("palmar_session")!);
  });

  it("rejects wrong passwords and unknown users with the same error", async () => {
    await createAdmin();
    const a = await new Client().call(loginRoute, { body: { username: "admin", password: "nope" } });
    const b = await new Client().call(loginRoute, { body: { username: "ghost", password: "nope" } });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.json?.error?.code).toBe("INVALID_CREDENTIALS");
    expect(b.json?.error?.code).toBe("INVALID_CREDENTIALS");
  });

  it("rate limits repeated failures, even for the correct password afterwards", async () => {
    await createAdmin();
    for (let i = 0; i < 5; i++) await new Client().call(loginRoute, { body: { username: "admin", password: `wrong-${i}` } });
    const res = await new Client().call(loginRoute, { body: { username: "admin", password: "Palmar@Admin" } });
    expect(res.status).toBe(429);
    expect(res.json?.error?.code).toBe("RATE_LIMITED");
  });

  it("forces a password change before any other admin API can be used", async () => {
    await createAdmin();
    const client = new Client();
    await client.call(loginRoute, { body: { username: "admin", password: "Palmar@Admin" } });
    expect((await client.call(meRoute)).json?.data.mustChangePassword).toBe(true);
    const blocked = await client.call(dashboardRoute);
    expect(blocked.status).toBe(403);
    expect(blocked.json?.error?.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const weak = await client.call(changePasswordRoute, { body: { currentPassword: "Palmar@Admin", newPassword: "weak", confirmPassword: "weak" } });
    expect(weak.status).toBe(422);
    const wrong = await client.call(changePasswordRoute, { body: { currentPassword: "bad", newPassword: "NewSecret123", confirmPassword: "NewSecret123" } });
    expect(wrong.json?.error?.code).toBe("INVALID_CREDENTIALS");

    const changed = await client.call(changePasswordRoute, { body: { currentPassword: "Palmar@Admin", newPassword: "NewSecret123", confirmPassword: "NewSecret123" } });
    expect(changed.status).toBe(200);
    expect((await client.call(dashboardRoute)).status).toBe(200);
    const stored = await db.admin.findUniqueOrThrow({ where: { username: "admin" } });
    expect(stored.mustChangePassword).toBe(false);
    expect(await verifyPassword(stored.passwordHash, "NewSecret123")).toBe(true);
  });

  it("protects admin APIs: no cookie, a forged cookie, or a missing CSRF token are all rejected", async () => {
    await createAdmin("owner", "Owner-Pass-123", false);
    expect((await new Client().call(dashboardRoute)).status).toBe(401);

    const forged = new Client();
    forged.cookies.set("palmar_session", "eyJhbGciOiJIUzI1NiJ9.e30.invalid");
    expect((await forged.call(dashboardRoute)).status).toBe(401);

    const client = new Client();
    await client.call(loginRoute, { body: { username: "owner", password: "Owner-Pass-123" } });
    const noCsrf = await client.call(createProductRoute, { body: {}, csrf: false });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.json?.error?.code).toBe("CSRF_FAILED");
    const crossSite = await client.call(createProductRoute, { body: {}, headers: { origin: "https://evil.example" } });
    expect(crossSite.json?.error?.code).toBe("CSRF_FAILED");
  });

  it("logout revokes the session server-side", async () => {
    await createAdmin("owner", "Owner-Pass-123", false);
    const client = new Client();
    await client.call(loginRoute, { body: { username: "owner", password: "Owner-Pass-123" } });
    const token = client.cookies.get("palmar_session")!;
    expect((await client.call(logoutRoute, { body: {} })).status).toBe(200);
    // Replaying the old token (e.g. a stolen cookie) no longer works.
    const replay = new Client();
    replay.cookies.set("palmar_session", token);
    expect((await replay.call(dashboardRoute)).status).toBe(401);
  });
});
