// Empties the test database and creates the one administrator the tests need.
import { rmSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

export default async function setup() {
  if (!process.env.DATABASE_URL?.endsWith("_test")) throw new Error("refusing to wipe a non-test database");
  rmSync("test-output/messages.log", { force: true });
  rmSync("test-output/storage", { recursive: true, force: true });
  const db = new PrismaClient();
  await db.thread.deleteMany();
  await db.property.deleteMany();
  await db.loginAttempt.deleteMany();
  await db.user.deleteMany();
  await db.user.create({
    data: { name: "Admin", email: "admin@example.test", role: "ADMIN", passwordHash: await bcrypt.hash("local-test-only", 4) },
  });
  await db.$disconnect();
}
