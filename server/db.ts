import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

function parseUrl(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const schema = url.searchParams.get("schema") ?? "public";
  if (!/^[a-z_][a-z0-9_]*$/i.test(schema)) throw new Error("Invalid database schema name");
  url.searchParams.delete("schema");
  // pg treats sslmode=require as verify-full today; state it explicitly to keep that behaviour.
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  return { connectionString: url.toString(), schema };
}

/**
 * Builds a Prisma client from a PostgreSQL URL. A `schema` query parameter
 * (used for the test database) is translated into the adapter's schema option.
 */
export function createPrismaClient(databaseUrl: string) {
  const { connectionString, schema } = parseUrl(databaseUrl);
  const adapter = new PrismaPg({ connectionString, max: 10 }, { schema });
  return new PrismaClient({ adapter });
}

function getDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createPrismaClient> };

export const db = globalForPrisma.prisma ?? createPrismaClient(getDatabaseUrl());
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Schema-qualified table identifier for the few raw SQL statements (row locks, conditional stock updates). */
export function table(name: "Order" | "ProductVariant") {
  return Prisma.raw(`"${parseUrl(getDatabaseUrl()).schema}"."${name}"`);
}

export type Db = typeof db;
export type Tx = Prisma.TransactionClient;
