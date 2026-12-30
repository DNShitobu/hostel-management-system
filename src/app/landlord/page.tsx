import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { PropertyFields } from "@/components/PropertyFields";
import { createPropertyAction } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPublic, vacancyLabel } from "@/lib/rules";
import { statusText } from "@/lib/status";

export default async function Landlord() {
  const user = await requireRole("LANDLORD");
  const properties = await db.property.findMany({
    where: { landlordId: user.id },
    include: { rooms: { include: { units: true } } },
    orderBy: { id: "desc" },
  });

  return (
    <>
      <h1>My properties</h1>
      {properties.map((p) => (
        <Link key={p.id} href={`/landlord/${p.id}`} className="card">
          <h2>{p.name}</h2>
          <span>{vacancyLabel(p.rooms)}</span>
          <span className="hint">
            {statusText[p.status]}
            {p.status === "PUBLISHED" && !isPublic(p) && ". Hidden until you confirm your vacancies"}
          </span>
        </Link>
      ))}
      <details className="card" open={properties.length === 0}>
        <summary className="cursor-pointer font-semibold">Add a property</summary>
        <ActionForm action={createPropertyAction}>
          <PropertyFields />
          <button className="button">Save and add rooms</button>
        </ActionForm>
      </details>
    </>
  );
}
