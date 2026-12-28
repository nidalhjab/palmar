import "server-only";
import { db } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { AppError, notFound } from "@/lib/errors";
import { toAmount } from "@/lib/money";
import { addDays, DISPLAY_TIMEZONE, zonedDay, zonedDayStartUtc } from "@/lib/dates";
import { applyPercentOff, bestSale, saleStatus } from "@/lib/pricing";
import type { SaleInput, SaleListQuery } from "@/schemas/sale";
import type { ActiveSaleDTO, AdminSaleDTO, Paginated, SaleCounts } from "@/types/dto";

// ───────────────────────── Price resolution ─────────────────────────

/** Sales that are running at `now`: started, and not yet ended. */
export function activeSaleWhere(now: Date): Prisma.SaleWhereInput {
  return { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] };
}

export type ResolvedSale = { percentOff: number; endsAt: Date | null };

/**
 * Best active sale per product, for a batch of products, in one query.
 * Product-level and category-level sales are both considered; the largest discount wins.
 */
export async function loadActiveSales(products: { id: string; categoryId: string }[], now = new Date()): Promise<Map<string, ResolvedSale>> {
  const result = new Map<string, ResolvedSale>();
  if (products.length === 0) return result;
  const productIds = [...new Set(products.map((p) => p.id))];
  const categoryIds = [...new Set(products.map((p) => p.categoryId))];
  const sales = await db.sale.findMany({
    where: { AND: [activeSaleWhere(now), { OR: [{ productId: { in: productIds } }, { categoryId: { in: categoryIds } }] }] },
    select: { productId: true, categoryId: true, percentOff: true, endsAt: true },
  });
  if (sales.length === 0) return result;
  for (const p of products) {
    const best = bestSale(sales.filter((s) => s.productId === p.id || s.categoryId === p.categoryId));
    if (best) result.set(p.id, { percentOff: best.percentOff, endsAt: best.endsAt });
  }
  return result;
}

/** Customer-facing price fields for a product given its regular price and resolved sale. */
export function priceWithSale(regular: number, sale: ResolvedSale | undefined): { price: number; compareAtPrice: number | null; sale: ActiveSaleDTO | null } {
  if (!sale) return { price: regular, compareAtPrice: null, sale: null };
  return {
    price: applyPercentOff(regular, sale.percentOff),
    compareAtPrice: regular,
    sale: { percentOff: sale.percentOff, endsAt: sale.endsAt?.toISOString() ?? null },
  };
}

/**
 * Seconds until the next moment any sale starts or ends, or null if nothing is scheduled.
 * Cached catalog reads use this to expire exactly when a price changes, rather than waiting out their normal lifetime.
 */
export async function secondsToNextSaleChange(now = new Date()): Promise<number | null> {
  const [nextStart, nextEnd] = await Promise.all([
    db.sale.aggregate({ _min: { startsAt: true }, where: { startsAt: { gt: now } } }),
    db.sale.aggregate({ _min: { endsAt: true }, where: { endsAt: { gt: now } } }),
  ]);
  const times = [nextStart._min.startsAt, nextEnd._min.endsAt].filter((d): d is Date => d !== null).map((d) => d.getTime());
  if (times.length === 0) return null;
  return Math.max(1, Math.ceil((Math.min(...times) - now.getTime()) / 1000));
}

// ───────────────────────── Admin management ─────────────────────────

const saleInclude = {
  product: {
    select: {
      id: true,
      title: true,
      titleAr: true,
      price: true,
      images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], take: 1, select: { imageUrl: true } },
    },
  },
  category: { select: { id: true, nameEn: true, nameAr: true, _count: { select: { products: { where: { isDeleted: false, isPublished: true } } } } } },
} satisfies Prisma.SaleInclude;

type SaleRow = Prisma.SaleGetPayload<{ include: typeof saleInclude }>;

function toAdminSale(s: SaleRow, now: Date): AdminSaleDTO {
  const target = s.product
    ? { id: s.product.id, nameEn: s.product.title, nameAr: s.product.titleAr, image: s.product.images[0]?.imageUrl ?? null, price: toAmount(s.product.price), productCount: null }
    : { id: s.category!.id, nameEn: s.category!.nameEn, nameAr: s.category!.nameAr, image: null, price: null, productCount: s.category!._count.products };
  return {
    id: s.id,
    name: s.name,
    scope: s.scope,
    percentOff: s.percentOff,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt?.toISOString() ?? null,
    startDate: zonedDay(s.startsAt),
    // endsAt is exclusive (start of the following day); the admin edits the last included day.
    endDate: s.endsAt ? zonedDay(new Date(s.endsAt.getTime() - 1)) : null,
    status: saleStatus(s, now),
    target,
    createdAt: s.createdAt.toISOString(),
  };
}

