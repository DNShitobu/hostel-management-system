import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { signInAction } from "@/lib/actions";

export default function Login() {
  return (
    <>
      <h1>Sign in</h1>
      <ActionForm action={signInAction}>
        <label>
          Phone number or email
          <input name="login" required autoComplete="username" />
        </label>
        <label>
          Password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button className="button">Sign in</button>
      </ActionForm>
      <Link href="/reset" className="link">Forgot your password?</Link>
      <Link href="/register" className="link">Create an account</Link>
    </>
  );
}
