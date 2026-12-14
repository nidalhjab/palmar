import axios, { AxiosError } from "axios";
import type { ApiErrorBody, ApiSuccessBody, ErrorCode } from "@/lib/errors";

/**
 * Browser HTTP client. Sends the double-submit CSRF token automatically:
 * axios copies the `palmar_csrf` cookie into the `x-csrf-token` header on same-origin requests.
 */
export const http = axios.create({
  baseURL: "/api",
  withCredentials: true,
  xsrfCookieName: "palmar_csrf",
  xsrfHeaderName: "x-csrf-token",
  withXSRFToken: (config) => !config.url?.startsWith("http"),
  timeout: 30_000,
});

export class ApiClientError extends Error {
  constructor(
    public readonly code: ErrorCode | "NETWORK",
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function toApiError(err: unknown): ApiClientError {
  if (err instanceof ApiClientError) return err;
  if (err instanceof AxiosError) {
    const body = err.response?.data as ApiErrorBody | undefined;
    if (body?.error) return new ApiClientError(body.error.code, body.error.message, err.response!.status, body.error.details);
    return new ApiClientError("NETWORK", err.message, err.response?.status ?? 0);
  }
  return new ApiClientError("INTERNAL_ERROR", "Unexpected error", 0);
}

/** Unwraps `{ ok, data }` responses and normalizes errors into ApiClientError. */
export async function request<T>(promise: Promise<{ data: ApiSuccessBody<T> }>): Promise<T> {
  try {
    const res = await promise;
    return res.data.data;
  } catch (err) {
    throw toApiError(err);
  }
}
