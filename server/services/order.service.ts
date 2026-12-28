import "server-only";
import { randomInt } from "node:crypto";
import { db, table, type Tx } from "@/server/db";
import { Prisma } from "@/generated/prisma/client";
import { AppError, notFound } from "@/lib/errors";
import { toAmount } from "@/lib/money";
import { applyPercentOff } from "@/lib/pricing";
import { loadActiveSales, type ResolvedSale } from "@/server/services/sale.service";
import { zonedRangeToUtc, DISPLAY_TIMEZONE } from "@/lib/dates";
import { canTransition, TRANSITIONS, type OrderAction, type OrderStatus } from "@/lib/orders/status";
import type { CreateOrderInput, OrderListQuery } from "@/schemas/order";
import type { AdminOrderDetail, AdminOrderSummary, CartValidationLine, Paginated } from "@/types/dto";

const ORDER_NUMBER_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateOrderNumber(now = new Date()) {
  const y = String(now.getUTCFullYear()).slice(2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  return `PLM-${y}${m}${d}-${suffix}`;
}

/** Merges duplicate cart lines for the same variant. */
function mergeLines(items: { variantId: string; quantity: number }[]) {
  const merged = new Map<string, number>();
  for (const it of items) merged.set(it.variantId, (merged.get(it.variantId) ?? 0) + it.quantity);
  return [...merged.entries()].map(([variantId, quantity]) => ({ variantId, quantity }));
}

const variantForOrderInclude = {
  product: {
    select: {
      id: true,
      title: true,
      titleAr: true,
      slug: true,
      price: true,
      categoryId: true,
      isPublished: true,
      isDeleted: true,
      images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], select: { imageUrl: true, colorId: true, isDefault: true } },
    },
  },
  color: { select: { id: true, nameEn: true, nameAr: true, hexCode: true } },
  size: { select: { id: true, name: true } },
} satisfies Prisma.ProductVariantInclude;

type VariantForOrder = Prisma.ProductVariantGetPayload<{ include: typeof variantForOrderInclude }>;

function variantImage(v: VariantForOrder) {
  const images = v.product.images;
  return (v.colorId && images.find((i) => i.colorId === v.colorId)?.imageUrl) ?? images.find((i) => i.isDefault)?.imageUrl ?? images[0]?.imageUrl ?? null;
}

/** Authoritative unit price (in cents) for a variant right now: the sale price while a sale is active. */
function unitPriceCents(v: VariantForOrder, sale: ResolvedSale | undefined) {
  const regular = toAmount(v.product.price);
  const price = sale ? applyPercentOff(regular, sale.percentOff) : regular;
  return { cents: Math.round(price * 100), regularCents: Math.round(regular * 100), onSale: !!sale };
}

/** Active sales for the products behind a set of variants. */
function salesFor(variants: VariantForOrder[]) {
  return loadActiveSales(variants.map((v) => ({ id: v.product.id, categoryId: v.product.categoryId })));
}

function isSellable(v: VariantForOrder | undefined): v is VariantForOrder {
  return !!v && v.isActive && v.product.isPublished && !v.product.isDeleted;
}

/**
 * Re-validates a cart against the database: availability, current price and stock.
 * Never trusts client prices. Used by the cart/checkout pages before submission.
 */
