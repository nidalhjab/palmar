import "server-only";
import { db } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { AppError, notFound } from "@/lib/errors";
import { ADMIN_LOW_STOCK_THRESHOLD } from "@/lib/inventory";
import type { InventoryListQuery } from "@/schemas/product";
import type { InventoryRow, Paginated } from "@/types/dto";

export async function listInventory(query: InventoryListQuery): Promise<Paginated<InventoryRow>> {
  const where: Prisma.ProductVariantWhereInput = {
    isActive: true,
    product: {
      isDeleted: false,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    },
    ...(query.stock === "out" ? { stockQuantity: { lte: 0 } } : query.stock === "low" ? { stockQuantity: { gt: 0, lte: ADMIN_LOW_STOCK_THRESHOLD } } : {}),
    ...(query.q
      ? {
          OR: [
            { sku: { contains: query.q, mode: "insensitive" } },
            { product: { title: { contains: query.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    db.productVariant.count({ where }),
    db.productVariant.findMany({
      where,
      orderBy: [{ product: { title: "asc" } }, { color: { nameEn: "asc" } }, { size: { sortOrder: "asc" } }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        color: { select: { id: true, nameEn: true, nameAr: true, hexCode: true } },
        size: { select: { name: true } },
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            isPublished: true,
            category: { select: { nameEn: true, nameAr: true } },
            images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], select: { imageUrl: true, colorId: true } },
          },
        },
      },
    }),
  ]);
  return {
    items: rows.map((v) => ({
      variantId: v.id,
      productId: v.product.id,
      productTitle: v.product.title,
      productSlug: v.product.slug,
      isPublished: v.product.isPublished,
      categoryNameEn: v.product.category.nameEn,
      categoryNameAr: v.product.category.nameAr,
      sku: v.sku,
      color: v.color,
      size: v.size?.name ?? null,
      stockQuantity: v.stockQuantity,
      image: (v.colorId && v.product.images.find((i) => i.colorId === v.colorId)?.imageUrl) || v.product.images[0]?.imageUrl || null,
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/** Sets an absolute stock count (physical recount) or applies an atomic adjustment that can never go below zero. */
export async function updateVariantStock(variantId: string, change: { stockQuantity: number } | { adjustBy: number }) {
  const variant = await db.productVariant.findFirst({ where: { id: variantId, isActive: true, product: { isDeleted: false } }, select: { id: true } });
  if (!variant) throw notFound("Variant");
  if ("stockQuantity" in change) {
    return db.productVariant.update({ where: { id: variantId }, data: { stockQuantity: change.stockQuantity }, select: { id: true, stockQuantity: true } });
  }
  const where: Prisma.ProductVariantWhereInput = { id: variantId, ...(change.adjustBy < 0 ? { stockQuantity: { gte: -change.adjustBy } } : {}) };
  const res = await db.productVariant.updateMany({ where, data: { stockQuantity: { increment: change.adjustBy } } });
  if (res.count === 0) throw new AppError("INSUFFICIENT_STOCK", "Stock cannot go below zero", 409);
  return db.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { id: true, stockQuantity: true } });
}
