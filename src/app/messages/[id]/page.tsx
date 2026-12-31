import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { closeThreadReportAction, reportThreadAction, sendMessageAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { Refused } from "@/lib/errors";
import { open } from "@/lib/messages";
import { when } from "@/lib/time";

export default async function Conversation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ hidden?: string }>;
}) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const thread = await open(user, id).catch((error) => {
    if (error instanceof Refused) notFound();
    throw error;
  });
  const admin = user.role === "ADMIN";

  return (
    <>
      <h1>{thread.propertyName}</h1>
      <p className="hint">
        {thread.student.name} and {thread.landlord.name}. Messages are kept and cannot be changed. Our team reads a
        conversation only if it is reported.
      </p>
      {(await searchParams).hidden && (
        <p className="notice-bad" role="status">
          We hid the contact details in your message: they are shared only after rent is paid through the platform.
        </p>
      )}
      {thread.messages.map((m) => (
        <div key={m.id} className={`card ${m.senderId === user.id ? "ml-8 bg-soft" : "mr-8"}`}>
          <span className="hint">
            {m.sender.name}, {when(m.createdAt)}
          </span>
          <p className="whitespace-pre-line break-words">{m.body}</p>
        </div>
      ))}

      {admin ? (
        <>
          <p className="notice-bad">Reported: {thread.reportReason}</p>
          <ActionForm action={closeThreadReportAction}>
            <input type="hidden" name="threadId" value={thread.id} />
            <button className="button-quiet">Close this report</button>
          </ActionForm>
        </>
      ) : (
        <>
          <ActionForm action={sendMessageAction}>
            <input type="hidden" name="threadId" value={thread.id} />
            <label>
              Message
              <textarea name="body" required rows={3} maxLength={1000} />
            </label>
            <button className="button" data-reset>Send</button>
          </ActionForm>
          <details className="card">
            <summary className="cursor-pointer">Report this conversation</summary>
            <ActionForm action={reportThreadAction}>
              <input type="hidden" name="threadId" value={thread.id} />
              <label>
                What is wrong?
                <textarea name="reason" required rows={3} />
              </label>
              <button className="button-quiet">Report</button>
            </ActionForm>
          </details>
        </>
      )}
    </>
  );
}
