import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { Refused } from "./errors";

export type State = { error?: string; ok?: string } | null;

/** Turns expected refusals into a message on the form. Anything else still fails loudly. */
export async function attempt(work: () => Promise<string | void>): Promise<State> {
  try {
    const ok = await work();
    revalidatePath("/", "layout");
    return { ok: ok || "" };
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    if (error instanceof ZodError) return { error: error.issues[0].message };
    throw error;
  }
}

export const fields = (form: FormData) => Object.fromEntries(form);

/** An id from a form. Anything that is not a positive whole number matches nothing. */
export const number = (form: FormData, name: string) => {
  const value = Number(form.get(name));
  return Number.isSafeInteger(value) && value > 0 && value < 2 ** 31 ? value : 0;
};
