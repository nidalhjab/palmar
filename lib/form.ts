import type { T } from "@/lib/i18n/translate";

/**
 * TanStack Form field errors can be strings or Standard Schema issues ({ message }).
 * Messages are translation keys (validation.*); returns the translated first error, if the field was touched.
 */
export function fieldError(
  meta: { errors: unknown[]; isTouched: boolean; isBlurred?: boolean },
  t: T,
  submitted = false,
): string | null {
  if (!meta.isTouched && !submitted) return null;
  const first = meta.errors.find(Boolean);
  if (!first) return null;
  const message = typeof first === "string" ? first : typeof first === "object" && first && "message" in first ? String((first as { message: unknown }).message) : null;
  if (!message) return null;
  return message.startsWith("validation.") ? t(message) : message;
}

/** Maps API validation details ([{ path, message }]) to a field → message record. */
export function apiFieldErrors(details: unknown): Record<string, string> {
  if (!Array.isArray(details)) return {};
  const out: Record<string, string> = {};
  for (const d of details) if (d && typeof d === "object" && "path" in d && "message" in d) out[String(d.path)] ??= String(d.message);
  return out;
}
