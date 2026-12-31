import "../helpers";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const { db } = await import("@/lib/db");
const listings = await import("@/lib/listings");

let landlord: { id: number; role: "LANDLORD" };
let stranger: { id: number; role: "LANDLORD" };
let admin: { id: number; role: "ADMIN" };

async function wipe() {
  await db.thread.deleteMany();
  await db.property.deleteMany();
  await db.user.deleteMany();
}

beforeAll(wipe);
afterAll(async () => {
  await wipe();
  await db.$disconnect();
});

beforeEach(async () => {
  await wipe();
  const make = (name: string, role: "LANDLORD" | "ADMIN") =>
    db.user.create({ data: { name, email: `${name}@example.test`, passwordHash: "x", role } });
  landlord = { id: (await make("owner", "LANDLORD")).id, role: "LANDLORD" };
  stranger = { id: (await make("stranger", "LANDLORD")).id, role: "LANDLORD" };
  admin = { id: (await make("admin", "ADMIN")).id, role: "ADMIN" };
});

const details = {
  name: "Palm Court",
  area: "North Gate",
  nearSchool: "",
  address: "14 Sample Road",
  description: "Call 0240 000 000",
  rules: "",
  latitude: 5.651234,
  longitude: -0.187654,
};
const room = { name: "Room 7", capacity: 2, genderRule: "FEMALE", lettingMode: "BED", price: 3000 } as const;

async function submitted() {
  const id = await listings.createProperty(landlord, details);
  await listings.addRoom(landlord, id, room);
  for (const kind of ["ID_DOCUMENT", "OWNERSHIP"] as const) {
    await db.storedFile.create({ data: { propertyId: id, kind, path: "x", mimeType: "image/png" } });
  }
  await listings.submitProperty(landlord, id);
  return id;
}

describe("review before publication", () => {
  it("keeps a listing out of search until an admin approves it", async () => {
    const id = await submitted();
    expect(await listings.search({})).toHaveLength(0);
    await listings.review(admin, id, true, "");
    const found = await listings.search({ q: "north", maxPrice: 3500, gender: "FEMALE" });
    expect(found.map((p) => p.id)).toEqual([id]);
    expect(found[0].vacancy).toBe("2 beds free");
  });

  it("refuses submission without both documents", async () => {
    const id = await listings.createProperty(landlord, details);
    await listings.addRoom(landlord, id, room);
    await expect(listings.submitProperty(landlord, id)).rejects.toThrow(/document/i);
  });

  it("lets only an admin approve", async () => {
    const id = await submitted();
    await expect(listings.review(landlord, id, true, "")).rejects.toThrow(/allowed/i);
  });
});

describe("search", () => {
  it("leaves out full, stale and non-matching listings", async () => {
    const id = await submitted();
    await listings.review(admin, id, true, "");
    expect(await listings.search({ maxPrice: 2999 })).toHaveLength(0);
    expect(await listings.search({ gender: "MALE" })).toHaveLength(0);

    await db.property.update({ where: { id }, data: { lastConfirmedAt: new Date("2000-01-01") } });
    expect(await listings.search({})).toHaveLength(0);
    await listings.confirmVacancies(landlord, id);

    for (const unit of await db.unit.findMany()) await listings.setOccupied(landlord, unit.id, true);
    expect(await listings.search({})).toHaveLength(0);
  });
});

describe("privacy and ownership", () => {
  it("gives the public an approximate position and no phone numbers", async () => {
    const id = await submitted();
    await listings.review(admin, id, true, "");
    const seen = await listings.publicListing(id);
    expect(seen?.area_position).toEqual({ lat: 5.65, lng: -0.19 });
    expect(JSON.stringify(seen)).not.toContain("5.651");
    expect(JSON.stringify(seen)).not.toContain("14 Sample Road");
    expect(seen?.description).toBe("Call [number hidden]");
  });

  it("stops another landlord changing the property", async () => {
    const id = await submitted();
    await expect(listings.addRoom(stranger, id, room)).rejects.toThrow(/allowed/i);
    const unit = await db.unit.findFirstOrThrow();
    await expect(listings.setOccupied(stranger, unit.id, true)).rejects.toThrow(/allowed/i);
  });

  it("sends a published listing back to review when its address changes", async () => {
    const id = await submitted();
    await listings.review(admin, id, true, "");
    await listings.updateProperty(landlord, id, { ...details, address: "2 Other Road" });
    expect((await db.property.findUniqueOrThrow({ where: { id } })).status).toBe("PENDING");
  });

  it("does not let a landlord edit their way out of suspension", async () => {
    const id = await submitted();
    await listings.suspend(admin, id, "reported");
    await expect(listings.submitProperty(landlord, id)).rejects.toThrow();
    await listings.updateProperty(landlord, id, { ...details, address: "2 Other Road" });
    expect((await db.property.findUniqueOrThrow({ where: { id } })).status).toBe("SUSPENDED");
  });
});
