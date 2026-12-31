// Every change to a listing goes through here, and each one checks who is asking.
import { z } from "zod";
import { cancelUpcoming } from "./cancel";
import { db } from "./db";
import { Refused } from "./errors";
import { removeUpload } from "./storage";
import { approximate, canManage, freshSince, hideContacts, isPublic, vacancies, vacancyLabel, type Viewer } from "./rules";

export { Refused };
const refuse = (message = "You are not allowed to do that.") => {
  throw new Refused(message);
};

const text = (max: number) => z.string().trim().max(max);
const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Math.round(Number(v) * 1e6) / 1e6),
    z.number().min(min).max(max).nullable(),
  );

export const propertyInput = z
  .object({
    name: text(100).min(2, "Give the property a name."),
    area: text(100).min(2, "Say which area it is in."),
    nearSchool: text(100),
    address: text(500).min(5, "Give the address."),
    description: text(2000),
    rules: text(2000),
    latitude: optionalNumber(-90, 90),
    longitude: optionalNumber(-180, 180),
  })
  .refine((v) => (v.latitude === null) === (v.longitude === null), {
    message: "Give both latitude and longitude, or leave both empty.",
  });

export const roomInput = z.object({
  name: text(50).min(1, "Name the room."),
  capacity: z.coerce.number().int().min(1).max(20),
  genderRule: z.enum(["ANY", "FEMALE", "MALE"]),
  lettingMode: z.enum(["WHOLE", "BED"]),
  price: z.coerce.number().positive("Enter a price.").max(1_000_000),
});

export const searchInput = z.object({
  q: text(100).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  gender: z.enum(["FEMALE", "MALE"]).optional(),
  capacity: z.coerce.number().int().min(1).max(20).optional(),
});

/** Public text must not carry phone numbers, emails or links (FR-014). */
function clean(data: z.infer<typeof propertyInput>) {
  return {
    ...data,
    name: hideContacts(data.name),
    area: hideContacts(data.area),
    nearSchool: hideContacts(data.nearSchool),
    description: hideContacts(data.description),
    rules: hideContacts(data.rules),
  };
}

export async function owned(viewer: Viewer, propertyId: number) {
  const property = await db.property.findUnique({ where: { id: propertyId } });
  if (!property || !canManage(viewer, property)) return refuse();
  return property!;
}

/** A published listing returns to the review queue after a change that needs checking. */
export async function backToReview(propertyId: number) {
  await db.property.updateMany({
    where: { id: propertyId, status: "PUBLISHED" },
    data: { status: "PENDING", reviewNote: "Changed after approval" },
  });
}

export async function createProperty(viewer: Viewer, input: unknown) {
  if (viewer?.role !== "LANDLORD") return refuse();
  const data = clean(propertyInput.parse(input));
  const property = await db.property.create({ data: { ...data, landlordId: viewer.id } });
  return property.id;
}

export async function updateProperty(viewer: Viewer, id: number, input: unknown) {
  const before = await owned(viewer, id);
  const data = clean(propertyInput.parse(input));
  const moved =
    data.name !== before.name ||
    data.area !== before.area ||
    data.address !== before.address ||
    data.latitude !== (before.latitude?.toNumber() ?? null) ||
    data.longitude !== (before.longitude?.toNumber() ?? null);
  await db.property.update({ where: { id }, data });
  if (moved) await backToReview(id);
}

export async function addRoom(viewer: Viewer, propertyId: number, input: unknown) {
  await owned(viewer, propertyId);
  const { price, ...room } = roomInput.parse(input);
  const count = room.lettingMode === "BED" ? room.capacity : 1;
  await db.room.create({
    data: {
      ...room,
      name: hideContacts(room.name),
      propertyId,
      pricePesewas: Math.round(price * 100),
      units: {
        create: Array.from({ length: count }, (_, i) => ({
          label: room.lettingMode === "BED" ? `Bed ${i + 1}` : "Whole room",
        })),
      },
    },
  });
}

async function ownedRoom(viewer: Viewer, roomId: number) {
  const room = await db.room.findUnique({ where: { id: roomId }, include: { units: true } });
  if (!room) return refuse();
  await owned(viewer, room!.propertyId);
  return room!;
}

export async function setPrice(viewer: Viewer, roomId: number, price: unknown) {
  await ownedRoom(viewer, roomId);
  const value = roomInput.shape.price.parse(price);
  await db.room.update({ where: { id: roomId }, data: { pricePesewas: Math.round(value * 100) } });
}

export async function removeRoom(viewer: Viewer, roomId: number) {
  const room = await ownedRoom(viewer, roomId);
  if (room.units.some((u) => u.occupied)) refuse("Mark the room free before removing it.");
  await db.room.delete({ where: { id: roomId } });
}

export async function setOccupied(viewer: Viewer, unitId: number, occupied: boolean) {
  const unit = await db.unit.findUnique({ where: { id: unitId }, include: { room: true } });
  if (!unit) return refuse();
  await owned(viewer, unit!.room.propertyId);
  await db.unit.update({ where: { id: unitId }, data: { occupied } });
}

export async function confirmVacancies(viewer: Viewer, id: number) {
  await owned(viewer, id);
  await db.property.update({ where: { id }, data: { lastConfirmedAt: new Date() } });
}

async function hasBothDocuments(propertyId: number) {
  const kinds = await db.storedFile.findMany({ where: { propertyId }, select: { kind: true } });
  return (["ID_DOCUMENT", "OWNERSHIP"] as const).every((needed) => kinds.some((f) => f.kind === needed));
}

