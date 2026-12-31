import { testDatabaseUrl } from "../helpers";
import bcrypt from "bcryptjs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const { db } = await import("@/lib/db");
const messages = await import("@/lib/messages");
const account = await import("@/lib/account");

type Person = { id: number; role: "TENANT" | "LANDLORD" | "ADMIN" };
let landlord: Person, ama: Person, esi: Person, propertyId: number;
const admin: Person = { id: 999_999, role: "ADMIN" };

async function wipe() {
  if (!testDatabaseUrl.endsWith("_test")) throw new Error("refusing to wipe");
  await db.thread.deleteMany();
  await db.property.deleteMany();
  await db.user.deleteMany();
}
async function user(phone: string, role: Person["role"]) {
  const u = await db.user.create({ data: { name: phone, phone, role, passwordHash: await bcrypt.hash("pass-word", 4) } });
  return { id: u.id, role };
}

beforeEach(async () => {
  await wipe();
  landlord = await user("0240000001", "LANDLORD");
  ama = await user("0240000002", "TENANT");
  esi = await user("0240000003", "TENANT");
  const p = await db.property.create({
    data: { landlordId: landlord.id, name: "P", area: "A", address: "Somewhere", description: "", rules: "", status: "PUBLISHED" },
  });
  propertyId = p.id;
});
afterAll(async () => {
  await wipe();
  await db.$disconnect();
});

describe("conversations", () => {
  it("hide contact details and say so", async () => {
    const first = await messages.start(ama, propertyId, "Call me on 0240 000 002 or a@b.com");
    expect(first.hidden).toBe(true);
    const thread = await messages.open(landlord, first.threadId);
    expect(thread.messages[0].body).toBe("Call me on [number hidden] or [email hidden]");
    expect((await messages.send(landlord, first.threadId, "Yes, one bed is free")).hidden).toBe(false);
  });

  it("are private to the two people, until reported", async () => {
    const { threadId } = await messages.start(ama, propertyId, "Hello");
    await expect(messages.open(esi, threadId)).rejects.toThrow(/allowed/);
    await expect(messages.send(esi, threadId, "Hi")).rejects.toThrow(/allowed/);
    await expect(messages.open(admin, threadId)).rejects.toThrow(/allowed/);
    await messages.report(ama, threadId, "Asked me to pay outside the site");
    expect((await messages.open(admin, threadId)).messages).toHaveLength(1);
    await expect(messages.send(admin, threadId, "Hi")).rejects.toThrow(/allowed/);
  });

  it("can only be started by a student, on a live listing", async () => {
    await expect(messages.start(landlord, propertyId, "Hi")).rejects.toThrow(/student/);
    await db.property.update({ where: { id: propertyId }, data: { status: "SUSPENDED" } });
    await expect(messages.start(ama, propertyId, "Hi")).rejects.toThrow(/not available/);
  });

  it("keep one thread per student and count unread", async () => {
    await messages.start(ama, propertyId, "One");
    const { threadId } = await messages.start(ama, propertyId, "Two");
    expect(await db.thread.count()).toBe(1);
    expect(await messages.unread(landlord.id)).toBe(2);
    await messages.open(landlord, threadId);
    expect(await messages.unread(landlord.id)).toBe(0);
    await expect(messages.send(ama, threadId, "   ")).rejects.toThrow();
  });

  it("stay after the landlord deletes their account", async () => {
    const { threadId } = await messages.start(ama, propertyId, "Hello");
    await messages.send(landlord, threadId, "Welcome");
    await account.deleteAccount(landlord.id, "pass-word");
    const thread = await messages.open(ama, threadId);
    expect(thread.messages.map((m) => m.sender.name)).toEqual(["0240000002", "Deleted user"]);
    await expect(messages.send(ama, threadId, "Still there?")).rejects.toThrow(/deleted/);
  });
});
