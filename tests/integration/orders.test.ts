import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { listOrders, transitionOrder, validateCart } from "@/server/services/order.service";
import { updateVariantStock } from "@/server/services/inventory.service";
import { archiveProduct } from "@/server/services/product.service";
import { orderListQuerySchema } from "@/schemas/order";
import { createAdmin, createHoodie, errorCode, placeOrder, resetDb, seedBase, stockOf, type Base } from "../helpers";

let base: Base;
let adminId: string;
beforeEach(async () => {
  await resetDb();
  base = await seedBase();
  adminId = (await createAdmin("owner", "Owner-Pass-123", false)).id;
});

describe("order requests", () => {
  it("creates a PENDING_APPROVAL order with server-side price snapshots and no stock change", async () => {
    const { variant } = await createHoodie(base, { price: 180, stock: 5 });
    const v = variant("Black", "M");
    const created = await placeOrder([{ variantId: v.id, quantity: 2 }]);
    expect(created.orderNumber).toMatch(/^PLM-\d{6}-[A-Z0-9]{5}$/);

    const order = await db.order.findUniqueOrThrow({ where: { id: created.id }, include: { items: true, history: true } });
    expect(order.status).toBe("PENDING_APPROVAL");
    expect(order.inventoryDeducted).toBe(false);
    expect(order.subtotal.toNumber()).toBe(360);
    expect(order.items[0]).toMatchObject({ productTitleSnapshot: "Test Hoodie", colorSnapshot: "Black", sizeSnapshot: "M", skuSnapshot: v.sku, quantity: 2 });
    expect(order.items[0].unitPrice.toNumber()).toBe(180);
    expect(order.history).toHaveLength(1);
    expect(await stockOf(v.id)).toBe(5);
  });

  it("merges duplicate lines for the same variant", async () => {
    const { variant } = await createHoodie(base);
    const v = variant("Black", "S");
    const created = await placeOrder([{ variantId: v.id, quantity: 1 }, { variantId: v.id, quantity: 2 }]);
    const items = await db.orderItem.findMany({ where: { orderId: created.id } });
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(3);
  });

  it("is idempotent: resubmitting with the same key returns the original order", async () => {
    const { variant } = await createHoodie(base);
    const key = randomUUID();
    const first = await placeOrder([{ variantId: variant("Black", "S").id, quantity: 1 }], key);
    const again = await placeOrder([{ variantId: variant("Black", "S").id, quantity: 1 }], key);
    expect(again.orderNumber).toBe(first.orderNumber);
    expect(again.duplicate).toBe(true);
    expect(await db.order.count()).toBe(1);
  });

  it("rejects unknown, hidden or archived variants and quantities above stock", async () => {
    const { product, variant } = await createHoodie(base, { stock: 2 });
    expect(await errorCode(placeOrder([{ variantId: "does-not-exist", quantity: 1 }]))).toBe("PRODUCT_UNAVAILABLE");
    expect(await errorCode(placeOrder([{ variantId: variant("Black", "S").id, quantity: 3 }]))).toBe("INSUFFICIENT_STOCK");
    await db.product.update({ where: { id: product.id }, data: { isPublished: false } });
    expect(await errorCode(placeOrder([{ variantId: variant("Black", "S").id, quantity: 1 }]))).toBe("PRODUCT_UNAVAILABLE");
    await db.product.update({ where: { id: product.id }, data: { isPublished: true } });
    await archiveProduct(product.id);
    expect(await errorCode(placeOrder([{ variantId: variant("Black", "S").id, quantity: 1 }]))).toBe("PRODUCT_UNAVAILABLE");
    expect(await db.order.count()).toBe(0);
  });

  it("re-validates the cart against current prices and stock", async () => {
    const { product, variant } = await createHoodie(base, { price: 100, stock: 1 });
    await db.product.update({ where: { id: product.id }, data: { price: 120 } });
    const [line] = await validateCart([{ variantId: variant("Beige", "M").id, quantity: 3 }]);
    expect(line).toMatchObject({ status: "insufficient", available: 1, unitPrice: 120 });
  });
});

