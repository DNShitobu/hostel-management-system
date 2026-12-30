import { ActionForm } from "@/components/ActionForm";
import { deleteAccountAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";

export default async function Account() {
  const user = await requireUser();
  return (
    <>
      <h1>Your account</h1>
      <p>{user.name}</p>
      {user.role !== "ADMIN" && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">Delete my account</summary>
          <p>
            This removes your name, phone or email, your properties and every file you uploaded. Messages you sent stay
            with the other person, shown as from a deleted user. It cannot be undone.
          </p>
          <ActionForm action={deleteAccountAction}>
            <label>
              Your password
              <input name="password" type="password" required autoComplete="current-password" />
            </label>
            <label className="!flex-row items-center gap-2">
              <input type="checkbox" name="confirm" value="yes" required className="!w-auto" />
              I understand this cannot be undone
            </label>
            <button className="button">Delete account</button>
          </ActionForm>
        </details>
      )}
    </>
  );
}
