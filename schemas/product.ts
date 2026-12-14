import { z } from "zod";
import { id, optionalTrimmed, pageSchema, pageSizeSchema } from "./common";

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SKU_REGEX = /^[A-Z0-9][A-Z0-9-]{1,39}$/;
export const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export const variantInputSchema = z.object({
  colorId: id.nullable(),
  sizeId: id.nullable(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SKU_REGEX, "validation.sku")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  stockQuantity: z.number().int("validation.stock").min(0, "validation.stock").max(100_000, "validation.stock"),
});
export type VariantInput = z.infer<typeof variantInputSchema>;

export const imageInputSchema = z.object({
  id: id.optional(),
  imageUrl: z.string().min(1).max(1000),
  storageKey: z.string().max(300).nullable().optional(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  altText: z.string().trim().max(200).nullable().optional(),
  colorId: id.nullable(),
  isDefault: z.boolean(),
});
export type ImageInput = z.infer<typeof imageInputSchema>;

export const productInputSchema = z
  .object({
    title: z.string().trim().min(2, "validation.titleMin").max(120, "validation.tooLong"),
    titleAr: z.string().trim().max(120, "validation.tooLong").optional().default(""),
    slug: z.string().trim().toLowerCase().min(2, "validation.slug").max(120, "validation.tooLong").regex(SLUG_REGEX, "validation.slug"),
    description: z.string().trim().min(10, "validation.descriptionMin").max(5000, "validation.tooLong"),
    descriptionAr: z.string().trim().max(5000, "validation.tooLong").optional().default(""),
    categoryId: id,
    price: z
      .number({ message: "validation.price" })
      .min(0, "validation.price")
      .max(100_000, "validation.price")
      .refine((v) => Number.isFinite(v) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "validation.price"),
    isPublished: z.boolean(),
    isFeatured: z.boolean().default(false),
    hasColors: z.boolean(),
    hasSizes: z.boolean(),
    variants: z.array(variantInputSchema).min(1, "validation.variantsRequired").max(200),
    /** Images in display order (sortOrder = index). */
    images: z.array(imageInputSchema).max(60),
  })
  .superRefine((p, ctx) => {
    const seen = new Set<string>();
    p.variants.forEach((v, i) => {
      if (p.hasColors !== (v.colorId !== null) || p.hasSizes !== (v.sizeId !== null)) {
        ctx.addIssue({ code: "custom", path: ["variants", i], message: "validation.variantDimensions" });
      }
      const key = `${v.colorId ?? "-"}:${v.sizeId ?? "-"}`;
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["variants", i], message: "validation.duplicateVariant" });
      seen.add(key);
    });
    if (!p.hasColors && !p.hasSizes && p.variants.length !== 1) {
      ctx.addIssue({ code: "custom", path: ["variants"], message: "validation.singleInventory" });
    }

    const skus = p.variants.map((v) => v.sku).filter(Boolean);
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "validation.duplicateSku" });

    if (p.images.length === 0) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "validation.imageRequired" });
    }
    const variantColors = new Set(p.variants.map((v) => v.colorId).filter((c): c is string => c !== null));
    if (p.hasColors) {
      for (const colorId of variantColors) {
        if (!p.images.some((img) => img.colorId === colorId)) {
          ctx.addIssue({ code: "custom", path: ["images"], message: "validation.colorImageRequired", params: { colorId } });
        }
      }
    }
    p.images.forEach((img, i) => {
      if (img.colorId && !variantColors.has(img.colorId)) {
        ctx.addIssue({ code: "custom", path: ["images", i], message: "validation.imageColor" });
      }
    });
    if (p.images.filter((i) => i.isDefault).length > 1) {
      ctx.addIssue({ code: "custom", path: ["images"], message: "validation.singleDefault" });
    }
  });
export type ProductInput = z.infer<typeof productInputSchema>;

export const productPatchSchema = z.object({
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

export const catalogQuerySchema = z.object({
  category: z.string().max(40).optional(),
  color: z.string().max(64).optional(),
  size: z.string().max(64).optional(),
  q: optionalTrimmed(100),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  page: pageSchema,
  pageSize: pageSizeSchema(48, 12),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

export const adminProductListQuerySchema = z.object({
  q: optionalTrimmed(100),
  categoryId: id.optional(),
  status: z.enum(["all", "published", "hidden"]).default("all"),
  page: pageSchema,
  pageSize: pageSizeSchema(100, 20),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

export const inventoryListQuerySchema = z.object({
  q: optionalTrimmed(100),
  categoryId: id.optional(),
  stock: z.enum(["all", "low", "out"]).default("all"),
  page: pageSchema,
  pageSize: pageSizeSchema(200, 50),
});
export type InventoryListQuery = z.infer<typeof inventoryListQuerySchema>;

export const inventoryUpdateSchema = z.union([
  z.object({ stockQuantity: z.number().int().min(0, "validation.stock").max(100_000, "validation.stock") }),
  z.object({ adjustBy: z.number().int().min(-100_000).max(100_000) }),
]);

export const colorInputSchema = z.object({
  nameEn: z.string().trim().min(1, "validation.required").max(40),
  nameAr: z.string().trim().min(1, "validation.required").max(40),
  hexCode: z.string().regex(HEX_REGEX, "validation.hex"),
});

export const sizeInputSchema = z.object({
  name: z.string().trim().toUpperCase().min(1, "validation.required").max(12),
});