export async function validateCart(items: { variantId: string; quantity: number }[]): Promise<CartValidationLine[]> {
  const lines = mergeLines(items);
  if (lines.length === 0) return [];
  const variants = await db.productVariant.findMany({
    where: { id: { in: lines.map((l) => l.variantId) } },
    include: variantForOrderInclude,
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const sales = await salesFor(variants);
  return lines.map(({ variantId, quantity }) => {
    const v = byId.get(variantId);
    if (!isSellable(v)) return { variantId, status: "unavailable" as const, requested: quantity, available: 0, unitPrice: null, compareAtPrice: null };
    const price = unitPriceCents(v, sales.get(v.product.id));
    const unitPrice = price.cents / 100;
    const compareAtPrice = price.onSale ? price.regularCents / 100 : null;
    const available = Math.max(0, v.stockQuantity);
    if (available === 0) return { variantId, status: "out_of_stock" as const, requested: quantity, available: 0, unitPrice, compareAtPrice };
    if (available < quantity) return { variantId, status: "insufficient" as const, requested: quantity, available: Math.min(available, 10), unitPrice, compareAtPrice };
    return { variantId, status: "ok" as const, requested: quantity, available: Math.min(available, 10), unitPrice, compareAtPrice, lowStock: available <= 2 ? available : null };
  });
}

/**
 * Creates an order request (PENDING_APPROVAL). Stock is verified but not deducted — deduction happens on approval.
 * Idempotent: resubmitting with the same idempotency key returns the original order.
 */
export async function createOrder(input: CreateOrderInput) {
  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { orderNumber: true, id: true } });
  if (existing) return { ...existing, duplicate: true };

  const lines = mergeLines(input.items);
  const variants = await db.productVariant.findMany({
    where: { id: { in: lines.map((l) => l.variantId) } },
    include: variantForOrderInclude,
  });
  const byId = new Map(variants.map((v) => [v.id, v]));

  const unavailable: string[] = [];
  const insufficient: { variantId: string; available: number }[] = [];
  for (const line of lines) {
    const v = byId.get(line.variantId);
    if (!isSellable(v)) unavailable.push(line.variantId);
    else if (v.stockQuantity < line.quantity) insufficient.push({ variantId: line.variantId, available: Math.max(0, v.stockQuantity) });
  }
  if (unavailable.length) throw new AppError("PRODUCT_UNAVAILABLE", "Some items are no longer available", 409, { unavailable });
  if (insufficient.length) throw new AppError("INSUFFICIENT_STOCK", "Not enough stock for some items", 409, { insufficient });

  // Prices are resolved at submission time: the order keeps the sale price even if the sale ends before approval.
  const sales = await salesFor(variants);
  const items = lines.map(({ variantId, quantity }) => {
    const v = byId.get(variantId)!;
    const price = unitPriceCents(v, sales.get(v.product.id));
    const unitPrice = new Prisma.Decimal(price.cents).div(100);
    return {
      productId: v.product.id,
      variantId: v.id,
      productTitleSnapshot: v.product.title,
      productImageSnapshot: variantImage(v),
      colorSnapshot: v.color?.nameEn ?? null,
      colorHexSnapshot: v.color?.hexCode ?? null,
      sizeSnapshot: v.size?.name ?? null,
      skuSnapshot: v.sku,
      quantity,
      unitPrice,
      originalUnitPrice: price.onSale ? new Prisma.Decimal(price.regularCents).div(100) : null,
      lineTotal: unitPrice.mul(quantity),
    };
  });
  const subtotal = items.reduce((sum, i) => sum.add(i.lineTotal), new Prisma.Decimal(0));

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const order = await db.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerAddress: input.customerAddress,
          subtotal,
          locale: input.locale,
          idempotencyKey: input.idempotencyKey,
          items: { create: items },
          history: { create: { previousStatus: null, newStatus: "PENDING_APPROVAL", note: "Order request submitted" } },
        },
        select: { id: true, orderNumber: true },
      });
      return { ...order, duplicate: false };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const target = JSON.stringify(err.meta ?? {});
        if (target.includes("idempotencyKey")) {
          const again = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true, orderNumber: true } });
          if (again) return { ...again, duplicate: true };
        }
        continue; // order number collision — retry with a new number
      }
      throw err;
    }
  }
  throw new AppError("INTERNAL_ERROR", "Could not allocate an order number", 500);
}

// ───────────────────────── Status transitions ─────────────────────────

type LockedOrder = { id: string; status: OrderStatus; inventoryDeducted: boolean };

