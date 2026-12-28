import "server-only";
import { db } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";
import { toAmount } from "@/lib/money";
import { loadActiveSales, priceWithSale, type ResolvedSale } from "@/server/services/sale.service";
import { CUSTOMER_LOW_STOCK_THRESHOLD, MAX_LINE_QUANTITY } from "@/lib/inventory";
import type { CatalogQuery } from "@/schemas/product";
import type {
  CategoryDTO,
  ColorDTO,
  ImageDTO,
  Paginated,
  ProductCardDTO,
  ProductDetailDTO,
  PublicVariantDTO,
  SizeDTO,
} from "@/types/dto";

/** Only published, non-archived products are ever visible to customers. */
export const PUBLIC_PRODUCT_WHERE = { isPublished: true, isDeleted: false } satisfies Prisma.ProductWhereInput;

const cardSelect = {
  id: true,
  slug: true,
  title: true,
  titleAr: true,
  price: true,
  categoryId: true,
  category: { select: { slug: true } },
  images: {
    orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }],
    take: 2,
    select: { id: true, imageUrl: true, altText: true, colorId: true, isDefault: true, width: true, height: true },
  },
  variants: {
    where: { isActive: true },
    select: { stockQuantity: true, color: { select: { id: true, nameEn: true, nameAr: true, hexCode: true } } },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

function toImage(i: { id: string; imageUrl: string; altText: string | null; colorId: string | null; isDefault: boolean; width: number | null; height: number | null }): ImageDTO {
  return { id: i.id, url: i.imageUrl, alt: i.altText, colorId: i.colorId, isDefault: i.isDefault, width: i.width, height: i.height };
}

function toCard(p: CardRow, sale: ResolvedSale | undefined): ProductCardDTO {
  const colors = new Map<string, ColorDTO>();
  let total = 0;
  for (const v of p.variants) {
    total += Math.max(0, v.stockQuantity);
    if (v.color && !colors.has(v.color.id)) colors.set(v.color.id, v.color);
  }
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    titleAr: p.titleAr,
    ...priceWithSale(toAmount(p.price), sale),
    categorySlug: p.category.slug,
    image: p.images[0] ? toImage(p.images[0]) : null,
    hoverImage: p.images[1] ? toImage(p.images[1]) : null,
    colors: [...colors.values()],
    limited: total > 0 && total <= CUSTOMER_LOW_STOCK_THRESHOLD + 1,
    soldOut: total === 0,
  };
}

/** Maps rows to cards with their active sale prices applied (one extra query per batch). */
async function toCards(rows: CardRow[]): Promise<ProductCardDTO[]> {
  const sales = await loadActiveSales(rows);
  return rows.map((p) => toCard(p, sales.get(p.id)));
}

export async function queryCategories(): Promise<CategoryDTO[]> {
  return db.category.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, nameEn: true, nameAr: true, descriptionEn: true, descriptionAr: true },
  });
}

/** Colors and sizes that appear on at least one visible product (for listing filters). */
export async function queryFilterOptions(categorySlug?: string): Promise<{ colors: ColorDTO[]; sizes: SizeDTO[] }> {
  const variantWhere: Prisma.ProductVariantWhereInput = {
    isActive: true,
    product: { ...PUBLIC_PRODUCT_WHERE, ...(categorySlug ? { category: { slug: categorySlug } } : {}) },
  };
  const [colors, sizes] = await Promise.all([
    db.color.findMany({ where: { variants: { some: variantWhere } }, orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, nameAr: true, hexCode: true } }),
    db.size.findMany({ where: { variants: { some: variantWhere } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, sortOrder: true } }),
  ]);
  return { colors, sizes };
}

