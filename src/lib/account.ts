// Password reset and account deletion. Kept free of request code so it can be tested.
import { createHash, randomBytes, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { cancelUpcoming } from "./cancel";
import { db } from "./db";
import { Refused } from "./listings";
import { normaliseLogin } from "./login";
import { sendText } from "./notify";
import { removeUpload } from "./storage";

const MINUTES_15 = 15 * 60_000;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/** Says nothing about whether the account exists. */
export async function requestReset(login: string, send = sendText) {
  const id = normaliseLogin(login.slice(0, 150));
  const user = await db.user.findFirst({ where: { ...id, deletedAt: null } });
  if (!user) return;
  const recent = await db.passwordReset.count({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - MINUTES_15) } },
  });
  if (recent >= 3) return;
  const code = String(randomInt(100_000, 1_000_000));
  await db.passwordReset.create({
    data: { userId: user.id, codeHash: hash(code), expiresAt: new Date(Date.now() + MINUTES_15) },
  });
  send(Object.values(id)[0], `Your password reset code is ${code}. It expires in 15 minutes.`);
}

export async function resetPassword(login: string, code: string, password: string) {
  if (password.length < 8 || password.length > 72) throw new Refused("Use at least 8 characters.");
  const id = normaliseLogin(login.slice(0, 150));
  const wrong = () => new Refused("That code is wrong or has expired. Ask for a new one.");
  const user = await db.user.findFirst({ where: { ...id, deletedAt: null } });
  if (!user) throw wrong();
  const reset = await db.passwordReset.findFirst({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    orderBy: { id: "desc" },
  });
  if (!reset) throw wrong();
  // Count the try before comparing, so parallel guesses cannot exceed the limit.
  const counted = await db.passwordReset.updateMany({
    where: { id: reset.id, attempts: { lt: 5 } },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count || reset.codeHash !== hash(code.trim())) throw wrong();
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } }),
    db.passwordReset.deleteMany({ where: { userId: user.id } }),
    db.session.deleteMany({ where: { userId: user.id } }),
    db.loginAttempt.deleteMany({ where: { login: Object.values(id)[0] } }),
  ]);
}

/**
 * Removes personal details, properties and files. The bare user row stays so that
 * anything another person relies on still has an author ("Deleted user").
 */
export async function deleteAccount(userId: number, password: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new Refused("That password is not right.");
  }
  if (user.role === "ADMIN") throw new Refused("An administrator account cannot be deleted here.");
  const files = await db.storedFile.findMany({ where: { property: { landlordId: userId } } });
  const login = user.email ?? user.phone ?? "";
  // Tell the other side before the properties and contact details are gone.
  await cancelUpcoming({ OR: [{ studentId: userId }, { property: { landlordId: userId } }] });
  await db.$transaction([
    db.property.deleteMany({ where: { landlordId: userId } }),
    db.session.deleteMany({ where: { userId } }),
    db.passwordReset.deleteMany({ where: { userId } }),
    db.loginAttempt.deleteMany({ where: { login } }),
    db.user.update({
      where: { id: userId },
      data: {
        name: "Deleted user",
        email: null,
        phone: null,
        verifiedAt: null,
        deletedAt: new Date(),
        passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
      },
    }),
  ]);
  for (const file of files) await removeUpload(file.path);
}
