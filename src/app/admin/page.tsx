import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Map } from "@/components/Map";
import { dismissReportAction, liftAction, reviewAction, suspendAction } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/rules";
import { fileText, statusText } from "@/lib/status";

export default async function Admin() {
  await requireRole("ADMIN");
  const [pending, reports, published, suspended, threads] = await Promise.all([
    db.property.findMany({
      where: { status: "PENDING" },
      include: { landlord: { select: { name: true, email: true, phone: true } }, rooms: true, files: true },
      orderBy: { lastConfirmedAt: "asc" },
    }),
    db.report.findMany({ where: { resolved: false }, include: { property: true }, orderBy: { id: "asc" } }),
    db.property.findMany({ where: { status: "PUBLISHED" }, orderBy: { name: "asc" } }),
    db.property.findMany({ where: { status: "SUSPENDED" }, orderBy: { name: "asc" } }),
    db.thread.findMany({ where: { reportedAt: { not: null } }, orderBy: { reportedAt: "asc" } }),
  ]);

  return (
    <>
      <h1>Waiting for review ({pending.length})</h1>
      {pending.map((p) => (
        <div key={p.id} className="card">
          <h2>{p.name}</h2>
          <span>{p.address}, {p.area}</span>
          <span className="hint">{p.landlord.name}, {p.landlord.phone ?? p.landlord.email}</span>
          {p.reviewNote && <span className="notice-bad">{p.reviewNote}</span>}
          {p.description && <p>{p.description}</p>}
          {p.rooms.map((r) => (
            <span key={r.id}>
              {r.name}: {r.capacity} in a room, {money(r.pricePesewas)} {r.lettingMode === "BED" ? "per bed" : "whole"}
            </span>
          ))}
          {p.files.map((f) => (
            <a key={f.id} className="link" href={`/files/${f.id}`} target="_blank">{fileText[f.kind]} {f.id}</a>
          ))}
          {p.latitude && p.longitude ? (
            <Map point={{ lat: p.latitude.toNumber(), lng: p.longitude.toNumber() }} />
          ) : (
            <span className="hint">No map location given.</span>
          )}
          <ActionForm action={reviewAction}>
            <input type="hidden" name="propertyId" value={p.id} />
            <label>
              Note to the landlord (needed if you reject)
              <input name="note" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button className="button" name="decision" value="approve">Approve</button>
              <button className="button-quiet" name="decision" value="reject">Reject</button>
            </div>
          </ActionForm>
        </div>
      ))}

      <h2>Reports ({reports.length})</h2>
      {reports.map((r) => (
        <div key={r.id} className="card">
          <strong>{r.property.name}</strong>
          <p>{r.reason}</p>
          <ActionForm action={dismissReportAction}>
            <input type="hidden" name="reportId" value={r.id} />
            <button className="button-quiet">Dismiss report</button>
          </ActionForm>
        </div>
      ))}

      <h2>Reported conversations ({threads.length})</h2>
      {threads.map((t) => (
        <Link key={t.id} href={`/messages/${t.id}`} className="card">
          <strong>{t.propertyName}</strong>
          <span>{t.reportReason}</span>
        </Link>
      ))}

      <h2>Suspended ({suspended.length})</h2>
      {suspended.map((p) => (
        <ActionForm key={p.id} action={liftAction} className="card">
          <input type="hidden" name="propertyId" value={p.id} />
          <strong>{p.name}</strong>
          <span className="hint">{p.reviewNote}</span>
          <button className="button-quiet">Lift suspension and review again</button>
        </ActionForm>
      ))}

      <h2>Published listings</h2>
      {published.map((p) => (
        <ActionForm key={p.id} action={suspendAction} className="card">
          <input type="hidden" name="propertyId" value={p.id} />
          <strong>{p.name}</strong>
          <span className="hint">{statusText[p.status]}</span>
          <label>
            Reason for suspending
            <input name="note" required />
          </label>
          <button className="button-quiet">Suspend</button>
        </ActionForm>
      ))}
    </>
  );
}