export async function queryProducts(query: CatalogQuery): Promise<Paginated<ProductCardDTO>> {
  // Color and size filters match products that have that exact combination in stock.
  const variantFilter: Prisma.ProductVariantWhereInput | null =
    query.color || query.size
      ? {
          isActive: true,
          stockQuantity: { gt: 0 },
          ...(query.color ? { colorId: query.color } : {}),
          ...(query.size ? { sizeId: query.size } : {}),
        }
      : null;
  const where: Prisma.ProductWhereInput = {
    ...PUBLIC_PRODUCT_WHERE,
    ...(query.category ? { category: { slug: query.category } } : {}),
    ...(variantFilter ? { variants: { some: variantFilter } } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: "insensitive" } },
            { titleAr: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === "price_asc" ? [{ price: "asc" }, { id: "asc" }] : query.sort === "price_desc" ? [{ price: "desc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "asc" }];

  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, orderBy, skip: (query.page - 1) * query.pageSize, take: query.pageSize, select: cardSelect }),
  ]);
  return { items: await toCards(rows), total, page: query.page, pageSize: query.pageSize, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) };
}

export async function queryFeaturedProducts(limit = 8): Promise<ProductCardDTO[]> {
  const featured = await db.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, isFeatured: true },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: cardSelect,
  });
  if (featured.length >= 4) return toCards(featured);
  // Fall back to the newest products so the section is never empty while any product is published.
  const newest = await db.product.findMany({
    where: { ...PUBLIC_PRODUCT_WHERE, id: { notIn: featured.map((f) => f.id) } },
    orderBy: { createdAt: "desc" },
    take: limit - featured.length,
    select: cardSelect,
  });
  return toCards([...featured, ...newest]);
}

export async function queryProductBySlug(slug: string): Promise<ProductDetailDTO | null> {
  const p = await db.product.findFirst({
    where: { ...PUBLIC_PRODUCT_WHERE, slug },
    select: {
      ...cardSelect,
      description: true,
      descriptionAr: true,
      hasColors: true,
      hasSizes: true,
      category: { select: { id: true, slug: true, nameEn: true, nameAr: true, descriptionEn: true, descriptionAr: true } },
      images: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, imageUrl: true, altText: true, colorId: true, isDefault: true, width: true, height: true },
      },
      variants: {
        where: { isActive: true },
        select: {
          id: true,
          colorId: true,
          sizeId: true,
          stockQuantity: true,
          color: { select: { id: true, nameEn: true, nameAr: true, hexCode: true } },
          size: { select: { id: true, name: true, sortOrder: true } },
        },
      },
    },
  });
  if (!p) return null;

  const sales = await loadActiveSales([p]);
  const card = toCard({ ...p, images: p.images.filter((i) => i.isDefault).concat(p.images).slice(0, 1) }, sales.get(p.id));
  const sizes = new Map<string, SizeDTO>();
  for (const v of p.variants) if (v.size) sizes.set(v.size.id, v.size);
  const variants: PublicVariantDTO[] = p.variants.map((v) => {
    const stock = Math.max(0, v.stockQuantity);
    return {
      id: v.id,
      colorId: v.colorId,
      sizeId: v.sizeId,
      available: stock > 0,
      maxQuantity: Math.min(stock, MAX_LINE_QUANTITY),
      lowStock: stock > 0 && stock <= CUSTOMER_LOW_STOCK_THRESHOLD ? stock : null,
    };
  });
  return {
    ...card,
    description: p.description,
    descriptionAr: p.descriptionAr,
    category: p.category,
    hasColors: p.hasColors,
    hasSizes: p.hasSizes,
    sizes: [...sizes.values()].sort((a, b) => a.sortOrder - b.sortOrder),
    images: p.images.map(toImage),
    variants,
  };
}

export async function queryProductSlugs() {
  return db.product.findMany({ where: PUBLIC_PRODUCT_WHERE, select: { slug: true, updatedAt: true } });
}

/** Cover image per category: the default image of the most recently updated visible product (featured first). */
export async function queryCategoryCovers(): Promise<Record<string, { url: string; alt: string | null } | null>> {
  const categories = await db.category.findMany({
    select: {
      slug: true,
      products: {
        where: { ...PUBLIC_PRODUCT_WHERE, images: { some: {} } },
        orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
        take: 1,
        select: { images: { orderBy: [{ isDefault: "desc" }, { sortOrder: "asc" }], take: 1, select: { imageUrl: true, altText: true } } },
      },
    },
  });
  return Object.fromEntries(
    categories.map((c) => {
      const img = c.products[0]?.images[0];
      return [c.slug, img ? { url: img.imageUrl, alt: img.altText } : null];
    }),
  );
}