describe("order lifecycle and inventory", () => {
  it("approve deducts stock exactly once; dispatch and complete leave it unchanged", async () => {
    const { variant } = await createHoodie(base, { stock: 5 });
    const v = variant("Black", "M");
    const { id } = await placeOrder([{ variantId: v.id, quantity: 2 }]);

    await transitionOrder(id, "approve", adminId);
    expect(await stockOf(v.id)).toBe(3);
    expect(await errorCode(transitionOrder(id, "approve", adminId))).toBe("INVALID_TRANSITION");
    expect(await stockOf(v.id)).toBe(3);

    await transitionOrder(id, "dispatch", adminId);
    await transitionOrder(id, "complete", adminId, "Delivered to the door");
    expect(await stockOf(v.id)).toBe(3);

    const order = await db.order.findUniqueOrThrow({ where: { id }, include: { history: { orderBy: { createdAt: "asc" } } } });
    expect(order).toMatchObject({ status: "DONE", inventoryDeducted: true });
    expect(order.history.map((h) => h.newStatus)).toEqual(["PENDING_APPROVAL", "IN_PROGRESS", "ON_THE_WAY", "DONE"]);
    expect(order.history.slice(1).every((h) => h.adminId === adminId)).toBe(true);
    expect(order.history.at(-1)?.note).toBe("Delivered to the door");
    // Finished orders cannot be canceled or declined.
    expect(await errorCode(transitionOrder(id, "cancel", adminId))).toBe("INVALID_TRANSITION");
  });

  it("decline is only possible before deduction and never touches stock", async () => {
    const { variant } = await createHoodie(base, { stock: 5 });
    const v = variant("Beige", "S");
    const a = await placeOrder([{ variantId: v.id, quantity: 1 }]);
    await transitionOrder(a.id, "decline", adminId);
    expect(await stockOf(v.id)).toBe(5);

    const b = await placeOrder([{ variantId: v.id, quantity: 1 }]);
    await transitionOrder(b.id, "approve", adminId);
    expect(await errorCode(transitionOrder(b.id, "decline", adminId))).toBe("INVALID_TRANSITION");
    expect(await stockOf(v.id)).toBe(4);
  });

  it("cancel restores stock only if it was deducted, and only once", async () => {
    const { variant } = await createHoodie(base, { stock: 5 });
    const v = variant("Black", "S");

    const pending = await placeOrder([{ variantId: v.id, quantity: 2 }]);
    await transitionOrder(pending.id, "cancel", adminId);
    expect(await stockOf(v.id)).toBe(5); // nothing was deducted, nothing restored

    const shipped = await placeOrder([{ variantId: v.id, quantity: 2 }]);
    await transitionOrder(shipped.id, "approve", adminId);
    await transitionOrder(shipped.id, "dispatch", adminId);
    expect(await stockOf(v.id)).toBe(3);
    await transitionOrder(shipped.id, "cancel", adminId);
    expect(await stockOf(v.id)).toBe(5);
    expect(await errorCode(transitionOrder(shipped.id, "cancel", adminId))).toBe("INVALID_TRANSITION");
    expect(await stockOf(v.id)).toBe(5);
    expect((await db.order.findUniqueOrThrow({ where: { id: shipped.id } })).inventoryDeducted).toBe(false);
  });

  it("refuses to approve when stock ran out after the order was placed, deducting nothing", async () => {
    const { variant } = await createHoodie(base, { stock: 3 });
    const a = variant("Black", "S");
    const b = variant("Beige", "M");
    const { id } = await placeOrder([{ variantId: a.id, quantity: 1 }, { variantId: b.id, quantity: 3 }]);
    await updateVariantStock(b.id, { stockQuantity: 2 });
    const err = await transitionOrder(id, "approve", adminId).catch((e) => e);
    expect(err.code).toBe("INSUFFICIENT_STOCK");
    expect(err.details.shortages[0]).toMatchObject({ requested: 3, available: 2 });
    // All-or-nothing: the line that had enough stock was not deducted either.
    expect(await stockOf(a.id)).toBe(3);
    expect(await stockOf(b.id)).toBe(2);
    expect((await db.order.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING_APPROVAL");
  });

  it("concurrent approvals competing for the same stock: only one wins, stock never goes negative", async () => {
    const { variant } = await createHoodie(base, { stock: 3 });
    const v = variant("Black", "M");
    const orders = await Promise.all([1, 2, 3].map(() => placeOrder([{ variantId: v.id, quantity: 2 }])));

    const results = await Promise.allSettled(orders.map((o) => transitionOrder(o.id, "approve", adminId)));
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost.map((r) => r.reason.code)).toEqual(["INSUFFICIENT_STOCK", "INSUFFICIENT_STOCK"]);
    expect(await stockOf(v.id)).toBe(1);
    expect(await db.order.count({ where: { inventoryDeducted: true } })).toBe(1);
  });

  it("the same order approved twice at the same moment is deducted once", async () => {
    const { variant } = await createHoodie(base, { stock: 10 });
    const v = variant("Beige", "S");
    const { id } = await placeOrder([{ variantId: v.id, quantity: 4 }]);
    const results = await Promise.allSettled([1, 2, 3, 4].map(() => transitionOrder(id, "approve", adminId)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(v.id)).toBe(6);
    expect(await db.orderStatusHistory.count({ where: { orderId: id, newStatus: "IN_PROGRESS" } })).toBe(1);
  });

  it("the same order canceled twice at the same moment is restored once", async () => {
    const { variant } = await createHoodie(base, { stock: 10 });
    const v = variant("Black", "S");
    const { id } = await placeOrder([{ variantId: v.id, quantity: 4 }]);
    await transitionOrder(id, "approve", adminId);
    const results = await Promise.allSettled([1, 2, 3].map(() => transitionOrder(id, "cancel", adminId)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(v.id)).toBe(10);
  });

  it("manual stock adjustments can never push stock below zero", async () => {
    const { variant } = await createHoodie(base, { stock: 2 });
    const v = variant("Black", "S");
    expect(await errorCode(updateVariantStock(v.id, { adjustBy: -3 }))).toBe("INSUFFICIENT_STOCK");
    await updateVariantStock(v.id, { adjustBy: -2 });
    expect(await stockOf(v.id)).toBe(0);
    // The database CHECK constraint is the last line of defence.
    await expect(db.productVariant.update({ where: { id: v.id }, data: { stockQuantity: -1 } })).rejects.toThrow();
  });
});

describe("admin order search", () => {
  it("filters by status, text and date range in the display timezone", async () => {
    const { variant } = await createHoodie(base);
    const a = await placeOrder([{ variantId: variant("Black", "S").id, quantity: 1 }]);
    const b = await placeOrder([{ variantId: variant("Black", "M").id, quantity: 1 }]);
    await transitionOrder(b.id, "approve", adminId);
    // 2026-03-10 22:30 UTC is already 2026-03-11 01:30 in Riyadh.
    await db.order.update({ where: { id: a.id }, data: { createdAt: new Date("2026-03-10T22:30:00Z") } });
    await db.order.update({ where: { id: b.id }, data: { createdAt: new Date("2026-03-10T12:00:00Z") } });

    const list = (q: Record<string, unknown>) => listOrders(orderListQuerySchema.parse(q), "Asia/Riyadh");
    expect((await list({ status: "IN_PROGRESS" })).items.map((o) => o.id)).toEqual([b.id]);
    expect((await list({ q: a.orderNumber })).items.map((o) => o.id)).toEqual([a.id]);
    expect((await list({ q: "0599123" })).total).toBe(2);
    expect((await list({ from: "2026-03-11", to: "2026-03-11" })).items.map((o) => o.id)).toEqual([a.id]);
    expect((await list({ from: "2026-03-10", to: "2026-03-10" })).items.map((o) => o.id)).toEqual([b.id]);
    expect((await list({ sort: "createdAt_asc" })).items.map((o) => o.id)).toEqual([b.id, a.id]);
  });
});
