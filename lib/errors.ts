/** Error codes shared by the API and the client (each has a translation under `errors.<code>`). */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "CSRF_FAILED",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "INVALID_CREDENTIALS",
  "INVALID_TRANSITION",
  "INSUFFICIENT_STOCK",
  "PRODUCT_UNAVAILABLE",
  "DUPLICATE_SLUG",
  "DUPLICATE_SKU",
  "DUPLICATE_VARIANT",
  "INVALID_IMAGE",
  "STORAGE_ERROR",
  "CART_EMPTY",
  "INTERNAL_ERROR",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiErrorBody = {
  ok: false;
  error: { code: ErrorCode; message: string; details?: unknown };
};

export type ApiSuccessBody<T> = { ok: true; data: T };

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what = "Resource") => new AppError("NOT_FOUND", `${what} not found`, 404);
