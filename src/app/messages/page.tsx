import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { inbox } from "@/lib/messages";
import { when } from "@/lib/time";

export default async function Messages() {
  const user = await requireUser();
  const threads = await inbox(user.id);
  return (
    <>
      <h1>Messages</h1>
      {threads.length === 0 && <p>No conversations yet.</p>}
      {threads.map((t) => (
        <Link key={t.id} href={`/messages/${t.id}`} className="card">
          <strong>{t.propertyName}</strong>
          <span>{user.id === t.studentId ? t.landlord.name : t.student.name}</span>
          <span className="hint">{when(t.lastMessageAt)}</span>
          {t._count.messages > 0 && <span className="font-semibold text-brand">{t._count.messages} new</span>}
        </Link>
      ))}
    </>
  );
}
