import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { archiveProduct, createProduct, setProductFlags, updateProduct } from "@/server/services/product.service";
import { queryProductBySlug, queryProducts } from "@/server/services/catalog.queries";
import { catalogQuerySchema, productInputSchema } from "@/schemas/product";
import { createHoodie, errorCode, resetDb, seedBase, type Base } from "../helpers";

let base: Base;
beforeEach(async () => {
  await resetDb();
  base = await seedBase();
});

const catalog = (q: Record<string, unknown> = {}) => queryProducts(catalogQuerySchema.parse(q));

describe("product management", () => {
  it("creates a product with generated unique SKUs for every variant", async () => {
    const { variants } = await createHoodie(base, { slug: "classic" });
    expect(variants).toHaveLength(4);
    expect(new Set(variants.map((v) => v.sku)).size).toBe(4);
    for (const v of variants) expect(v.sku).toMatch(/^PLM-CLASSIC-/);
  });

  it("rejects a duplicate slug", async () => {
    await createHoodie(base, { slug: "dup" });
    expect(await errorCode(createHoodie(base, { slug: "dup" }))).toBe("DUPLICATE_SLUG");
  });

  it("rejects image URLs that did not come from our storage", async () => {
    const input = productInputSchema.parse({
      title: "Bad image",
      slug: "bad-image",
      description: "Image from an arbitrary host.",
      categoryId: base.categories.pajamas.id,
      price: 50,
      isPublished: true,
      hasColors: false,
      hasSizes: false,
      variants: [{ colorId: null, sizeId: null, stockQuantity: 1 }],
      images: [{ imageUrl: "https://evil.example.com/x.jpg", colorId: null, isDefault: true }],
    });
    expect(await errorCode(createProduct(input))).toBe("INVALID_IMAGE");
  });

  it("supports products without options as a single inventory record", async () => {
    const input = productInputSchema.parse({
      title: "Robe",
      slug: "robe",
      description: "One size, one color, one stock number.",
      categoryId: base.categories.pajamas.id,
      price: 120,
      isPublished: true,
      hasColors: false,
      hasSizes: false,
      variants: [{ colorId: null, sizeId: null, stockQuantity: 4 }],
      images: [{ imageUrl: "/placeholders/garment.svg", colorId: null, isDefault: true }],
    });
    const p = await createProduct(input);
    const variants = await db.productVariant.findMany({ where: { productId: p!.id } });
    expect(variants).toHaveLength(1);
    expect(variants[0]).toMatchObject({ colorId: null, sizeId: null, stockQuantity: 4 });
  });

  it("updates variants without losing existing ones and deactivates removed ones", async () => {
    const { product, variant } = await createHoodie(base, { slug: "editable" });
    const keep = variant("Black", "S");
    const input = productInputSchema.parse({
      title: "Edited Hoodie",
      slug: "editable",
      description: "Now only black, size S.",
      categoryId: base.categories.hoodies.id,
      price: 199.5,
      isPublished: true,
      hasColors: true,
      hasSizes: true,
      variants: [{ colorId: base.colors.black.id, sizeId: base.sizes.s.id, stockQuantity: 9, sku: keep.sku }],
      images: [{ imageUrl: "/placeholders/garment.svg", colorId: base.colors.black.id, isDefault: true }],
    });
    await updateProduct(product.id, input);
    const after = await db.productVariant.findMany({ where: { productId: product.id } });
    expect(after.find((v) => v.id === keep.id)).toMatchObject({ isActive: true, stockQuantity: 9 });
    expect(after.filter((v) => v.isActive)).toHaveLength(1);
    const detail = await queryProductBySlug("editable");
    expect(detail?.price).toBe(199.5);
    expect(detail?.variants).toHaveLength(1);
  });

  it("hides unpublished and archived products from the storefront", async () => {
    const { product } = await createHoodie(base, { slug: "visible" });
    expect((await catalog()).total).toBe(1);

    await setProductFlags(product.id, { isPublished: false });
    expect((await catalog()).total).toBe(0);
    expect(await queryProductBySlug("visible")).toBeNull();

    await setProductFlags(product.id, { isPublished: true });
    await archiveProduct(product.id);
    expect((await catalog()).total).toBe(0);
    const archived = await db.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(archived.isDeleted).toBe(true);
    // The slug is released for reuse.
    await createHoodie(base, { slug: "visible" });
    expect((await catalog()).total).toBe(1);
  });
});

describe("storefront filtering", () => {
  it("combines color and size: only products with that exact combination in stock match", async () => {
    const { variant } = await createHoodie(base, { slug: "filter-a" });
    await db.productVariant.update({ where: { id: variant("Black", "M").id }, data: { stockQuantity: 0 } });
    const black = base.colors.black.id;
    const beige = base.colors.beige.id;
    const m = base.sizes.m.id;

    expect((await catalog({ color: black, size: m })).total).toBe(0); // Black/M is sold out
    expect((await catalog({ color: beige, size: m })).total).toBe(1);
    expect((await catalog({ color: black })).total).toBe(1); // Black/S is still in stock
    expect((await catalog({ size: base.sizes.l.id })).total).toBe(0); // no L at all
  });

  it("filters by category and search, and reports low stock on the product page", async () => {
    const { variant } = await createHoodie(base, { slug: "filter-b" });
    await db.productVariant.update({ where: { id: variant("Beige", "S").id }, data: { stockQuantity: 2 } });
    expect((await catalog({ category: "hoodies" })).total).toBe(1);
    expect((await catalog({ category: "pajamas" })).total).toBe(0);
    expect((await catalog({ q: "test hood" })).total).toBe(1);
    expect((await catalog({ q: "nothing-like-this" })).total).toBe(0);

    const detail = await queryProductBySlug("filter-b");
    const low = detail!.variants.find((v) => v.id === variant("Beige", "S").id)!;
    expect(low).toMatchObject({ available: true, lowStock: 2, maxQuantity: 2 });
    const plenty = detail!.variants.find((v) => v.id === variant("Black", "S").id)!;
    expect(plenty.lowStock).toBeNull();
  });
});
