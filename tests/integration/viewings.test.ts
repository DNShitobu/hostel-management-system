import { testDatabaseUrl } from "../helpers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const { db } = await import("@/lib/db");
const viewings = await import("@/lib/viewings");
const listings = await import("@/lib/listings");

type Person = { id: number; role: "TENANT" | "LANDLORD" | "ADMIN" };
let landlord: Person, ama: Person, esi: Person, propertyId: number, slotId: number;

async function wipe() {
  if (!testDatabaseUrl.endsWith("_test")) throw new Error("refusing to wipe");
  await db.thread.deleteMany();
  await db.property.deleteMany();
  await db.user.deleteMany();
}
async function user(phone: string, role: Person["role"], termsAccepted = true) {
  const u = await db.user.create({
    data: { name: phone, phone, role, passwordHash: "x", termsAcceptedAt: termsAccepted ? new Date() : null },
  });
  return { id: u.id, role };
}
const soon = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString().slice(0, 16);

beforeEach(async () => {
  await wipe();
  landlord = await user("0240000001", "LANDLORD");
  ama = await user("0240000002", "TENANT");
  esi = await user("0240000003", "TENANT");
  const p = await db.property.create({
    data: {
      landlordId: landlord.id, name: "P", area: "A", address: "9 Secret Close", description: "", rules: "",
      latitude: 5.651234, longitude: -0.187654, status: "PUBLISHED",
    },
  });
  propertyId = p.id;
  await viewings.addSlot(landlord, propertyId, soon(48));
  slotId = (await db.viewingSlot.findFirstOrThrow()).id;
});
afterAll(async () => {
  await wipe();
  await db.$disconnect();
});

const latest = () => db.viewing.findFirstOrThrow({ orderBy: { id: "desc" }, include: { slot: true } });

describe("viewing times", () => {
  it("need accepted terms, a future time and the owner", async () => {
    const other = await user("0240000009", "LANDLORD", false);
    await expect(viewings.addSlot(other, propertyId, soon(50))).rejects.toThrow(/allowed/);
    await expect(viewings.addSlot(landlord, propertyId, soon(-1))).rejects.toThrow(/future/);
    await expect(viewings.addSlot(landlord, propertyId, "soon")).rejects.toThrow(/future/);
    await db.user.update({ where: { id: landlord.id }, data: { termsAcceptedAt: null } });
    await expect(viewings.addSlot(landlord, propertyId, soon(50))).rejects.toThrow(/terms/);
  });

  it("can be booked by only one of two students at once", async () => {
    const results = await Promise.allSettled([viewings.request(ama, slotId), viewings.request(esi, slotId)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.viewing.count()).toBe(1);
  });

  it("give one student only one viewing, even with two taps at once", async () => {
    await viewings.addSlot(landlord, propertyId, soon(72));
    const slots = await db.viewingSlot.findMany();
    await Promise.allSettled(slots.map((s) => viewings.request(ama, s.id)));
    expect(await db.viewing.count()).toBe(1);
  });

  it("are for tenants, once per property", async () => {
    await expect(viewings.request(landlord, slotId)).rejects.toThrow(/student/);
    await viewings.request(ama, slotId);
    await viewings.addSlot(landlord, propertyId, soon(72));
    const second = await db.viewingSlot.findFirstOrThrow({ where: { viewingId: null } });
    await expect(viewings.request(ama, second.id)).rejects.toThrow(/already/);
  });
});

describe("a viewing", () => {
  it("shows the exact place only once confirmed, and only to that student", async () => {
    await viewings.request(ama, slotId);
    const v = await latest();
    expect(await viewings.place(ama, propertyId)).toBeNull();
    await expect(viewings.confirm(ama, v.id)).rejects.toThrow(/allowed/);
    await viewings.confirm(landlord, v.id);
    expect((await latest()).code).toMatch(/^\d{6}$/);
    expect(await viewings.place(ama, propertyId)).toMatchObject({ address: "9 Secret Close", position: { lat: 5.651234, lng: -0.187654 } });
    expect(await viewings.place(esi, propertyId)).toBeNull();
  });

  it("reopens the time when either side cancels", async () => {
    await viewings.request(ama, slotId);
    const v = await latest();
    await expect(viewings.cancel(esi, v.id)).rejects.toThrow(/allowed/);
    await viewings.cancel(ama, v.id);
    expect((await db.viewingSlot.findUniqueOrThrow({ where: { id: slotId } })).viewingId).toBeNull();
    await viewings.request(esi, slotId);
  });

  it("can be moved by the student or re-proposed by the landlord", async () => {
    await viewings.request(ama, slotId);
    const v = await latest();
    await viewings.addSlot(landlord, propertyId, soon(72));
    const second = await db.viewingSlot.findFirstOrThrow({ where: { viewingId: null } });
    await viewings.reschedule(ama, v.id, second.id);
    expect((await latest()).slot!.id).toBe(second.id);
    await viewings.propose(landlord, v.id, soon(96));
    expect((await latest()).status).toBe("PROPOSED");
    await expect(viewings.confirm(landlord, v.id)).rejects.toThrow();
    await viewings.accept(ama, v.id);
    expect((await latest()).status).toBe("CONFIRMED");
  });

  it("records arrival by code and then both answers", async () => {
    await viewings.request(ama, slotId);
    const v = await latest();
    await viewings.confirm(landlord, v.id);
    const { code } = await latest();
    await expect(viewings.arrive(landlord, propertyId, code === "000000" ? "111111" : "000000")).rejects.toThrow(/code/);
    await viewings.arrive(landlord, propertyId, code);
    await expect(viewings.answer(ama, v.id, true)).rejects.toThrow(/after/);
    await db.viewing.update({ where: { id: v.id }, data: { startsAt: new Date(Date.now() - 3_600_000) } });
    await viewings.answer(ama, v.id, true);
    await viewings.answer(landlord, v.id, false);
    const done = await latest();
    expect([done.arrivedAt !== null, done.studentTook, done.landlordTook]).toEqual([true, true, false]);
  });

  it("is reminded once, a day ahead", async () => {
    await viewings.request(ama, slotId);
    await viewings.confirm(landlord, (await latest()).id);
    const sent: string[] = [];
    const send = (to: string) => sent.push(to);
    expect(await viewings.sendReminders(send, new Date(Date.now() + 50 * 3_600_000))).toBe(1);
    expect(await viewings.sendReminders(send, new Date(Date.now() + 50 * 3_600_000))).toBe(0);
    expect(sent).toHaveLength(2);
  });

  it("is cancelled when the listing is suspended", async () => {
    await viewings.request(ama, slotId);
    await viewings.confirm(landlord, (await latest()).id);
    await listings.suspend({ id: 0, role: "ADMIN" }, propertyId, "check");
    expect((await latest()).status).toBe("CANCELLED");
    expect(await viewings.place(ama, propertyId)).toBeNull();
  });
});
