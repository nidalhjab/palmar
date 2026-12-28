import "server-only";
import { randomBytes } from "node:crypto";
import { db, type Tx } from "@/server/db";
import { Prisma } from "@/generated/prisma/client";
import { AppError, notFound } from "@/lib/errors";
import { toAmount } from "@/lib/money";
import { applyPercentOff } from "@/lib/pricing";
import { loadActiveSales } from "@/server/services/sale.service";
import { ADMIN_LOW_STOCK_THRESHOLD } from "@/lib/inventory";
import { getStorage, isAllowedImageUrl } from "@/server/storage";
import type { AdminProductListQuery, ProductInput } from "@/schemas/product";
import type { AdminProductDetail, AdminProductListItem, Paginated } from "@/types/dto";

export const combinationKey = (colorId: string | null, sizeId: string | null) => `${colorId ?? "-"}:${sizeId ?? "-"}`;

function mapUniqueError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const target = JSON.stringify(err.meta ?? {});
    if (target.includes("slug")) throw new AppError("DUPLICATE_SLUG", "Another product already uses this slug", 409);
    if (target.includes("sku")) throw new AppError("DUPLICATE_SKU", "Another variant already uses this SKU", 409);
    if (target.includes("combinationKey")) throw new AppError("DUPLICATE_VARIANT", "Duplicate variant combination", 409);
  }
  throw err;
}

async function assertReferences(tx: Tx, input: ProductInput) {
  const colorIds = [...new Set(input.variants.map((v) => v.colorId).filter((c): c is string => !!c))];
  const sizeIds = [...new Set(input.variants.map((v) => v.sizeId).filter((s): s is string => !!s))];
  const [category, colors, sizes] = await Promise.all([
    tx.category.findUnique({ where: { id: input.categoryId }, select: { id: true } }),
    tx.color.findMany({ where: { id: { in: colorIds } }, select: { id: true, nameEn: true } }),
    tx.size.findMany({ where: { id: { in: sizeIds } }, select: { id: true, name: true } }),
  ]);
  if (!category) throw new AppError("VALIDATION_ERROR", "Unknown category", 422, [{ path: "categoryId", message: "validation.required" }]);
  if (colors.length !== colorIds.length || sizes.length !== sizeIds.length) {
    throw new AppError("VALIDATION_ERROR", "Unknown color or size", 422);
  }
  for (const img of input.images) {
    if (!img.id && !isAllowedImageUrl(img.imageUrl)) {
      throw new AppError("INVALID_IMAGE", "Images must be uploaded through the image uploader", 422);
    }
  }
  return { colors: new Map(colors.map((c) => [c.id, c.nameEn])), sizes: new Map(sizes.map((s) => [s.id, s.name])) };
}

function skuBase(slug: string, color?: string, size?: string) {
  const part = (s: string, n: number) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, n);
  const slugPart = slug.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 18).replace(/-$/, "");
  return ["PLM", slugPart, color ? part(color, 3) : null, size ? part(size, 4) : null].filter(Boolean).join("-");
}

async function uniqueSku(tx: Tx, base: string, taken: Set<string>) {
  let candidate = base;
  for (let i = 2; i < 200; i++) {
    if (!taken.has(candidate)) {
      const exists = await tx.productVariant.findUnique({ where: { sku: candidate }, select: { id: true } });
      if (!exists) break;
    }
    candidate = `${base}-${i}`;
  }
  taken.add(candidate);
  return candidate;
}

/** Synchronizes variants: updates matching combinations, creates new ones, deactivates removed ones (never deletes — order history references them). */
async function syncVariants(tx: Tx, productId: string, input: ProductInput, names: Awaited<ReturnType<typeof assertReferences>>) {
  const existing = await tx.productVariant.findMany({ where: { productId } });
  const byKey = new Map(existing.map((v) => [v.combinationKey, v]));
  const wanted = new Set<string>();
  const taken = new Set<string>();

  for (const v of input.variants) {
    const key = combinationKey(v.colorId, v.sizeId);
    wanted.add(key);
    const current = byKey.get(key);
    if (current) {
      await tx.productVariant.update({
        where: { id: current.id },
        data: { stockQuantity: v.stockQuantity, isActive: true, ...(v.sku && v.sku !== current.sku ? { sku: v.sku } : {}) },
      });
      taken.add(v.sku ?? current.sku);
    } else {
      const sku =
        v.sku ??
        (await uniqueSku(tx, skuBase(input.slug, v.colorId ? names.colors.get(v.colorId) : undefined, v.sizeId ? names.sizes.get(v.sizeId) : undefined), taken));
      await tx.productVariant.create({
        data: { productId, colorId: v.colorId, sizeId: v.sizeId, combinationKey: key, sku, stockQuantity: v.stockQuantity },
      });
    }
  }
  const removed = existing.filter((v) => !wanted.has(v.combinationKey) && v.isActive).map((v) => v.id);
  if (removed.length) await tx.productVariant.updateMany({ where: { id: { in: removed } }, data: { isActive: false } });
}

