import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Map } from "@/components/Map";
import { reportAction } from "@/lib/actions";
import { publicListing } from "@/lib/listings";
import { AREA_RADIUS_METRES, money } from "@/lib/rules";

const who = { ANY: "anyone", FEMALE: "female", MALE: "male" };

export default async function Listing({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? await publicListing(id) : null;
  if (!p) notFound();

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

      {p.area_position && (
        <>
          <h2>Where it is</h2>
          <Map point={p.area_position} radius={AREA_RADIUS_METRES} />
          <p className="hint">The circle shows the general area. The exact spot is shared once a viewing is confirmed.</p>
        </>
      )}
      <p className="notice-good">Booking viewings and messaging are coming in the next release.</p>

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
