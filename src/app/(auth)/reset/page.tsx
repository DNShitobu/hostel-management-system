import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { requestResetAction, resetPasswordAction } from "@/lib/actions";

export default function Reset() {
  return (
    <>
      <h1>Reset your password</h1>
      <h2>1. Get a code</h2>
      <ActionForm action={requestResetAction}>
        <label>
          Phone number or email
          <input name="login" required autoComplete="username" />
        </label>
        <button className="button-quiet">Send me a code</button>
      </ActionForm>
      <h2>2. Choose a new password</h2>
      <ActionForm action={resetPasswordAction}>
        <label>
          Phone number or email again
          <input name="login" required autoComplete="username" />
        </label>
        <label>
          Code
          <input name="code" required inputMode="numeric" autoComplete="one-time-code" />
        </label>
        <label>
          New password (at least 8 characters)
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <button className="button">Change password</button>
      </ActionForm>
      <Link href="/login" className="link">Back to sign in</Link>
    </>
  );
}
