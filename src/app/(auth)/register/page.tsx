import { ActionForm } from "@/components/ActionForm";
import { registerAction } from "@/lib/actions";

export default function Register() {
  return (
    <>
      <h1>Create an account</h1>
      <p className="hint">You do not need an account to search.</p>
      <ActionForm action={registerAction}>
        <label>
          I am
          <select name="role" defaultValue="LANDLORD">
            <option value="LANDLORD">a landlord or caretaker</option>
            <option value="TENANT">looking for a room</option>
          </select>
        </label>
        <label>
          Your name
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Phone number or email
          <input name="login" required autoComplete="username" />
        </label>
        <label>
          Password (at least 8 characters)
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <button className="button">Create account</button>
      </ActionForm>
    </>
  );
}
