import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { queryProductBySlug, queryProducts } from "@/server/services/catalog.queries";
import { catalogQuerySchema } from "@/schemas/product";
import { createAdmin, customer, resetDb, seedBase, stockOf, type Base } from "../helpers";
import { Client } from "../http";
import { POST as loginRoute } from "@/app/api/admin/auth/login/route";
import { POST as changePasswordRoute } from "@/app/api/admin/auth/change-password/route";
import { POST as createProductRoute } from "@/app/api/admin/products/route";
import { POST as cartValidateRoute } from "@/app/api/cart/validate/route";
import { POST as orderRoute } from "@/app/api/orders/route";
import { GET as adminOrdersRoute } from "@/app/api/admin/orders/route";
import { POST as orderActionRoute } from "@/app/api/admin/orders/[id]/[action]/route";
import { PATCH as inventoryRoute } from "@/app/api/admin/inventory/[variantId]/route";

let base: Base;
beforeEach(async () => {
  await resetDb();
  base = await seedBase();
  await createAdmin(); // seeded credentials, must change password
});

describe("end-to-end journey", () => {
  it("admin publishes a product, a guest orders it, the admin fulfils it", async () => {
    // 1. First admin login → forced password change.
    const admin = new Client();
    expect((await admin.call(loginRoute, { body: { username: "admin", password: "Palmar@Admin" } })).status).toBe(200);
    expect((await admin.call(createProductRoute, { body: {} })).json?.error?.code).toBe("PASSWORD_CHANGE_REQUIRED");
    await admin.call(changePasswordRoute, { body: { currentPassword: "Palmar@Admin", newPassword: "Journey-Pass-1", confirmPassword: "Journey-Pass-1" } });

    // 2. Admin creates a product with color × size variants.
    const created = await admin.call(createProductRoute, {
      body: {
        title: "Embroidered Hoodie",
        titleAr: "هودي مطرز",
        slug: "embroidered-hoodie",
        description: "Heavyweight hoodie with chest embroidery.",
        categoryId: base.categories.hoodies.id,
        price: 210,
        isPublished: true,
        isFeatured: true,
        hasColors: true,
        hasSizes: true,
        variants: [
          { colorId: base.colors.black.id, sizeId: base.sizes.m.id, stockQuantity: 2 },
          { colorId: base.colors.black.id, sizeId: base.sizes.l.id, stockQuantity: 0 },
        ],
        images: [{ imageUrl: "/placeholders/garment.svg", colorId: base.colors.black.id, isDefault: true }],
      },
    });
    expect(created.status).toBe(201);

    // 3. The guest finds it in the catalog (Black/L is out of stock, Black/M is low).
    const catalog = await queryProducts(catalogQuerySchema.parse({ category: "hoodies", color: base.colors.black.id, size: base.sizes.l.id }));
    expect(catalog.total).toBe(0);
    const detail = await queryProductBySlug("embroidered-hoodie");
    const m = detail!.variants.find((v) => v.sizeId === base.sizes.m.id)!;
    expect(m).toMatchObject({ available: true, lowStock: 2 });

    // 4. Cart validation uses server prices.
    const guest = new Client();
    const cart = await guest.call(cartValidateRoute, { body: { items: [{ variantId: m.id, quantity: 2 }] } });
    expect(cart.json?.data[0]).toMatchObject({ status: "ok", unitPrice: 210 });

    // 5. Checkout: an invalid phone is rejected by the backend, then a valid request succeeds once.
    const order = { ...customer, items: [{ variantId: m.id, quantity: 2, price: 1 }], idempotencyKey: randomUUID(), locale: "ar" };
    const badPhone = await guest.call(orderRoute, { body: { ...order, customerPhone: "059912345" } });
    expect(badPhone.status).toBe(422);
    const placed = await guest.call(orderRoute, { body: order });
    expect(placed.status).toBe(201);
    const replay = await guest.call(orderRoute, { body: order });
    expect(replay.json?.data).toMatchObject({ orderNumber: placed.json?.data.orderNumber, duplicate: true });
    const stored = await db.order.findUniqueOrThrow({ where: { orderNumber: placed.json?.data.orderNumber } });
    expect(stored.subtotal.toNumber()).toBe(420); // client-sent price ignored
    expect(stored.locale).toBe("ar");

    // 6. The admin finds it and moves it through the lifecycle.
    const list = await admin.call(adminOrdersRoute, { path: "/api/admin/orders?status=PENDING_APPROVAL" });
    expect(list.json?.data.items.map((o: { id: string }) => o.id)).toEqual([stored.id]);
    const act = (action: string) => admin.call(orderActionRoute, { body: {}, params: { id: stored.id, action } });

    expect((await act("approve")).json?.data).toMatchObject({ status: "IN_PROGRESS", stockChanged: true });
    expect(await stockOf(m.id)).toBe(0);
    expect((await queryProductBySlug("embroidered-hoodie"))!.variants.every((v) => !v.available)).toBe(true);

    expect((await act("approve")).json?.error?.code).toBe("INVALID_TRANSITION");
    expect((await act("explode")).status).toBe(404);
    expect((await act("dispatch")).json?.data.status).toBe("ON_THE_WAY");
    expect((await act("cancel")).json?.data).toMatchObject({ status: "CANCELED", stockChanged: true });
    expect(await stockOf(m.id)).toBe(2);

    // 7. Inventory API: restock, and the guard against negative stock.
    expect((await admin.call(inventoryRoute, { method: "PATCH", body: { adjustBy: 3 }, params: { variantId: m.id } })).json?.data.stockQuantity).toBe(5);
    expect((await admin.call(inventoryRoute, { method: "PATCH", body: { adjustBy: -9 }, params: { variantId: m.id } })).json?.error?.code).toBe("INSUFFICIENT_STOCK");

    const history = await db.orderStatusHistory.findMany({ where: { orderId: stored.id }, orderBy: { createdAt: "asc" }, include: { admin: true } });
    expect(history.map((h) => [h.newStatus, h.admin?.username ?? null])).toEqual([
      ["PENDING_APPROVAL", null],
      ["IN_PROGRESS", "admin"],
      ["ON_THE_WAY", "admin"],
      ["CANCELED", "admin"],
    ]);
  });

  it("guests cannot reach admin order data or act on orders", async () => {
    const guest = new Client();
    expect((await guest.call(adminOrdersRoute)).status).toBe(401);
    expect((await guest.call(orderActionRoute, { body: {}, params: { id: "x", action: "approve" } })).status).toBe(401);
  });
});
