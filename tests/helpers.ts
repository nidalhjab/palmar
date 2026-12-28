import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { createProduct } from "@/server/services/product.service";
import { productInputSchema } from "@/schemas/product";
import { createOrder } from "@/server/services/order.service";

const TABLES = [
  "Sale",
  "OrderStatusHistory",
  "OrderItem",
  "Order",
  "ProductImage",
  "ProductVariant",
  "Product",
  "Category",
  "Color",
  "Size",
  "AdminSession",
  "LoginAttempt",
  "Admin",
];

/** Schema the tests write to. Refuses to run against `public` (the real store data). */
export function testSchema() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("TEST_DATABASE_URL is not set — see README › Tests");
  const schema = new URL(raw).searchParams.get("schema");
  if (!schema || schema === "public" || !/^[a-z_][a-z0-9_]*$/i.test(schema)) {
    throw new Error(`Refusing to run integration tests against schema "${schema ?? "public"}". Use a dedicated test schema.`);
  }
  return schema;
}

export async function resetDb() {
  const schema = testSchema();
  const list = TABLES.map((t) => `"${schema}"."${t}"`).join(", ");
  await db.$executeRaw(Prisma.raw(`TRUNCATE ${list} CASCADE`));
}

export async function seedBase() {
  const [hoodies, pajamas] = await Promise.all([
    db.category.create({ data: { slug: "hoodies", nameEn: "Unisex Hoodies", nameAr: "هوديز", sortOrder: 1 } }),
    db.category.create({ data: { slug: "pajamas", nameEn: "Women's Pajamas", nameAr: "بيجامات", sortOrder: 2 } }),
  ]);
  const [black, beige] = await Promise.all([
    db.color.create({ data: { nameEn: "Black", nameAr: "أسود", hexCode: "#111111" } }),
    db.color.create({ data: { nameEn: "Beige", nameAr: "بيج", hexCode: "#D9C7A7" } }),
  ]);
  const [s, m, l] = await Promise.all([
    db.size.create({ data: { name: "S", sortOrder: 10 } }),
    db.size.create({ data: { name: "M", sortOrder: 20 } }),
    db.size.create({ data: { name: "L", sortOrder: 30 } }),
  ]);
  return { categories: { hoodies, pajamas }, colors: { black, beige }, sizes: { s, m, l } };
}
export type Base = Awaited<ReturnType<typeof seedBase>>;

export async function createAdmin(username = "admin", password = "Palmar@Admin", mustChangePassword = true) {
  return db.admin.create({ data: { username, passwordHash: await hashPassword(password), mustChangePassword } });
}

/** A published hoodie with Black/Beige × S/M variants (stock per variant configurable). */
export async function createHoodie(base: Base, opts: { slug?: string; price?: number; stock?: number; published?: boolean } = {}) {
  const { black, beige } = base.colors;
  const { s, m } = base.sizes;
  const stock = opts.stock ?? 5;
  const input = productInputSchema.parse({
    title: "Test Hoodie",
    slug: opts.slug ?? `hoodie-${randomUUID().slice(0, 8)}`,
    description: "A hoodie used by the automated tests.",
    categoryId: base.categories.hoodies.id,
    price: opts.price ?? 180,
    isPublished: opts.published ?? true,
    hasColors: true,
    hasSizes: true,
    variants: [black, beige].flatMap((c) => [s, m].map((z) => ({ colorId: c.id, sizeId: z.id, stockQuantity: stock }))),
    images: [
      { imageUrl: "/placeholders/garment.svg", colorId: black.id, isDefault: true },
      { imageUrl: "/placeholders/garment.svg", colorId: beige.id, isDefault: false },
    ],
  });
  const product = await createProduct(input);
  const variants = await db.productVariant.findMany({ where: { productId: product!.id }, include: { color: true, size: true } });
  const variant = (color: "Black" | "Beige", size: "S" | "M") => variants.find((v) => v.color?.nameEn === color && v.size?.name === size)!;
  return { product: product!, variants, variant };
}

export const customer = { customerName: "Test Customer", customerPhone: "0599123456", customerAddress: "Test City, Main Street 1" };

export function placeOrder(items: { variantId: string; quantity: number }[], idempotencyKey: string = randomUUID()) {
  return createOrder({ ...customer, items, idempotencyKey, locale: "en" });
}

export async function stockOf(variantId: string) {
  return (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stockQuantity;
}

/** Captures the AppError code of a rejected promise. */
export async function errorCode(p: Promise<unknown>) {
  try {
    await p;
  } catch (err) {
    return (err as { code?: string }).code ?? "UNKNOWN";
  }
  return null;
}
