// Viewing times and bookings. Kept free of request code so it can be tested.
import { randomInt } from "node:crypto";
import { cancelUpcoming } from "./cancel";
import { db } from "./db";
import { Refused } from "./errors";
import { owned } from "./listings";
import { sendText } from "./notify";
import { isPublic, type Viewer } from "./rules";
import { parseTime, when } from "./time";

const refuse = (message = "You are not allowed to do that."): never => {
  throw new Refused(message);
};
const newCode = () => String(randomInt(100_000, 1_000_000));
const upcoming = () => ({ status: { not: "CANCELLED" as const }, startsAt: { gt: new Date() } });

function future(value: string) {
  const time = parseTime(value);
  const limit = Date.now() + 90 * 24 * 3_600_000;
  if (!(time.getTime() > Date.now() && time.getTime() < limit)) refuse("Pick a time in the future, within 90 days.");
  return time;
}

async function load(id: number) {
  const viewing = await db.viewing.findUnique({
    where: { id },
    include: { student: true, property: { include: { landlord: true } } },
  });
  return viewing ?? refuse();
}
type Loaded = Awaited<ReturnType<typeof load>>;

function tell(person: { phone: string | null; email: string | null }, message: string) {
  const to = person.phone ?? person.email;
  if (to) sendText(to, message);
}

async function asLandlord(viewer: Viewer, id: number) {
  const v = await load(id);
  if (v.property.landlordId !== viewer?.id) refuse();
  return v;
}
async function asStudent(viewer: Viewer, id: number) {
  const v = await load(id);
  if (v.studentId !== viewer?.id) refuse();
  return v;
}
const summary = (v: Loaded) => `${v.property.name} on ${when(v.startsAt)}`;

export async function acceptTerms(viewer: Viewer) {
  if (viewer?.role !== "LANDLORD") return refuse();
  await db.user.update({ where: { id: viewer.id }, data: { termsAcceptedAt: new Date() } });
}

export async function addSlot(viewer: Viewer, propertyId: number, value: string) {
  await owned(viewer, propertyId);
  const user = await db.user.findUnique({ where: { id: viewer!.id } });
  if (user?.role === "LANDLORD" && !user.termsAcceptedAt) refuse("Accept the landlord terms first.");
  const startsAt = future(value);
  if ((await db.viewingSlot.count({ where: { propertyId, startsAt: { gt: new Date() } } })) >= 40) {
    refuse("That is the most viewing times one property can offer.");
  }
  if (await db.viewingSlot.findFirst({ where: { propertyId, startsAt } })) refuse("You already offer that time.");
  await db.viewingSlot.create({ data: { propertyId, startsAt } });
}

export async function removeSlot(viewer: Viewer, slotId: number) {
  const slot = (await db.viewingSlot.findUnique({ where: { id: slotId } })) ?? refuse();
  await owned(viewer, slot.propertyId);
  const removed = await db.viewingSlot.deleteMany({ where: { id: slotId, viewingId: null } });
  if (!removed.count) refuse("Someone has booked that time. Cancel the viewing first.");
}

/** Takes the time for this viewing. Fails if someone else got there first. */
async function claim(tx: Pick<typeof db, "viewingSlot">, slotId: number, viewingId: number) {
  const claimed = await tx.viewingSlot.updateMany({ where: { id: slotId, viewingId: null }, data: { viewingId } });
  if (!claimed.count) refuse("That time has just been taken. Pick another.");
}

async function freeSlot(slotId: number) {
  const slot = await db.viewingSlot.findUnique({
    where: { id: slotId },
    include: { property: { include: { landlord: true } } },
  });
  if (!slot || slot.startsAt <= new Date() || !isPublic(slot.property)) return refuse("That time is not available.");
  return slot;
}

