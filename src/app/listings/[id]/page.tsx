import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Map } from "@/components/Map";
import { reportAction, requestViewingAction, startThreadAction } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import Link from "next/link";
import { publicListing } from "@/lib/listings";
import { AREA_RADIUS_METRES, money } from "@/lib/rules";
import { when } from "@/lib/time";
import { freeSlots, hasUpcoming, place } from "@/lib/viewings";

const who = { ANY: "anyone", FEMALE: "female", MALE: "male" };

export default async function Listing({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? await publicListing(id) : null;
  if (!p) notFound();
  const user = await currentUser();
  const exact = await place(user, p.id);
  const booked = user?.role === "TENANT" && (await hasUpcoming(user.id, p.id));
  const slots = user?.role === "TENANT" && !booked ? await freeSlots(p.id) : [];

  return (
    <>
      {p.photoIds.length > 0 && (
        <div className="flex snap-x gap-2 overflow-x-auto">
          {p.photoIds.map((photo, i) => (
            <img key={photo} src={`/files/${photo}`} alt={`${p.name}, photo ${i + 1}`} className="h-56 w-full shrink-0 snap-center rounded-xl object-cover" />
          ))}
        </div>
      )}
      <h1>{p.name}</h1>
      <p className="hint">{[p.area, p.nearSchool].filter(Boolean).join(", ")}. Checked by our team.</p>
      <p className="font-semibold text-brand">{p.vacancy}</p>

      {p.rooms.map((r) => (
        <div key={r.id} className="card">
          <h2>{r.name}</h2>
          <span>{r.capacity} in a room, for {who[r.genderRule]}</span>
          <span>
            <strong>{money(r.pricePesewas)}</strong> a year {r.lettingMode === "BED" ? "per bed" : "for the whole room"}
          </span>
          <span className="hint">
            {r.lettingMode === "BED" ? `${r.free.beds} of ${r.capacity} beds free` : r.free.rooms ? "Room free" : "Taken"}
          </span>
        </div>
      ))}

      {p.description && <p className="whitespace-pre-line">{p.description}</p>}
      {p.rules && (
        <>
          <h2>House rules</h2>
          <p className="whitespace-pre-line">{p.rules}</p>
        </>
      )}

      {exact && (
        <>
          <h2>Your confirmed viewing</h2>
          <p className="whitespace-pre-line">{exact.address}</p>
          {exact.position && (
            <>
              <Map point={exact.position} />
              <a className="link" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${exact.position.lat},${exact.position.lng}`}>
                Get directions
              </a>
            </>
          )}
          <Link href="/viewings" className="link">See your code and time</Link>
        </>
      )}

      {!exact && p.area_position && (
        <>
          <h2>Where it is</h2>
          <Map point={p.area_position} radius={AREA_RADIUS_METRES} />
          <p className="hint">The circle shows the general area. The exact spot is shared once a viewing is confirmed.</p>
        </>
      )}
      {!user && <Link href="/login" className="button">Sign in to book a viewing or ask a question</Link>}
      {user?.role === "TENANT" && (
        <>
          <h2>Book a viewing</h2>
          {booked ? (
            <Link href="/viewings" className="link">You have a viewing coming up. See it or change the time.</Link>
          ) : (
            slots.length === 0 && <p className="hint">No viewing times are open. Send the landlord a message to ask.</p>
          )}
          {slots.map((s) => (
            <ActionForm key={s.id} action={requestViewingAction}>
              <input type="hidden" name="slotId" value={s.id} />
              <button className="button-quiet">Request {when(s.startsAt)}</button>
            </ActionForm>
          ))}
          <h2>Ask the landlord</h2>
          <ActionForm action={startThreadAction}>
            <input type="hidden" name="propertyId" value={p.id} />
            <label>
              Your question
              <textarea name="body" required rows={3} maxLength={1000} />
            </label>
            <p className="hint">Keep talk and payment on the site. Phone numbers and links are hidden.</p>
            <button className="button">Send message</button>
          </ActionForm>
        </>
      )}

      <details className="card">
        <summary className="cursor-pointer">Report this listing</summary>
        <ActionForm action={reportAction}>
          <input type="hidden" name="propertyId" value={p.id} />
          <label>
            What is wrong?
            <textarea name="reason" required rows={3} />
          </label>
          <button className="button-quiet">Send report</button>
        </ActionForm>
      </details>
    </>
  );
}
