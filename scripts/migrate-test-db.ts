/**
 * Applies the Prisma migrations to the isolated test schema (TEST_DATABASE_URL, e.g. ...?schema=palmar_test).
 * Run: npm run test:db:migrate
 */
import "dotenv/config";
import { execSync } from "node:child_process";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set");
const schema = new URL(url).searchParams.get("schema");
if (!schema || schema === "public") throw new Error("TEST_DATABASE_URL must point to a dedicated schema (?schema=palmar_test)");

execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, PRISMA_MIGRATE_URL: url } });