export async function removeFile(viewer: Viewer, fileId: number) {
  const file = await db.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return refuse();
  const property = await owned(viewer, file!.propertyId);
  const needed = property.status === "PENDING" || property.status === "PUBLISHED";
  if (file!.kind !== "PHOTO" && needed) {
    const same = await db.storedFile.count({ where: { propertyId: property.id, kind: file!.kind } });
    if (same === 1) refuse("Upload a replacement before removing this document.");
  }
  await db.storedFile.delete({ where: { id: fileId } });
  await removeUpload(file!.path);
}

/** A lifted listing goes back to the queue, because it may have changed while suspended. */
export async function liftSuspension(viewer: Viewer, id: number) {
  if (viewer?.role !== "ADMIN") refuse();
  const lifted = await db.property.updateMany({
    where: { id, status: "SUSPENDED" },
    data: { status: "PENDING", reviewNote: "Suspension lifted" },
  });
  if (!lifted.count) refuse("That listing is not suspended.");
}

export async function dismissReport(viewer: Viewer, reportId: number) {
  if (viewer?.role !== "ADMIN") refuse();
  await db.report.updateMany({ where: { id: reportId }, data: { resolved: true } });
}

export async function submitProperty(viewer: Viewer, id: number) {
  const property = await owned(viewer, id);
  if (property.status !== "DRAFT" && property.status !== "REJECTED") {
    refuse("This listing cannot be submitted now.");
  }
  if ((await db.room.count({ where: { propertyId: id } })) === 0) refuse("Add at least one room first.");
  if (!(await hasBothDocuments(id))) {
    refuse("Upload your ID document and a document showing you may let the property.");
  }
  await db.property.update({ where: { id }, data: { status: "PENDING", lastConfirmedAt: new Date() } });
}

export async function review(viewer: Viewer, id: number, approve: boolean, note: string) {
  if (viewer?.role !== "ADMIN") refuse();
  const property = await db.property.findUnique({ where: { id } });
  if (property?.status !== "PENDING") return refuse("This listing is not waiting for review.");
  if (approve && !(await hasBothDocuments(id))) refuse("The landlord has not uploaded both documents.");
  if (!approve && !note.trim()) refuse("Say why, so the landlord can fix it.");
  await db.property.update({
    where: { id },
    data: {
      status: approve ? "PUBLISHED" : "REJECTED",
      reviewNote: approve ? "" : note.trim().slice(0, 1000),
      lastConfirmedAt: new Date(),
    },
  });
  if (approve) {
    await db.user.update({ where: { id: property!.landlordId }, data: { verifiedAt: new Date() } });
  }
}

export async function suspend(viewer: Viewer, id: number, note: string) {
  if (viewer?.role !== "ADMIN") refuse();
  await db.property.update({ where: { id }, data: { status: "SUSPENDED", reviewNote: note.trim().slice(0, 1000) } });
  await db.report.updateMany({ where: { propertyId: id }, data: { resolved: true } });
  await cancelUpcoming({ propertyId: id });
}

export async function reportListing(propertyId: number, reason: unknown) {
  const value = text(1000).min(5, "Tell us what is wrong.").parse(reason);
  const property = await db.property.findUnique({ where: { id: propertyId } });
  if (!property || !isPublic(property)) refuse("That listing is not available.");
  // A cap keeps one person from filling the admin queue.
  if ((await db.report.count({ where: { propertyId, resolved: false } })) >= 20) return;
  await db.report.create({ data: { propertyId, reason: value } });
}

export async function search(input: unknown) {
  const filters = searchInput.parse(input);
  const roomFilter = {
    ...(filters.maxPrice && { pricePesewas: { lte: Math.round(filters.maxPrice * 100) } }),
    ...(filters.gender && { genderRule: { in: [filters.gender, "ANY" as const] } }),
    ...(filters.capacity && { capacity: filters.capacity }),
    units: { some: { occupied: false } },
  };
  const rows = await db.property.findMany({
    where: {
      status: "PUBLISHED",
      lastConfirmedAt: { gte: freshSince() },
      rooms: { some: roomFilter },
      ...(filters.q && {
        OR: [
          { name: { contains: filters.q } },
          { area: { contains: filters.q } },
          { nearSchool: { contains: filters.q } },
        ],
      }),
    },
    select: {
      id: true,
      name: true,
      area: true,
      nearSchool: true,
      rooms: { where: roomFilter, include: { units: true } },
      files: { where: { kind: "PHOTO" }, select: { id: true }, take: 1 },
    },
    orderBy: { lastConfirmedAt: "desc" },
    take: 50,
  });
  // Count and price only the rooms that match the filters.
  return rows.map(({ rooms, files, ...p }) => ({
    ...p,
    photoId: files[0]?.id ?? null,
    fromPesewas: Math.min(...rooms.map((r) => r.pricePesewas)),
    vacancy: vacancyLabel(rooms),
  }));
}

/** What a visitor may see. The address and exact coordinates are never selected into the result. */
export async function publicListing(id: number) {
  const p = await db.property.findUnique({
    where: { id },
    include: {
      rooms: { include: { units: true }, orderBy: { id: "asc" } },
      files: { where: { kind: "PHOTO" }, select: { id: true } },
    },
  });
  if (!p || !isPublic(p)) return null;
  return {
    id: p.id,
    name: p.name,
    area: p.area,
    nearSchool: p.nearSchool,
    description: p.description,
    rules: p.rules,
    photoIds: p.files.map((f) => f.id),
    vacancy: vacancyLabel(p.rooms),
    area_position:
      p.latitude && p.longitude ? approximate(p.latitude.toNumber(), p.longitude.toNumber()) : null,
    rooms: p.rooms.map((r) => ({
      id: r.id,
      name: r.name,
      capacity: r.capacity,
      genderRule: r.genderRule,
      lettingMode: r.lettingMode,
      pricePesewas: r.pricePesewas,
      free: vacancies([r]),
    })),
  };
}
