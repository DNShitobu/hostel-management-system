import { describe, expect, it } from "vitest";
import { approximate, canManage, canSeeFile, hideContacts, isPublic, vacancyLabel } from "@/lib/rules";

const now = new Date("2026-12-30T00:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe("isPublic", () => {
  it("shows only published listings confirmed within 30 days", () => {
    expect(isPublic({ status: "PUBLISHED", lastConfirmedAt: daysAgo(29) }, now)).toBe(true);
    expect(isPublic({ status: "PUBLISHED", lastConfirmedAt: daysAgo(31) }, now)).toBe(false);
    expect(isPublic({ status: "PENDING", lastConfirmedAt: now }, now)).toBe(false);
    expect(isPublic({ status: "SUSPENDED", lastConfirmedAt: now }, now)).toBe(false);
  });
});

describe("vacancyLabel", () => {
  const free = { occupied: false };
  const taken = { occupied: true };
  it("counts rooms for whole letting and beds for bed letting", () => {
    expect(
      vacancyLabel([
        { lettingMode: "WHOLE", units: [free] },
        { lettingMode: "WHOLE", units: [taken] },
        { lettingMode: "BED", units: [free, free, taken] },
      ]),
    ).toBe("1 room and 2 beds free");
  });
  it("says when nothing is free", () => {
    expect(vacancyLabel([{ lettingMode: "BED", units: [taken] }])).toBe("Full");
  });
});

describe("access", () => {
  const owner = { id: 1, role: "LANDLORD" as const };
  const other = { id: 2, role: "LANDLORD" as const };
  const admin = { id: 3, role: "ADMIN" as const };
  const published = { landlordId: 1, status: "PUBLISHED" as const, lastConfirmedAt: now };

  it("lets only the owner manage a property", () => {
    expect(canManage(owner, published)).toBe(true);
    expect(canManage(other, published)).toBe(false);
    expect(canManage(null, published)).toBe(false);
  });
  it("keeps identity and ownership documents to the owner and admins", () => {
    for (const kind of ["ID_DOCUMENT", "OWNERSHIP"] as const) {
      expect(canSeeFile(null, kind, published, now)).toBe(false);
      expect(canSeeFile(other, kind, published, now)).toBe(false);
      expect(canSeeFile(owner, kind, published, now)).toBe(true);
      expect(canSeeFile(admin, kind, published, now)).toBe(true);
    }
  });
  it("shows photos publicly only while the listing is public", () => {
    expect(canSeeFile(null, "PHOTO", published, now)).toBe(true);
    expect(canSeeFile(null, "PHOTO", { ...published, status: "PENDING" }, now)).toBe(false);
  });
});

describe("approximate", () => {
  it("rounds away the exact position", () => {
    expect(approximate(5.651234, -0.187654)).toEqual({ lat: 5.65, lng: -0.19 });
  });
});

describe("hideContacts", () => {
  it.each([
    ["Call 0240 000 000 now", "Call [number hidden] now"],
    ["+233-24-000-0000", "[number hidden]"],
    ["mail ama@example.com", "mail [email hidden]"],
    ["see www.example.com", "see [link hidden]"],
    ["Rent is 3000 for 2027", "Rent is 3000 for 2027"],
    ["Session 2027-2028", "Session 2027-2028"],
  ])("%s", (input, output) => expect(hideContacts(input)).toBe(output));
});