/** Synchronizes images and returns storage keys of removed images (deleted from storage after commit). */
async function syncImages(tx: Tx, productId: string, input: ProductInput) {
  const existing = await tx.productImage.findMany({ where: { productId } });
  const existingIds = new Set(existing.map((i) => i.id));
  const keepIds = new Set(input.images.filter((i) => i.id && existingIds.has(i.id)).map((i) => i.id!));
  const removed = existing.filter((i) => !keepIds.has(i.id));
  if (removed.length) await tx.productImage.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });

  // Clear defaults first so the "one default per product" unique index is never violated mid-update.
  await tx.productImage.updateMany({ where: { productId, isDefault: true }, data: { isDefault: false } });
  const defaultIndex = Math.max(0, input.images.findIndex((i) => i.isDefault));

  for (const [index, img] of input.images.entries()) {
    const data = {
      colorId: img.colorId,
      altText: img.altText ?? null,
      sortOrder: index,
      isDefault: index === defaultIndex,
    };
    if (img.id && keepIds.has(img.id)) {
      await tx.productImage.update({ where: { id: img.id }, data });
    } else {
      await tx.productImage.create({
        data: { ...data, productId, imageUrl: img.imageUrl, storageKey: img.storageKey ?? null, width: img.width ?? null, height: img.height ?? null },
      });
    }
  }
  return removed.map((r) => r.storageKey).filter((k): k is string => !!k);
}

async function deleteStoredImages(keys: string[]) {
  if (!keys.length) return;
  const storage = getStorage();
  await Promise.allSettled(keys.map((k) => storage.remove(k))).then((results) =>
    results.forEach((r) => r.status === "rejected" && console.warn("[storage] failed to delete image", r.reason)),
  );
}

function productData(input: ProductInput) {
  return {
    title: input.title,
    titleAr: input.titleAr || null,
    slug: input.slug,
    description: input.description,
    descriptionAr: input.descriptionAr || null,
    categoryId: input.categoryId,
    price: new Prisma.Decimal(input.price.toFixed(2)),
    isPublished: input.isPublished,
    isFeatured: input.isFeatured,
    hasColors: input.hasColors,
    hasSizes: input.hasSizes,
  };
}

export async function createProduct(input: ProductInput) {
  try {
    return await db.$transaction(
      async (tx) => {
        const names = await assertReferences(tx, input);
        const product = await tx.product.create({ data: productData(input), select: { id: true, slug: true } });
        await syncVariants(tx, product.id, input, names);
        await syncImages(tx, product.id, input);
        return product;
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
  } catch (err) {
    mapUniqueError(err);
  }
}

export async function updateProduct(id: string, input: ProductInput) {
  let removedKeys: string[] = [];
  let result: { id: string; slug: string; previousSlug: string };
  try {
    result = await db.$transaction(
      async (tx) => {
        const current = await tx.product.findFirst({ where: { id, isDeleted: false }, select: { id: true, slug: true } });
        if (!current) throw notFound("Product");
        const names = await assertReferences(tx, input);
        const product = await tx.product.update({ where: { id }, data: productData(input), select: { id: true, slug: true } });
        await syncVariants(tx, id, input, names);
        removedKeys = await syncImages(tx, id, input);
        return { ...product, previousSlug: current.slug };
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
  } catch (err) {
    mapUniqueError(err);
  }
  await deleteStoredImages(removedKeys);
  return result;
}

export async function setProductFlags(id: string, flags: { isPublished?: boolean; isFeatured?: boolean }) {
  const res = await db.product.updateMany({ where: { id, isDeleted: false }, data: flags });
  if (res.count === 0) throw notFound("Product");
}

/**
 * Archives a product (soft delete). Order history keeps its snapshots and references.
 * The slug is released so it can be reused by a new product.
 */
export async function archiveProduct(id: string) {
  const product = await db.product.findFirst({ where: { id, isDeleted: false }, select: { slug: true } });
  if (!product) throw notFound("Product");
  const suffix = randomBytes(3).toString("hex");
  await db.$transaction([
    db.product.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), isPublished: false, isFeatured: false, slug: `${product.slug}--archived-${suffix}`.slice(0, 160) },
    }),
    db.productVariant.updateMany({ where: { productId: id }, data: { isActive: false } }),
  ]);
  return { slug: product.slug };
}

