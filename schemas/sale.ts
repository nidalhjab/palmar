import { z } from "zod";
import { id, optionalTrimmed, pageSchema, pageSizeSchema } from "./common";
import { MAX_PERCENT_OFF, MIN_PERCENT_OFF } from "@/lib/pricing";

const DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const day = z.string().regex(DAY_REGEX, "validation.date");

/**
 * Dates are calendar days in the store's timezone. The sale starts at the beginning of `startDate`
 * and runs through the whole of `endDate`; no `endDate` means it runs until an admin ends it.
 */
export const saleInputSchema = z
  .object({
    name: optionalTrimmed(80),
    scope: z.enum(["PRODUCT", "CATEGORY"]),
    targetId: id,
    percentOff: z
      .number({ message: "validation.percentOff" })
      .int("validation.percentOff")
      .min(MIN_PERCENT_OFF, "validation.percentOff")
      .max(MAX_PERCENT_OFF, "validation.percentOff"),
    startDate: day,
    endDate: day.nullable(),
  })
  .superRefine((s, ctx) => {
    if (s.endDate && s.endDate < s.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "validation.saleEndBeforeStart" });
  });
export type SaleInput = z.infer<typeof saleInputSchema>;

export const saleListQuerySchema = z.object({
  status: z.enum(["all", "active", "scheduled", "ended"]).default("all"),
  q: optionalTrimmed(100),
  page: pageSchema,
  pageSize: pageSizeSchema(100, 20),
});
export type SaleListQuery = z.infer<typeof saleListQuerySchema>;
