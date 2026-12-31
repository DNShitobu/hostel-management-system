import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { viewingAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { when } from "@/lib/time";
import { listFor } from "@/lib/viewings";

export default async function Viewings() {
  const user = await requireUser();
  const rows = await listFor(user);
  const landlord = user.role === "LANDLORD";
  const now = new Date();

  return (
    <>
      <h1>Viewings</h1>
      <p className="hint">All times are Ghana time.</p>
      {rows.length === 0 && (
        <p>{landlord ? "No one has asked to view yet." : "You have no viewings. Find a listing and pick a time."}</p>
      )}
      {rows.map((v) => {
        const past = v.startsAt <= now;
        const open = !past && v.status !== "CANCELLED";
        const status =
          v.status === "CANCELLED" ? "Cancelled"
          : v.status === "CONFIRMED" ? (past ? "Done" : "Confirmed")
          : past ? "Time passed without confirmation"
          : v.status === "PROPOSED" ? (landlord ? "Waiting for the student to accept your time" : "The landlord suggests this time")
          : landlord ? "Waiting for you to confirm" : "Waiting for confirmation";
        const answered = landlord ? v.landlordTook : v.studentTook;
        const hidden = <input type="hidden" name="viewingId" value={v.id} />;
        return (
          <section key={v.id} className="card" aria-label={`${v.property.name}, ${when(v.startsAt)}`}>
            <h2>
              <Link className="link" href={landlord ? `/landlord/${v.property.id}` : `/listings/${v.property.id}`}>{v.property.name}</Link>
            </h2>
            <span>{when(v.startsAt)}</span>
            {landlord && <span>{v.student.name}</span>}
            <strong>{status}</strong>
            {!landlord && open && v.status === "CONFIRMED" && (
              <span className="notice-good">
                Your code: <strong>{v.code}</strong>. Give it to the landlord when you arrive. The address and map are on the listing.
              </span>
            )}
            {landlord && v.arrivedAt && <span className="hint">Arrival recorded with the code.</span>}

            {open && (
              <ActionForm action={viewingAction}>
                {hidden}
                {landlord && v.status === "REQUESTED" && <button className="button" name="do" value="confirm">Confirm</button>}
                {!landlord && v.status === "PROPOSED" && <button className="button" name="do" value="accept">Accept this time</button>}
                <button className="button-quiet" name="do" value="cancel">Cancel viewing</button>
              </ActionForm>
            )}
            {open && landlord && (
              <details>
                <summary className="cursor-pointer">Suggest another time</summary>
                <ActionForm action={viewingAction}>
                  {hidden}
                  <label>
                    New time
                    <input type="datetime-local" name="time" required />
                  </label>
                  <button className="button-quiet" name="do" value="propose">Suggest this time</button>
                </ActionForm>
              </details>
            )}
            {open && !landlord && v.property.slots.length > 0 && (
              <details>
                <summary className="cursor-pointer">Change the time</summary>
                <ActionForm action={viewingAction}>
                  {hidden}
                  <label>
                    Open times
                    <select name="slotId">
                      {v.property.slots.map((s) => (
                        <option key={s.id} value={s.id}>{when(s.startsAt)}</option>
                      ))}
                    </select>
                  </label>
                  <button className="button-quiet" name="do" value="move">Move to this time</button>
                </ActionForm>
              </details>
            )}
            {past && v.status === "CONFIRMED" && (
              answered === null ? (
                <ActionForm action={viewingAction}>
                  {hidden}
                  <span>Was the room taken?</span>
                  <button className="button-quiet" name="do" value="took">Yes</button>
                  <button className="button-quiet" name="do" value="not-took">No</button>
                </ActionForm>
              ) : (
                <span className="hint">You answered: {answered ? "taken" : "not taken"}.</span>
              )
            )}
          </section>
        );
      })}
    </>
  );
}