function statusWhere(status: SaleListQuery["status"], now: Date): Prisma.SaleWhereInput {
  if (status === "active") return activeSaleWhere(now);
  if (status === "scheduled") return { startsAt: { gt: now } };
  if (status === "ended") return { endsAt: { lte: now } };
  return {};
}

export async function listSales(query: SaleListQuery): Promise<Paginated<AdminSaleDTO> & { counts: SaleCounts }> {
  const now = new Date();
  const search: Prisma.SaleWhereInput = query.q
    ? {
        OR: [
          { name: { contains: query.q, mode: "insensitive" } },
          { product: { title: { contains: query.q, mode: "insensitive" } } },
          { product: { titleAr: { contains: query.q, mode: "insensitive" } } },
          { category: { nameEn: { contains: query.q, mode: "insensitive" } } },
          { category: { nameAr: { contains: query.q, mode: "insensitive" } } },
        ],
      }
    : {};
  const where: Prisma.SaleWhereInput = { AND: [search, statusWhere(query.status, now)] };
  const countFor = (status: SaleListQuery["status"]) => db.sale.count({ where: { AND: [search, statusWhere(status, now)] } });

  const [rows, all, active, scheduled, ended] = await Promise.all([
    db.sale.findMany({
      where,
      // Latest start first: upcoming, then running, then past sales.
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: saleInclude,
    }),
    countFor("all"),
    countFor("active"),
    countFor("scheduled"),
    countFor("ended"),
  ]);
  const counts: SaleCounts = { all, active, scheduled, ended };
  const total = counts[query.status];
  return {
    items: rows.map((r) => toAdminSale(r, now)),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    counts,
  };
}

/** Converts calendar days (store timezone) to the stored half-open [startsAt, endsAt) range. */
function toRange(input: SaleInput) {
  return {
    startsAt: zonedDayStartUtc(input.startDate, DISPLAY_TIMEZONE),
    endsAt: input.endDate ? zonedDayStartUtc(addDays(input.endDate, 1), DISPLAY_TIMEZONE) : null,
  };
}

async function assertTarget(input: SaleInput) {
  if (input.scope === "PRODUCT") {
    const product = await db.product.findFirst({ where: { id: input.targetId, isDeleted: false }, select: { id: true } });
    if (!product) throw notFound("Product");
  } else {
    const category = await db.category.findUnique({ where: { id: input.targetId }, select: { id: true } });
    if (!category) throw notFound("Category");
  }
}

function saleData(input: SaleInput, now: Date) {
  const { startsAt, endsAt } = toRange(input);
  if (endsAt && endsAt <= now) {
    throw new AppError("VALIDATION_ERROR", "The sale would already be over", 422, [{ path: "endDate", message: "validation.saleEndPast" }]);
  }
  return {
    name: input.name ?? null,
    scope: input.scope,
    productId: input.scope === "PRODUCT" ? input.targetId : null,
    categoryId: input.scope === "CATEGORY" ? input.targetId : null,
    percentOff: input.percentOff,
    startsAt,
    endsAt,
  };
}

export async function createSale(input: SaleInput): Promise<AdminSaleDTO> {
  const now = new Date();
  await assertTarget(input);
  const sale = await db.sale.create({ data: saleData(input, now), include: saleInclude });
  return toAdminSale(sale, now);
}

export async function updateSale(id: string, input: SaleInput): Promise<AdminSaleDTO> {
  const now = new Date();
  const existing = await db.sale.findUnique({ where: { id }, select: { endsAt: true } });
  if (!existing) throw notFound("Sale");
  await assertTarget(input);
  const sale = await db.sale.update({ where: { id }, data: saleData(input, now), include: saleInclude });
  return toAdminSale(sale, now);
}

/**
 * Removes a sale from the storefront now. A running sale is ended (kept for history);
 * a sale that hasn't started yet, or has already ended, is deleted.
 */
export async function endSale(id: string): Promise<{ id: string; deleted: boolean }> {
  const now = new Date();
  const sale = await db.sale.findUnique({ where: { id }, select: { startsAt: true, endsAt: true } });
  if (!sale) throw notFound("Sale");
  if (saleStatus(sale, now) === "active") {
    await db.sale.update({ where: { id }, data: { endsAt: now } });
    return { id, deleted: false };
  }
  await db.sale.delete({ where: { id } });
  return { id, deleted: true };
}
