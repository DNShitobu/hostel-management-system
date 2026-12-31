import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { sendText } from "./notify";
import { when } from "./time";

/** Cancels viewings that have not happened yet, frees their times and tells both sides. */
export async function cancelUpcoming(where: Prisma.ViewingWhereInput) {
  const rows = await db.viewing.findMany({
    where: { AND: [where, { status: { not: "CANCELLED" }, startsAt: { gt: new Date() } }] },
    include: { student: true, property: { include: { landlord: true } } },
  });
  for (const v of rows) {
    await db.$transaction([
      db.viewing.update({ where: { id: v.id }, data: { status: "CANCELLED", code: "" } }),
      db.viewingSlot.updateMany({ where: { viewingId: v.id }, data: { viewingId: null } }),
    ]);
    for (const person of [v.student, v.property.landlord]) {
      const to = person.phone ?? person.email;
      if (to) sendText(to, `The viewing of ${v.property.name} on ${when(v.startsAt)} was cancelled.`);
    }
  }
}
