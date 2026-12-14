import { z } from "zod";

/** Validation messages are translation keys (see `validation.*` in locales) so the UI can localize them. */
export const id = z.string().min(1).max(64);
export const pageSchema = z.coerce.number().int().min(1).max(10_000).default(1);
export const pageSizeSchema = (max = 100, def = 20) => z.coerce.number().int().min(1).max(max).default(def);
export const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .optional()
    .transform((v) => (v ? v : undefined));
