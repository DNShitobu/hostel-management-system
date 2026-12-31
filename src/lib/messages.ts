// Conversations between a student and a landlord. There is deliberately no edit or delete.
import { z } from "zod";
import { db } from "./db";
import { Refused } from "./errors";
import { sendText } from "./notify";
import { hideContacts, isPublic, type Viewer } from "./rules";

const refuse = (message = "You are not allowed to do that."): never => {
  throw new Refused(message);
};
const body = z.string().trim().min(1, "Write a message first.").max(1000, "Keep it under 1,000 characters.");

const mine = (userId: number) => ({ OR: [{ studentId: userId }, { landlordId: userId }] });

async function participant(viewer: Viewer, threadId: number) {
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    include: { student: true, landlord: true, property: true },
  });
  if (!thread || (thread.studentId !== viewer?.id && thread.landlordId !== viewer?.id)) return refuse();
  return thread;
}

async function post(threadId: number, senderId: number, text: unknown) {
  const written = body.parse(text);
  const since = new Date(Date.now() - 10 * 60_000);
  if ((await db.message.count({ where: { senderId, createdAt: { gte: since } } })) >= 30) {
    refuse("You have sent a lot of messages. Wait a few minutes.");
  }
  const shown = hideContacts(written).slice(0, 1500);
  await db.message.create({ data: { threadId, senderId, body: shown } });
  await db.thread.update({ where: { id: threadId }, data: { lastMessageAt: new Date() } });
  return { threadId, hidden: shown !== written };
}

function notify(person: { phone: string | null; email: string | null }, propertyName: string) {
  const to = person.phone ?? person.email;
  if (to) sendText(to, `You have a new message about ${propertyName}. Open the site to read it.`);
}

export async function start(viewer: Viewer, propertyId: number, text: unknown) {
  if (viewer?.role !== "TENANT") refuse("Sign in with a student account to message a landlord.");
  const property = await db.property.findUnique({ where: { id: propertyId }, include: { landlord: true } });
  if (!property || !isPublic(property)) return refuse("That listing is not available.");
  body.parse(text);
  const studentId = viewer!.id;
  const thread = await db.thread.upsert({
    where: { propertyId_studentId: { propertyId, studentId } },
    create: { propertyId, studentId, landlordId: property.landlordId, propertyName: property.name },
    update: {},
  });
  const result = await post(thread.id, studentId, text);
  notify(property.landlord, property.name);
  return result;
}

export async function send(viewer: Viewer, threadId: number, text: unknown) {
  const thread = await participant(viewer, threadId);
  const other = viewer!.id === thread.studentId ? thread.landlord : thread.student;
  if (other.deletedAt) refuse("That person has deleted their account.");
  if (thread.property?.status === "SUSPENDED") refuse("This listing is suspended, so messages are paused.");
  const result = await post(threadId, viewer!.id, text);
  notify(other, thread.propertyName);
  return result;
}

/** The two people can read a thread. An administrator can only once it has been reported (FR-016). */
export async function open(viewer: Viewer, threadId: number) {
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    include: {
      student: { select: { name: true } },
      landlord: { select: { name: true } },
      messages: { orderBy: { id: "asc" }, include: { sender: { select: { name: true } } } },
    },
  });
  const inIt = thread && (thread.studentId === viewer?.id || thread.landlordId === viewer?.id);
  if (!thread || (!inIt && !(viewer?.role === "ADMIN" && thread.reportedAt))) return refuse();
  if (inIt) {
    await db.message.updateMany({
      where: { threadId, senderId: { not: viewer!.id }, readAt: null },
      data: { readAt: new Date() },
    });
  }
  return thread;
}

export async function report(viewer: Viewer, threadId: number, reason: unknown) {
  await participant(viewer, threadId);
  const value = z.string().trim().min(5, "Tell us what is wrong.").max(1000).parse(reason);
  await db.thread.update({ where: { id: threadId }, data: { reportReason: value, reportedAt: new Date() } });
}

export async function closeReport(viewer: Viewer, threadId: number) {
  if (viewer?.role !== "ADMIN") refuse();
  await db.thread.updateMany({ where: { id: threadId }, data: { reportedAt: null, reportReason: "" } });
}

export function inbox(userId: number) {
  return db.thread.findMany({
    where: mine(userId),
    include: {
      student: { select: { name: true } },
      landlord: { select: { name: true } },
      _count: { select: { messages: { where: { readAt: null, senderId: { not: userId } } } } },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });
}

export function unread(userId: number) {
  return db.message.count({ where: { readAt: null, senderId: { not: userId }, thread: mine(userId) } });
}
