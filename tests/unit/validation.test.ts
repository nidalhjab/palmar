import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createOrderSchema, customerPhoneSchema } from "@/schemas/order";
import { changePasswordSchema } from "@/schemas/auth";
import { productInputSchema } from "@/schemas/product";

describe("customer phone", () => {
  it.each(["0599123456", "0500000000", " 0567890123 "])("accepts %s", (phone) => {
    expect(customerPhoneSchema.safeParse(phone).success).toBe(true);
  });
  it.each([
    ["too short", "059912345"],
    ["too long", "05991234567"],
    ["wrong prefix", "0699123456"],
    ["letters", "05991234ab"],
    ["international format", "+970599123456"],
    ["spaces inside", "0599 123 456"],
    ["dashes", "0599-123-456"],
    ["empty", ""],
  ])("rejects %s", (_label, phone) => {
    expect(customerPhoneSchema.safeParse(phone).success).toBe(false);
  });
});

describe("order request payload", () => {
  const base = {
    customerName: "Lina",
    customerPhone: "0599123456",
    customerAddress: "Ramallah, Main St 4",
    items: [{ variantId: "cmabc123", quantity: 1 }],
    idempotencyKey: randomUUID(),
  };
  it("accepts a valid request and ignores client-sent prices", () => {
    const parsed = createOrderSchema.parse({ ...base, items: [{ ...base.items[0], price: 1 }], subtotal: 1, status: "DONE" });
    expect(parsed.items[0]).not.toHaveProperty("price");
    expect(parsed).not.toHaveProperty("subtotal");
    expect(parsed).not.toHaveProperty("status");
  });
  it("rejects an empty cart, zero quantities and a missing idempotency key", () => {
    expect(createOrderSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...base, items: [{ variantId: "cmabc123", quantity: 0 }] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...base, idempotencyKey: "abc" }).success).toBe(false);
  });
});

describe("password change", () => {
  it("requires length, mixed case, a digit and a matching confirmation", () => {
    const ok = { currentPassword: "Palmar@Admin", newPassword: "Stronger123", confirmPassword: "Stronger123" };
    expect(changePasswordSchema.safeParse(ok).success).toBe(true);
    expect(changePasswordSchema.safeParse({ ...ok, newPassword: "short1A", confirmPassword: "short1A" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...ok, newPassword: "alllowercase1", confirmPassword: "alllowercase1" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...ok, confirmPassword: "Different123" }).success).toBe(false);
  });
});

describe("product input rules", () => {
  const product = {
    title: "Hoodie",
    slug: "hoodie",
    description: "Ten characters at least.",
    categoryId: "cat1",
    price: 100,
    isPublished: true,
    hasColors: true,
    hasSizes: true,
    variants: [{ colorId: "c1", sizeId: "s1", stockQuantity: 2 }],
    images: [{ imageUrl: "/placeholders/garment.svg", colorId: "c1", isDefault: true }],
  };
  const issues = (input: unknown) => {
    const r = productInputSchema.safeParse(input);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  it("accepts a valid product", () => expect(issues(product)).toEqual([]));
  it("rejects duplicate color/size combinations", () => {
    expect(issues({ ...product, variants: [product.variants[0], { ...product.variants[0], stockQuantity: 1 }] })).toContain("validation.duplicateVariant");
  });
  it("rejects negative stock", () => {
    expect(issues({ ...product, variants: [{ ...product.variants[0], stockQuantity: -1 }] })).toContain("validation.stock");
  });
  it("requires an image for each variant color", () => {
    expect(issues({ ...product, images: [{ ...product.images[0], colorId: null }] })).toContain("validation.colorImageRequired");
  });
  it("requires variants to match the enabled options", () => {
    expect(issues({ ...product, hasSizes: false })).toContain("validation.variantDimensions");
  });
  it("allows exactly one inventory record when there are no options", () => {
    const plain = { ...product, hasColors: false, hasSizes: false, images: [{ ...product.images[0], colorId: null }] };
    expect(issues({ ...plain, variants: [{ colorId: null, sizeId: null, stockQuantity: 3 }] })).toEqual([]);
    expect(
      issues({ ...plain, variants: [{ colorId: null, sizeId: null, stockQuantity: 3 }, { colorId: null, sizeId: null, stockQuantity: 1 }] }),
    ).toContain("validation.singleInventory");
  });
  it("rejects more than one default image and invalid prices", () => {
    expect(issues({ ...product, images: [product.images[0], product.images[0]] })).toContain("validation.singleDefault");
    expect(issues({ ...product, price: 10.005 })).toContain("validation.price");
    expect(issues({ ...product, price: -1 })).toContain("validation.price");
  });
});
