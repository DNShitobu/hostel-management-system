// Listing rules with no database or framework code, so they are easy to test.

export const FRESH_DAYS = 30;
export const AREA_RADIUS_METRES = 800;

export type Viewer = { id: number; role: "TENANT" | "LANDLORD" | "ADMIN" } | null;
type Status = "DRAFT" | "PENDING" | "PUBLISHED" | "REJECTED" | "SUSPENDED";
type Listed = { status: Status; lastConfirmedAt: Date };
type Owned = Listed & { landlordId: number };

export function freshSince(now = new Date()) {
  return new Date(now.getTime() - FRESH_DAYS * 86_400_000);
}

export function isPublic(p: Listed, now = new Date()) {
  return p.status === "PUBLISHED" && p.lastConfirmedAt >= freshSince(now);
}

export function canManage(viewer: Viewer, p: { landlordId: number }) {
  return viewer !== null && viewer.role === "LANDLORD" && viewer.id === p.landlordId;
}

export function canSeeFile(
  viewer: Viewer,
  kind: "PHOTO" | "ID_DOCUMENT" | "OWNERSHIP",
  p: Owned,
  now = new Date(),
) {
  if (kind === "PHOTO" && isPublic(p, now)) return true;
  return viewer?.role === "ADMIN" || canManage(viewer, p);
}

export function vacancies(
  rooms: { lettingMode: "WHOLE" | "BED"; units: { occupied: boolean }[] }[],
) {
  let freeRooms = 0;
  let freeBeds = 0;
  for (const room of rooms) {
    const free = room.units.filter((u) => !u.occupied).length;
    if (room.lettingMode === "WHOLE") freeRooms += free;
    else freeBeds += free;
  }
  return { rooms: freeRooms, beds: freeBeds };
}

export function vacancyLabel(rooms: Parameters<typeof vacancies>[0]) {
  const free = vacancies(rooms);
  const parts = [];
  if (free.rooms) parts.push(`${free.rooms} ${free.rooms === 1 ? "room" : "rooms"}`);
  if (free.beds) parts.push(`${free.beds} ${free.beds === 1 ? "bed" : "beds"}`);
  return parts.length ? `${parts.join(" and ")} free` : "Full";
}

/** About a 1 km grid, so the public never receives the exact spot. */
export function approximate(lat: number, lng: number) {
  return { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 };
}

/** Hides email addresses, links and phone numbers. Spelled-out numbers get through. */
export function hideContacts(text: string) {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email hidden]")
    .replace(/(https?:\/\/|www\.)\S+/gi, "[link hidden]")
    .replace(/\+?\d(?:[\s().-]*\d){8,}/g, "[number hidden]");
}

export function money(pesewas: number) {
  return `GH₵${(pesewas / 100).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
}