export async function request(viewer: Viewer, slotId: number) {
  if (viewer?.role !== "TENANT") refuse("Sign in with a student account to book a viewing.");
  const slot = await freeSlot(slotId);
  const studentId = viewer!.id;
  await db.$transaction(async (tx) => {
    // Lock the student's row so two quick taps cannot both pass the limits below.
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${studentId} FOR UPDATE`;
    if (await tx.viewing.findFirst({ where: { studentId, propertyId: slot.propertyId, ...upcoming() } })) {
      refuse("You already have a viewing for this property.");
    }
    if ((await tx.viewing.count({ where: { studentId, ...upcoming() } })) >= 5) {
      refuse("You have 5 viewings coming up. Cancel one first.");
    }
    const v = await tx.viewing.create({ data: { studentId, propertyId: slot.propertyId, startsAt: slot.startsAt } });
    await claim(tx, slotId, v.id);
  });
  tell(slot.property.landlord, `A student asked to view ${slot.property.name} on ${when(slot.startsAt)}.`);
}

export async function confirm(viewer: Viewer, id: number) {
  const v = await asLandlord(viewer, id);
  const done = await db.viewing.updateMany({
    where: { id, status: "REQUESTED", startsAt: { gt: new Date() } },
    data: { status: "CONFIRMED", code: newCode() },
  });
  if (!done.count) refuse("That viewing is no longer waiting for you.");
  tell(v.student, `Confirmed: viewing ${summary(v)}. Open the site for the address and your code.`);
}

export async function propose(viewer: Viewer, id: number, value: string) {
  const v = await asLandlord(viewer, id);
  const startsAt = future(value);
  await db.$transaction(async (tx) => {
    const done = await tx.viewing.updateMany({
      where: { id, status: { not: "CANCELLED" }, startsAt: { gt: new Date() } },
      data: { status: "PROPOSED", startsAt, code: "", reminded: false },
    });
    if (!done.count) refuse("That viewing can no longer be moved.");
    await tx.viewingSlot.updateMany({ where: { viewingId: id }, data: { viewingId: null } });
  });
  tell(v.student, `The landlord suggests ${when(startsAt)} to view ${v.property.name}. Open the site to accept.`);
}

export async function accept(viewer: Viewer, id: number) {
  const v = await asStudent(viewer, id);
  const done = await db.viewing.updateMany({
    where: { id, status: "PROPOSED", startsAt: { gt: new Date() } },
    data: { status: "CONFIRMED", code: newCode() },
  });
  if (!done.count) refuse("That suggestion is no longer open.");
  tell(v.property.landlord, `The student accepted: viewing ${summary(v)}.`);
}

export async function reschedule(viewer: Viewer, id: number, slotId: number) {
  const v = await asStudent(viewer, id);
  const slot = await freeSlot(slotId);
  if (slot.propertyId !== v.propertyId) refuse();
  await db.$transaction(async (tx) => {
    const done = await tx.viewing.updateMany({
      where: { id, ...upcoming() },
      data: { status: "REQUESTED", startsAt: slot.startsAt, code: "", reminded: false },
    });
    if (!done.count) refuse("That viewing can no longer be moved.");
    await tx.viewingSlot.updateMany({ where: { viewingId: id }, data: { viewingId: null } });
    await claim(tx, slotId, id);
  });
  tell(v.property.landlord, `The student moved their viewing of ${v.property.name} to ${when(slot.startsAt)}.`);
}

export async function cancel(viewer: Viewer, id: number) {
  const v = await load(id);
  if (v.studentId !== viewer?.id && v.property.landlordId !== viewer?.id) refuse();
  if (v.status === "CANCELLED" || v.startsAt <= new Date()) refuse("That viewing can no longer be cancelled.");
  await cancelUpcoming({ id });
}

/** The landlord types the code the student shows at the door (FR-017). */
export async function arrive(viewer: Viewer, propertyId: number, code: string) {
  await owned(viewer, propertyId);
  const done = await db.viewing.updateMany({
    where: { propertyId, status: "CONFIRMED", code: code.trim(), arrivedAt: null },
    data: { arrivedAt: new Date() },
  });
  if (!done.count) refuse("That code does not match a confirmed viewing.");
}

/** "Was the room taken?" asked of both sides after the viewing (FR-018). */
export async function answer(viewer: Viewer, id: number, took: boolean) {
  const v = await load(id);
  const student = v.studentId === viewer?.id;
  if (!student && v.property.landlordId !== viewer?.id) refuse();
  if (v.status !== "CONFIRMED" || v.startsAt > new Date()) refuse("You can answer after the viewing.");
  await db.viewing.update({ where: { id }, data: student ? { studentTook: took } : { landlordTook: took } });
}

/** The exact address and position, only for a student with a confirmed viewing (FR-014, FR-021). */
export async function place(viewer: Viewer, propertyId: number) {
  if (!viewer) return null;
  const v = await db.viewing.findFirst({
    where: {
      studentId: viewer.id,
      propertyId,
      status: "CONFIRMED",
      property: { status: { notIn: ["SUSPENDED", "REJECTED"] } },
    },
    include: { property: true },
  });
  if (!v) return null;
  const { address, latitude, longitude } = v.property;
  return {
    address,
    position: latitude && longitude ? { lat: latitude.toNumber(), lng: longitude.toNumber() } : null,
  };
}

export function listFor(viewer: NonNullable<Viewer>) {
  return db.viewing.findMany({
    where: viewer.role === "LANDLORD" ? { property: { landlordId: viewer.id } } : { studentId: viewer.id },
    include: {
      student: { select: { name: true } },
      property: { select: { id: true, name: true, area: true, slots: { where: { viewingId: null, startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } } } },
    },
    orderBy: { startsAt: "desc" },
    take: 100,
  });
}

/** True if this student already has a viewing coming up here, so they cannot book another. */
export async function hasUpcoming(studentId: number, propertyId: number) {
  return (await db.viewing.count({ where: { studentId, propertyId, ...upcoming() } })) > 0;
}

export function freeSlots(propertyId: number) {
  return db.viewingSlot.findMany({
    where: { propertyId, viewingId: null, startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
  });
}

/** Reminds both sides of confirmed viewings starting before `until`. Run it on a schedule. */
export async function sendReminders(send = sendText, until = new Date(Date.now() + 24 * 3_600_000)) {
  const due = await db.viewing.findMany({
    where: { status: "CONFIRMED", reminded: false, startsAt: { gt: new Date(), lte: until } },
    include: { student: true, property: { include: { landlord: true } } },
  });
  for (const v of due) {
    await db.viewing.update({ where: { id: v.id }, data: { reminded: true } });
    for (const person of [v.student, v.property.landlord]) {
      const to = person.phone ?? person.email;
      if (to) send(to, `Reminder: viewing ${summary(v)}.`);
    }
  }
  return due.length;
}
