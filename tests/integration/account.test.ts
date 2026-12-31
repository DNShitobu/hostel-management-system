import { testDatabaseUrl } from "../helpers";
import bcrypt from "bcryptjs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const { db } = await import("@/lib/db");
const account = await import("@/lib/account");
const listings = await import("@/lib/listings");

const admin = { id: 999_999, role: "ADMIN" as const };
let landlord: { id: number; role: "LANDLORD" };

async function wipe() {
  if (!testDatabaseUrl.endsWith("_test")) throw new Error("refusing to wipe");
  await db.thread.deleteMany();
  await db.property.deleteMany();
  await db.loginAttempt.deleteMany();
  await db.user.deleteMany();
}

beforeEach(async () => {
  await wipe();
  const user = await db.user.create({
    data: { name: "Owner", phone: "0240000001", role: "LANDLORD", passwordHash: await bcrypt.hash("old-password", 4) },
  });
  landlord = { id: user.id, role: "LANDLORD" };
});
afterAll(async () => {
  await wipe();
  await db.$disconnect();
});

async function property(status: "PUBLISHED" | "SUSPENDED" | "DRAFT") {
  const p = await db.property.create({
    data: { landlordId: landlord.id, name: "P", area: "A", address: "Somewhere 1", description: "", rules: "", status },
  });
  const file = (kind: "PHOTO" | "ID_DOCUMENT" | "OWNERSHIP") =>
    db.storedFile.create({ data: { propertyId: p.id, kind, path: "missing.webp", mimeType: "image/webp" } });
  return { id: p.id, photo: await file("PHOTO"), idDoc: await file("ID_DOCUMENT"), proof: await file("OWNERSHIP") };
}

describe("password reset", () => {
  const codeFor = async (login: string) => {
    let code = "";
    await account.requestReset(login, (_, message) => (code = /\d{6}/.exec(message)![0]));
    return code;
  };

  it("changes the password once, with the right code", async () => {
    const code = await codeFor("+233 24 000 0001");
    await account.resetPassword("0240000001", code, "new-password");
    const user = await db.user.findUniqueOrThrow({ where: { id: landlord.id } });
    expect(await bcrypt.compare("new-password", user.passwordHash)).toBe(true);
    await expect(account.resetPassword("0240000001", code, "another-one")).rejects.toThrow(/wrong or has expired/);
  });

  it("stops after five wrong codes", async () => {
    const code = await codeFor("0240000001");
    const bad = code === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) await expect(account.resetPassword("0240000001", bad, "new-password")).rejects.toThrow();
    await expect(account.resetPassword("0240000001", code, "new-password")).rejects.toThrow();
  });

  it("sends nothing for an unknown account and limits repeats", async () => {
    expect(await codeFor("nobody@example.test")).toBe("");
    for (let i = 0; i < 3; i++) await codeFor("0240000001");
    expect(await codeFor("0240000001")).toBe("");
  });
});

describe("removing files", () => {
  it("keeps the last document of a published listing", async () => {
    const p = await property("PUBLISHED");
    await expect(listings.removeFile(landlord, p.idDoc.id)).rejects.toThrow(/replacement/);
    await listings.removeFile(landlord, p.photo.id);
    expect(await db.storedFile.count()).toBe(2);
  });
  it("allows it on a draft, but only by the owner", async () => {
    const p = await property("DRAFT");
    await expect(listings.removeFile({ id: landlord.id + 1, role: "LANDLORD" }, p.idDoc.id)).rejects.toThrow(/allowed/);
    await listings.removeFile(landlord, p.idDoc.id);
  });
});

describe("lifting a suspension", () => {
  it("is for admins and returns the listing to review", async () => {
    const p = await property("SUSPENDED");
    await expect(listings.liftSuspension(landlord, p.id)).rejects.toThrow(/allowed/);
    await listings.liftSuspension(admin, p.id);
    expect((await db.property.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("PENDING");
  });
});

describe("deleting an account", () => {
  it("needs the password, then removes details, properties and sign-in", async () => {
    await property("PUBLISHED");
    await expect(account.deleteAccount(landlord.id, "guess")).rejects.toThrow(/password/);
    await account.deleteAccount(landlord.id, "old-password");
    const user = await db.user.findUniqueOrThrow({ where: { id: landlord.id } });
    expect([user.name, user.phone, user.email]).toEqual(["Deleted user", null, null]);
    expect(await db.property.count()).toBe(0);
    expect(await db.storedFile.count()).toBe(0);
  });
});
