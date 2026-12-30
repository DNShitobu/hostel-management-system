import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "./db";
import { Refused } from "./listings";
import { normaliseLogin } from "./login";
import type { Viewer } from "./rules";

const COOKIE = "session";
const DAYS = 14;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

const registration = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  login: z
    .string()
    .trim()
    .max(150)
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || /^\+?[\d\s().-]{9,20}$/.test(v), "Enter a phone number or email address."),
  password: z.string().min(8, "Use at least 8 characters.").max(72),
  role: z.enum(["TENANT", "LANDLORD"]),
});

async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.session.create({ data: { tokenHash: hash(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
}

export async function register(input: unknown) {
  const { name, login, password, role } = registration.parse(input);
  const id = normaliseLogin(login);
  if (await db.user.findFirst({ where: id })) throw new Refused("An account already uses that phone or email.");
  const user = await db.user.create({ data: { name, ...id, role, passwordHash: await bcrypt.hash(password, 12) } });
  await startSession(user.id);
  return user.role;
}

export async function signIn(login: string, password: string) {
  const id = normaliseLogin(login.slice(0, 150));
  const key = Object.values(id)[0];
  const since = new Date(Date.now() - 15 * 60_000);
  if ((await db.loginAttempt.count({ where: { login: key, createdAt: { gte: since } } })) >= 5) {
    throw new Refused("Too many attempts. Try again in 15 minutes.");
  }
  const user = await db.user.findFirst({ where: { ...id, deletedAt: null } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    await db.loginAttempt.create({ data: { login: key } });
    throw new Refused("That phone or email and password do not match.");
  }
  await db.loginAttempt.deleteMany({ where: { login: key } });
  await startSession(user.id);
  return user.role;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<(NonNullable<Viewer> & { name: string }) | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hash(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date() || session.user.deletedAt) return null;
  return { id: session.user.id, role: session.user.role, name: session.user.name };
}

export async function requireUser() {
  return (await currentUser()) ?? redirect("/login");
}

export async function requireRole(role: "LANDLORD" | "ADMIN") {
  const user = await currentUser();
  if (user?.role !== role) redirect("/login");
  return user;
}
