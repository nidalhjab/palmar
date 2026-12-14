import { z } from "zod";
import { LOCALES } from "@/lib/i18n/config";
import { id, optionalTrimmed, pageSchema, pageSizeSchema } from "./common";
import { ORDER_STATUSES } from "@/lib/orders/status";

import { MAX_LINE_QUANTITY } from "@/lib/inventory";
export { MAX_LINE_QUANTITY };
export const MAX_CART_LINES = 30;

/** Exactly 10 digits starting with 05, digits only — e.g. 0591234567. */
export const PHONE_REGEX = /^05\d{8}$/;

export const customerNameSchema = z.string().trim().min(2, "validation.nameMin").max(100, "validation.tooLong");
export const customerPhoneSchema = z.string().trim().regex(PHONE_REGEX, "validation.phone");
export const customerAddressSchema = z.string().trim().min(5, "validation.addressMin").max(500, "validation.tooLong");

export const cartLineSchema = z.object({
  variantId: id,
  quantity: z.number().int("validation.quantity").min(1, "validation.quantity").max(MAX_LINE_QUANTITY, "validation.quantity"),
});

export const cartValidationSchema = z.object({
  items: z.array(cartLineSchema).max(MAX_CART_LINES),
});
export type CartValidationInput = z.infer<typeof cartValidationSchema>;

export const createOrderSchema = z.object({
  customerName: customerNameSchema,
  customerPhone: customerPhoneSchema,
  customerAddress: customerAddressSchema,
  items: z.array(cartLineSchema).min(1, "validation.cartEmpty").max(MAX_CART_LINES),
  idempotencyKey: z.string().uuid(),
  locale: z.enum(LOCALES).default("en"),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const orderListQuerySchema = z.object({
  page: pageSchema,
  pageSize: pageSizeSchema(100, 20),
  status: z.enum(ORDER_STATUSES).optional(),
  q: optionalTrimmed(100),
  from: dateOnly,
  to: dateOnly,
  sort: z.enum(["createdAt_desc", "createdAt_asc", "subtotal_desc", "subtotal_asc"]).default("createdAt_desc"),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const orderActionSchema = z.object({ note: optionalTrimmed(500) });
