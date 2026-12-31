import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { PropertyFields } from "@/components/PropertyFields";
import { StayOpen } from "@/components/StayOpen";
import { ViewingTimes } from "@/components/ViewingTimes";
import {
  addRoomAction,
  confirmVacanciesAction,
  removeFileAction,
  removeRoomAction,
  setOccupiedAction,
  setPriceAction,
  submitAction,
  updatePropertyAction,
  uploadAction,
} from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManage } from "@/lib/rules";
import { fileText, statusText } from "@/lib/status";

export default async function Manage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("LANDLORD");
  const id = Number((await params).id);
  const p = Number.isInteger(id)
    ? await db.property.findUnique({
        where: { id },
        include: { rooms: { include: { units: true }, orderBy: { id: "asc" } }, files: true },
      })
    : null;
  if (!p || !canManage(user, p)) notFound();
  const hidden = <input type="hidden" name="propertyId" value={p.id} />;

  return (
    <>
      <h1>{p.name}</h1>
      <p className="notice-good">
        {statusText[p.status]}
        {p.reviewNote && `: ${p.reviewNote}`}
      </p>

      <ActionForm action={confirmVacanciesAction}>
        {hidden}
        <p className="hint">Last confirmed {p.lastConfirmedAt.toLocaleDateString("en-GB")}. Listings are hidden after 30 days.</p>
        <button className="button-quiet">My vacancies are up to date</button>
      </ActionForm>

      <h2>Rooms</h2>
      {p.rooms.map((r) => (
        <div key={r.id} className="card">
          <strong>
            {r.name}: {r.capacity} in a room, let {r.lettingMode === "BED" ? "by bed space" : "whole"}
          </strong>
          {r.units.map((u) => (
            <ActionForm key={u.id} action={setOccupiedAction} className="flex items-center justify-between gap-3">
              <input type="hidden" name="unitId" value={u.id} />
              <input type="hidden" name="occupied" value={String(!u.occupied)} />
              <span>
                {u.label}: <strong>{u.occupied ? "Taken" : "Free"}</strong>
              </span>
              <button className="button-quiet">{u.occupied ? "Mark free" : "Mark taken"}</button>
            </ActionForm>
          ))}
          <ActionForm action={setPriceAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="roomId" value={r.id} />
            <label className="flex-1">
              GH₵ a year
              <input name="price" inputMode="decimal" defaultValue={r.pricePesewas / 100} />
            </label>
            <button className="button-quiet">Save price</button>
          </ActionForm>
          <ActionForm action={removeRoomAction}>
            <input type="hidden" name="roomId" value={r.id} />
            <button className="link">Remove room</button>
          </ActionForm>
        </div>
      ))}
      <StayOpen initiallyOpen={p.rooms.length === 0}>
        <summary className="cursor-pointer font-semibold">Add a room</summary>
        <ActionForm action={addRoomAction}>
          {hidden}
          <label>
            Room name or number
            <input name="name" required />
          </label>
          <label>
            People in the room
            <input name="capacity" type="number" min={1} max={20} required defaultValue={2} />
          </label>
          <label>
            How do you let it?
            <select name="lettingMode" defaultValue="BED">
              <option value="BED">By bed space</option>
              <option value="WHOLE">The whole room</option>
            </select>
          </label>
          <label>
            Who is it for?
            <select name="genderRule" defaultValue="ANY">
              <option value="ANY">Anyone</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </label>
          <label>
            Price in GH₵ a year (per bed or per room, as you let it)
            <input name="price" inputMode="decimal" required />
          </label>
          <button className="button">Add room</button>
        </ActionForm>
      </StayOpen>

      <ViewingTimes propertyId={p.id} landlordId={p.landlordId} />

      <h2>Photos and documents</h2>
      <p className="hint">Documents are seen only by you and our review team.</p>
      <ul className="stack">
        {p.files.map((f) => (
          <li key={f.id}>
            <ActionForm action={removeFileAction} className="flex flex-wrap items-center justify-between gap-3">
              <input type="hidden" name="fileId" value={f.id} />
              <a className="link" href={`/files/${f.id}`} target="_blank">{fileText[f.kind]} {f.id}</a>
              <button className="button-quiet" aria-label={`Remove ${fileText[f.kind]} ${f.id}`}>Remove</button>
            </ActionForm>
          </li>
        ))}
      </ul>
      {(["PHOTO", "ID_DOCUMENT", "OWNERSHIP"] as const).map((kind) => (
        <ActionForm key={kind} action={uploadAction} className="card">
          {hidden}
          <input type="hidden" name="kind" value={kind} />
          <label>
            {fileText[kind]} (up to 10 MB)
            <input type="file" name="file" required accept={kind === "PHOTO" ? "image/*" : "image/*,application/pdf"} />
          </label>
          <button className="button-quiet">Upload</button>
        </ActionForm>
      ))}

      <details className="card">
        <summary className="cursor-pointer font-semibold">Edit details and map location</summary>
        <p className="hint">Changing the name, area, address or location sends the listing back for review.</p>
        <ActionForm action={updatePropertyAction}>
          {hidden}
          <PropertyFields
            values={{ ...p, latitude: p.latitude?.toString() ?? "", longitude: p.longitude?.toString() ?? "" , nearSchool: p.nearSchool }}
          />
          <button className="button">Save changes</button>
        </ActionForm>
      </details>

      {(p.status === "DRAFT" || p.status === "REJECTED") && (
        <ActionForm action={submitAction}>
          {hidden}
          <button className="button">Send for review</button>
        </ActionForm>
      )}
    </>
  );
}