/** Locks the order row for the rest of the transaction (SELECT … FOR UPDATE). Concurrent transitions on the same order serialize here. */
async function lockOrder(tx: Tx, orderId: string): Promise<LockedOrder> {
  const rows = await tx.$queryRaw<LockedOrder[]>`
    SELECT id, status::text AS status, "inventoryDeducted" FROM ${table("Order")} WHERE id = ${orderId} FOR UPDATE`;
  if (rows.length === 0) throw notFound("Order");
  return rows[0];
}

async function aggregateItems(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId }, select: { variantId: true, quantity: true, productTitleSnapshot: true } });
  const byVariant = new Map<string, { quantity: number; title: string }>();
  for (const it of items) {
    if (!it.variantId) continue;
    const cur = byVariant.get(it.variantId);
    byVariant.set(it.variantId, { quantity: (cur?.quantity ?? 0) + it.quantity, title: it.productTitleSnapshot });
  }
  // Fixed lock order (by id) prevents deadlocks between concurrent transactions touching the same variants.
  return { items, lines: [...byVariant.entries()].sort(([a], [b]) => a.localeCompare(b)) };
}

async function deductStock(tx: Tx, orderId: string) {
  const { items, lines } = await aggregateItems(tx, orderId);
  if (items.some((i) => !i.variantId)) throw new AppError("PRODUCT_UNAVAILABLE", "An item in this order no longer exists", 409);

  const variants = await tx.productVariant.findMany({
    where: { id: { in: lines.map(([id]) => id) } },
    select: { id: true, isActive: true, stockQuantity: true, product: { select: { isDeleted: true, title: true } } },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  const unavailable = lines.filter(([id]) => !byId.get(id)?.isActive || byId.get(id)?.product.isDeleted);
  if (unavailable.length) {
    throw new AppError("PRODUCT_UNAVAILABLE", "Some items are no longer available", 409, {
      items: unavailable.map(([, l]) => l.title),
    });
  }

  const shortages: { title: string; requested: number; available: number }[] = [];
  for (const [variantId, line] of lines) {
    // Atomic conditional decrement: succeeds only if enough stock remains at the moment of the update.
    const updated = await tx.$executeRaw`
      UPDATE ${table("ProductVariant")}
      SET "stockQuantity" = "stockQuantity" - ${line.quantity}, "updatedAt" = now()
      WHERE id = ${variantId} AND "isActive" = true AND "stockQuantity" >= ${line.quantity}`;
    if (updated !== 1) {
      const current = await tx.productVariant.findUnique({ where: { id: variantId }, select: { stockQuantity: true } });
      shortages.push({ title: line.title, requested: line.quantity, available: current?.stockQuantity ?? 0 });
    }
  }
  // Any shortage aborts the whole transaction: no partial deduction is ever committed.
  if (shortages.length) throw new AppError("INSUFFICIENT_STOCK", "Insufficient stock to approve this order", 409, { shortages });
  return lines.map(([id]) => id);
}

async function restoreStock(tx: Tx, orderId: string) {
  const { lines } = await aggregateItems(tx, orderId);
  for (const [variantId, line] of lines) {
    await tx.$executeRaw`
      UPDATE ${table("ProductVariant")}
      SET "stockQuantity" = "stockQuantity" + ${line.quantity}, "updatedAt" = now()
      WHERE id = ${variantId}`;
  }
  return lines.map(([id]) => id);
}

export type TransitionResult = { orderId: string; status: OrderStatus; stockChanged: boolean; productIds: string[] };

/**
 * Applies an admin action to an order inside a single transaction.
 * The order row lock + `inventoryDeducted` flag make every stock change exactly-once:
 * duplicate approvals, double restorations and invalid transitions are rejected.
 */
export async function transitionOrder(orderId: string, action: OrderAction, adminId: string, note?: string): Promise<TransitionResult> {
  return db.$transaction(
    async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!canTransition(action, order.status)) {
        throw new AppError("INVALID_TRANSITION", `Cannot ${action} an order that is ${order.status}`, 409, { status: order.status });
      }
      const to = TRANSITIONS[action].to;
      let inventoryDeducted = order.inventoryDeducted;
      let touched: string[] = [];

      if (action === "approve") {
        if (order.inventoryDeducted) throw new AppError("INVALID_TRANSITION", "Inventory was already deducted for this order", 409);
        touched = await deductStock(tx, orderId);
        inventoryDeducted = true;
      } else if (action === "decline") {
        if (order.inventoryDeducted) throw new AppError("INVALID_TRANSITION", "Cannot decline after inventory deduction", 409);
      } else if (action === "cancel") {
        if (order.inventoryDeducted) {
          touched = await restoreStock(tx, orderId);
          inventoryDeducted = false;
        }
      }

      await tx.order.update({ where: { id: orderId }, data: { status: to, inventoryDeducted } });
      await tx.orderStatusHistory.create({
        data: { orderId, previousStatus: order.status, newStatus: to, adminId, note: note ?? null },
      });

      let productIds: string[] = [];
      if (touched.length) {
        const vs = await tx.productVariant.findMany({ where: { id: { in: touched } }, select: { productId: true } });
        productIds = [...new Set(vs.map((v) => v.productId))];
      }
      return { orderId, status: to, stockChanged: touched.length > 0, productIds };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20_000, maxWait: 10_000 },
  );
}

