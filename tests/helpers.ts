// Points Prisma at the test database. Import this before anything that uses the database.
import { readFileSync } from "node:fs";

const env = readFileSync(".env", "utf8");
export const testDatabaseUrl = /^TEST_DATABASE_URL="(.+)"$/m.exec(env)?.[1] ?? "";
if (!testDatabaseUrl.endsWith("_test")) throw new Error("TEST_DATABASE_URL must point at a _test database");
process.env.DATABASE_URL = testDatabaseUrl;
