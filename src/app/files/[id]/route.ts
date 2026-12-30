import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canSeeFile } from "@/lib/rules";
import { readUpload } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const file = Number.isInteger(id) ? await db.storedFile.findUnique({ where: { id }, include: { property: true } }) : null;
  // "Not found" either way, so nobody can learn which documents exist.
  if (!file || !canSeeFile(await currentUser(), file.kind, file.property)) return new Response("Not found", { status: 404 });
  const data = await readUpload(file.path).catch(() => null);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": file.mimeType === "application/pdf" ? `attachment; filename="document-${id}.pdf"` : "inline",
      "Cache-Control": "private, no-store",
    },
  });
}