// ───────────────────────── Admin queries ─────────────────────────

export async function listOrders(query: OrderListQuery, timeZone = DISPLAY_TIMEZONE): Promise<Paginated<AdminOrderSummary>> {
  const { gte, lt } = zonedRangeToUtc(query.from, query.to, timeZone);
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(gte || lt ? { createdAt: { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) } } : {}),
    ...(query.q
      ? {
          OR: [
            { orderNumber: { contains: query.q, mode: "insensitive" } },
            { customerName: { contains: query.q, mode: "insensitive" } },
            { customerPhone: { contains: query.q } },
          ],
        }
      : {}),
  };
  const [field, dir] = query.sort.split("_") as ["createdAt" | "subtotal", "asc" | "desc"];
  const [total, rows] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: [{ [field]: dir }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        subtotal: true,
        status: true,
        createdAt: true,
        items: { select: { quantity: true } },
      },
    }),
  ]);
  return {
    items: rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      subtotal: toAmount(o.subtotal),
      status: o.status,
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      createdAt: o.createdAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getOrder(orderId: string): Promise<AdminOrderDetail> {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: { orderBy: { id: "asc" } },
      history: { orderBy: { createdAt: "asc" }, include: { admin: { select: { username: true } } } },
    },
  });
  if (!o) throw notFound("Order");
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    customerAddress: o.customerAddress,
    subtotal: toAmount(o.subtotal),
    status: o.status,
    inventoryDeducted: o.inventoryDeducted,
    locale: o.locale,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      title: i.productTitleSnapshot,
      image: i.productImageSnapshot,
      color: i.colorSnapshot,
      colorHex: i.colorHexSnapshot,
      size: i.sizeSnapshot,
      sku: i.skuSnapshot,
      quantity: i.quantity,
      unitPrice: toAmount(i.unitPrice),
      originalUnitPrice: i.originalUnitPrice === null ? null : toAmount(i.originalUnitPrice),
      lineTotal: toAmount(i.lineTotal),
    })),
    history: o.history.map((h) => ({
      id: h.id,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      admin: h.admin?.username ?? null,
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

/** Public, minimal confirmation info — never exposes customer details. */
export async function getOrderConfirmation(orderNumber: string) {
  const o = await db.order.findUnique({
    where: { orderNumber },
    select: { orderNumber: true, status: true, subtotal: true, createdAt: true, items: { select: { quantity: true } } },
  });
  if (!o) return null;
  return { orderNumber: o.orderNumber, status: o.status, subtotal: toAmount(o.subtotal), itemCount: o.items.reduce((n, i) => n + i.quantity, 0), createdAt: o.createdAt.toISOString() };
}
