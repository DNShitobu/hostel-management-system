import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { acceptTermsAction, addSlotAction, arriveAction, removeSlotAction } from "@/lib/actions";
import { db } from "@/lib/db";
import { when } from "@/lib/time";
import { freeSlots } from "@/lib/viewings";

/** The landlord's viewing times for one property, and where they type a student's code. */
export async function ViewingTimes({ propertyId, landlordId }: { propertyId: number; landlordId: number }) {
  const [landlord, slots] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: landlordId }, select: { termsAcceptedAt: true } }),
    freeSlots(propertyId),
  ]);
  const hidden = <input type="hidden" name="propertyId" value={propertyId} />;

  return (
    <>
      <h2>Viewings</h2>
      <Link href="/viewings" className="link">See requests and bookings</Link>
      {!landlord.termsAcceptedAt ? (
        <ActionForm action={acceptTermsAction} className="card">
          <p>Before students can book, accept the landlord terms.</p>
          <Link href="/terms" className="link" target="_blank">Read the landlord terms</Link>
          <label className="!flex-row items-center gap-2">
            <input type="checkbox" name="agree" value="yes" required className="!w-auto" />
            I accept the landlord terms
          </label>
          <button className="button">Accept</button>
        </ActionForm>
      ) : (
        <>
          <ul className="stack">
            {slots.map((s) => (
              <li key={s.id}>
                <ActionForm action={removeSlotAction} className="flex flex-wrap items-center justify-between gap-3">
                  <input type="hidden" name="slotId" value={s.id} />
                  <span>{when(s.startsAt)}</span>
                  <button className="button-quiet" aria-label={`Remove time ${when(s.startsAt)}`}>Remove</button>
                </ActionForm>
              </li>
            ))}
          </ul>
          <ActionForm action={addSlotAction} className="card">
            {hidden}
            <label>
              Offer a viewing time (Ghana time)
              <input type="datetime-local" name="time" required />
            </label>
            <button className="button-quiet">Add time</button>
          </ActionForm>
          <ActionForm action={arriveAction} className="card">
            {hidden}
            <label>
              Student&apos;s code, when they arrive
              <input name="code" inputMode="numeric" required />
            </label>
            <button className="button-quiet">Record arrival</button>
          </ActionForm>
        </>
      )}
    </>
  );
}