export async function listAdminProducts(query: AdminProductListQuery): Promise<Paginated<AdminProductListItem>> {
  const where: Prisma.ProductWhereInput = {
    isDeleted: false,
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.status === "published" ? { isPublished: true } : query.status === "hidden" ? { isPublished: false } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" } },
            { titleAr: { contains: query.q, mode: "insensitive" } },
            { slug: { contains: query.q, mode: "insensitive" } },
            { variants: { some: { sku: { contains: query.q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        category: { select: { id: true, nameEn: true, nameAr: true } },
        images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], take: 1, select: { imageUrl: true } },
        variants: { where: { isActive: true }, select: { stockQuantity: true } },
      },
    }),
  ]);
  const sales = await loadActiveSales(rows);
  return {
    items: rows.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category,
      price: toAmount(p.price),
      sale: (() => {
        const s = sales.get(p.id);
        return s ? { percentOff: s.percentOff, price: applyPercentOff(toAmount(p.price), s.percentOff) } : null;
      })(),
      isPublished: p.isPublished,
      isFeatured: p.isFeatured,
      image: p.images[0]?.imageUrl ?? null,
      variantCount: p.variants.length,
      totalStock: p.variants.reduce((s, v) => s + v.stockQuantity, 0),
      lowStockCount: p.variants.filter((v) => v.stockQuantity > 0 && v.stockQuantity <= ADMIN_LOW_STOCK_THRESHOLD).length,
      outOfStockCount: p.variants.filter((v) => v.stockQuantity <= 0).length,
      updatedAt: p.updatedAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail> {
  const p = await db.product.findFirst({
    where: { id, isDeleted: false },
    include: {
      variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!p) throw notFound("Product");
  return {
    id: p.id,
    title: p.title,
    titleAr: p.titleAr ?? "",
    slug: p.slug,
    description: p.description,
    descriptionAr: p.descriptionAr ?? "",
    categoryId: p.categoryId,
    price: toAmount(p.price),
    isPublished: p.isPublished,
    isFeatured: p.isFeatured,
    hasColors: p.hasColors,
    hasSizes: p.hasSizes,
    variants: p.variants.map((v) => ({ id: v.id, colorId: v.colorId, sizeId: v.sizeId, sku: v.sku, stockQuantity: v.stockQuantity })),
    images: p.images.map((i) => ({
      id: i.id,
      imageUrl: i.imageUrl,
      storageKey: i.storageKey,
      width: i.width,
      height: i.height,
      altText: i.altText,
      colorId: i.colorId,
      isDefault: i.isDefault,
      sortOrder: i.sortOrder,
    })),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

// ───────────── Attributes (colors, sizes, categories) ─────────────

export async function listAttributes() {
  const [categories, colors, sizes] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, nameEn: true, nameAr: true, descriptionEn: true, descriptionAr: true } }),
    db.color.findMany({ orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, nameAr: true, hexCode: true } }),
    db.size.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true, sortOrder: true } }),
  ]);
  return { categories, colors, sizes };
}

export async function createColor(input: { nameEn: string; nameAr: string; hexCode: string }) {
  try {
    return await db.color.create({ data: { ...input, hexCode: input.hexCode.toUpperCase() }, select: { id: true, nameEn: true, nameAr: true, hexCode: true } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new AppError("CONFLICT", "A color with this name already exists", 409);
    throw err;
  }
}

export async function createSize(input: { name: string }) {
  const max = await db.size.aggregate({ _max: { sortOrder: true } });
  try {
    return await db.size.create({ data: { name: input.name, sortOrder: (max._max.sortOrder ?? 0) + 10 }, select: { id: true, name: true, sortOrder: true } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new AppError("CONFLICT", "This size already exists", 409);
    throw err;
  }
}
