import "server-only";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { AppError, type ApiErrorBody, type ApiSuccessBody } from "@/lib/errors";
import { Prisma } from "@/generated/prisma/client";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccessBody<T>>({ ok: true, data }, init);
}

function errorResponse(err: AppError) {
  return NextResponse.json<ApiErrorBody>(
    { ok: false, error: { code: err.code, message: err.message, details: err.details } },
    { status: err.status },
  );
}

/** Maps any thrown value to a safe API response. Internal details are logged, never returned. */
export function toErrorResponse(err: unknown) {
  if (err instanceof AppError) return errorResponse(err);
  if (err instanceof ZodError) {
    return errorResponse(
      new AppError("VALIDATION_ERROR", "Invalid request", 422, err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))),
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return errorResponse(new AppError("NOT_FOUND", "Resource not found", 404));
    if (err.code === "P2002") return errorResponse(new AppError("CONFLICT", "A record with these values already exists", 409));
  }
  console.error("[api] unexpected error", err);
  return errorResponse(new AppError("INTERNAL_ERROR", "Something went wrong", 500));
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler with consistent error handling. */
export function handle<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      // Let Next.js control-flow signals through (e.g. "this handler reads the request, don't prerender it").
      unstable_rethrow(err);
      return toErrorResponse(err);
    }
  };
}

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON", 400);
  }
  return schema.parse(body);
}

export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  return schema.parse(params);
}

export function clientIp(req: Request) {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}
