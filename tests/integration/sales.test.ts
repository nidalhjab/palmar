import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { validateCart } from "@/server/services/order.service";
import { createSale, endSale, listSales, loadActiveSales, secondsToNextSaleChange, updateSale } from "@/server/services/sale.service";
import { queryProductBySlug, queryProducts } from "@/server/services/catalog.queries";
import { catalogQuerySchema } from "@/schemas/product";
import { saleListQuerySchema, type SaleInput } from "@/schemas/sale";
import { addDays, zonedDay } from "@/lib/dates";
import { createHoodie, errorCode, placeOrder, resetDb, seedBase, type Base } from "../helpers";

let base: Base;
beforeEach(async () => {
  await resetDb();
  base = await seedBase();
});

const today = () => zonedDay(new Date());
const sale = (over: Partial<SaleInput>): SaleInput => ({ name: undefined, scope: "CATEGORY", targetId: "", percentOff: 20, startDate: today(), endDate: addDays(today(), 2), ...over });

describe("sales", () => {
  it("discounts every product in a category: listing, detail, cart and order all agree", async () => {
    const { product, variant } = await createHoodie(base, { price: 100 });
    await createSale(sale({ targetId: base.categories.hoodies.id, percentOff: 20 }));

    const list = await queryProducts(catalogQuerySchema.parse({}));
    expect(list.items[0]).toMatchObject({ price: 80, compareAtPrice: 100, sale: { percentOff: 20 } });
    const detail = await queryProductBySlug(product.slug);
    expect(detail).toMatchObject({ price: 80, compareAtPrice: 100 });

    const v = variant("Black", "M");
    const [line] = await validateCart([{ variantId: v.id, quantity: 2 }]);
    expect(line).toMatchObject({ unitPrice: 80, compareAtPrice: 100 });

    const order = await placeOrder([{ variantId: v.id, quantity: 2 }]);
    const saved = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
    expect(saved.subtotal.toNumber()).toBe(160);
    expect(saved.items[0].unitPrice.toNumber()).toBe(80);
    expect(saved.items[0].originalUnitPrice?.toNumber()).toBe(100);
  });

  it("does not touch other categories, and the biggest overlapping discount wins", async () => {
    const hoodie = await createHoodie(base, { price: 100 });
    await createSale(sale({ targetId: base.categories.pajamas.id, percentOff: 50 }));
    let sales = await loadActiveSales([{ id: hoodie.product.id, categoryId: base.categories.hoodies.id }]);
    expect(sales.size).toBe(0);

    await createSale(sale({ targetId: base.categories.hoodies.id, percentOff: 10 }));
    await createSale(sale({ scope: "PRODUCT", targetId: hoodie.product.id, percentOff: 30, endDate: null }));
    sales = await loadActiveSales([{ id: hoodie.product.id, categoryId: base.categories.hoodies.id }]);
    expect(sales.get(hoodie.product.id)).toEqual({ percentOff: 30, endsAt: null });
  });

  it("only applies inside its date window", async () => {
    const { variant } = await createHoodie(base, { price: 100 });
    const scheduled = await createSale(sale({ targetId: base.categories.hoodies.id, startDate: addDays(today(), 1), endDate: null }));
    expect(scheduled.status).toBe("scheduled");
    const [line] = await validateCart([{ variantId: variant("Black", "S").id, quantity: 1 }]);
    expect(line).toMatchObject({ unitPrice: 100, compareAtPrice: null });
    // The cache must expire no later than the scheduled start (~midnight in the store timezone).
    const until = await secondsToNextSaleChange();
    expect(until).toBeGreaterThan(0);
    expect(until).toBeLessThanOrEqual(2 * 86_400);
  });

  it("ending a running sale restores regular prices but keeps it as history; scheduled sales are deleted", async () => {
    const { variant } = await createHoodie(base, { price: 100 });
    const running = await createSale(sale({ targetId: base.categories.hoodies.id, endDate: null }));
    expect(running).toMatchObject({ status: "active", endDate: null, startDate: today() });
    expect(await endSale(running.id)).toEqual({ id: running.id, deleted: false });
    const [line] = await validateCart([{ variantId: variant("Black", "S").id, quantity: 1 }]);
    expect(line.unitPrice).toBe(100);

    const later = await createSale(sale({ targetId: base.categories.hoodies.id, startDate: addDays(today(), 3), endDate: null }));
    expect(await endSale(later.id)).toEqual({ id: later.id, deleted: true });

    const page = await listSales(saleListQuerySchema.parse({}));
    expect(page.counts).toEqual({ all: 1, active: 0, scheduled: 0, ended: 1 });
  });

  it("validates targets and refuses a sale that would already be over", async () => {
    const { product } = await createHoodie(base);
    expect(await errorCode(createSale(sale({ targetId: "nope" })))).toBe("NOT_FOUND");
    expect(await errorCode(createSale(sale({ scope: "PRODUCT", targetId: "nope" })))).toBe("NOT_FOUND");
    expect(await errorCode(createSale(sale({ scope: "PRODUCT", targetId: product.id, startDate: addDays(today(), -5), endDate: addDays(today(), -1) })))).toBe("VALIDATION_ERROR");
    const s = await createSale(sale({ scope: "PRODUCT", targetId: product.id }));
    const edited = await updateSale(s.id, sale({ scope: "PRODUCT", targetId: product.id, percentOff: 35, endDate: null }));
    expect(edited).toMatchObject({ percentOff: 35, endDate: null, target: { price: 180 } });
  });
});
