"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import * as account from "./account";
import * as auth from "./auth";
import { db } from "./db";
import * as listings from "./listings";
import { saveUpload } from "./storage";

export type State = { error?: string; ok?: string } | null;

/** Turns expected refusals into a message on the form. Anything else still fails loudly. */
async function attempt(work: () => Promise<string | void>): Promise<State> {
  try {
    const ok = await work();
    revalidatePath("/", "layout");
    return { ok: ok || "" };
  } catch (error) {
    if (error instanceof listings.Refused) return { error: error.message };
    if (error instanceof ZodError) return { error: error.issues[0].message };
    throw error;
  }
}

const fields = (form: FormData) => Object.fromEntries(form);
/** An id from a form. Anything that is not a positive whole number matches nothing. */
const number = (form: FormData, name: string) => {
  const value = Number(form.get(name));
  return Number.isSafeInteger(value) && value > 0 && value < 2 ** 31 ? value : 0;
};
const home = (role: string) => (role === "ADMIN" ? "/admin" : role === "LANDLORD" ? "/landlord" : "/");

export async function registerAction(_: State, form: FormData) {
  let role = "";
  const state = await attempt(async () => {
    role = await auth.register(fields(form));
  });
  if (role) redirect(home(role));
  return state;
}

export async function signInAction(_: State, form: FormData) {
  let role = "";
  const state = await attempt(async () => {
    role = await auth.signIn(String(form.get("login")), String(form.get("password")));
  });
  if (role) redirect(home(role));
  return state;
}

export async function signOutAction() {
  await auth.signOut();
  redirect("/");
}

export async function createPropertyAction(_: State, form: FormData) {
  let id = 0;
  const state = await attempt(async () => {
    id = await listings.createProperty(await auth.currentUser(), fields(form));
  });
  if (id) redirect(`/landlord/${id}`);
  return state;
}

export async function updatePropertyAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.updateProperty(await auth.currentUser(), number(form, "propertyId"), fields(form));
    return "Saved.";
  });
}

export async function addRoomAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.addRoom(await auth.currentUser(), number(form, "propertyId"), fields(form));
    return "Room added.";
  });
}

export async function setPriceAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.setPrice(await auth.currentUser(), number(form, "roomId"), form.get("price"));
    return "Price saved.";
  });
}

export async function removeRoomAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.removeRoom(await auth.currentUser(), number(form, "roomId"));
  });
}

export async function setOccupiedAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.setOccupied(await auth.currentUser(), number(form, "unitId"), form.get("occupied") === "true");
  });
}

export async function confirmVacanciesAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.confirmVacancies(await auth.currentUser(), number(form, "propertyId"));
    return "Thank you. Your listing stays visible for 30 days.";
  });
}

export async function uploadAction(_: State, form: FormData) {
  return attempt(async () => {
    const propertyId = number(form, "propertyId");
    const kind = String(form.get("kind"));
    if (kind !== "PHOTO" && kind !== "ID_DOCUMENT" && kind !== "OWNERSHIP") throw new listings.Refused("Unknown file type.");
    await listings.owned(await auth.currentUser(), propertyId);
    if ((await db.storedFile.count({ where: { propertyId } })) >= 20) throw new listings.Refused("That is the most files one property can hold.");
    const saved = await saveUpload(form.get("file"), kind);
    await db.storedFile.create({ data: { propertyId, kind, ...saved } });
    await listings.backToReview(propertyId);
    return "Uploaded.";
  });
}

export async function submitAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.submitProperty(await auth.currentUser(), number(form, "propertyId"));
    return "Sent for review.";
  });
}

export async function reviewAction(_: State, form: FormData) {
  return attempt(async () => {
    const approve = form.get("decision") === "approve";
    await listings.review(await auth.currentUser(), number(form, "propertyId"), approve, String(form.get("note") ?? ""));
  });
}

export async function suspendAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.suspend(await auth.currentUser(), number(form, "propertyId"), String(form.get("note") ?? ""));
  });
}

export async function removeFileAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.removeFile(await auth.currentUser(), number(form, "fileId"));
  });
}

export async function liftAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.liftSuspension(await auth.currentUser(), number(form, "propertyId"));
  });
}

export async function dismissReportAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.dismissReport(await auth.currentUser(), number(form, "reportId"));
  });
}

export async function requestResetAction(_: State, form: FormData) {
  return attempt(async () => {
    await account.requestReset(String(form.get("login") ?? ""));
    return "If that account exists, we have sent it a code.";
  });
}

export async function resetPasswordAction(_: State, form: FormData) {
  return attempt(async () => {
    await account.resetPassword(String(form.get("login") ?? ""), String(form.get("code") ?? ""), String(form.get("password") ?? ""));
    return "Password changed. You can sign in now.";
  });
}

export async function deleteAccountAction(_: State, form: FormData) {
  let gone = false;
  const state = await attempt(async () => {
    const user = await auth.currentUser();
    if (!user) throw new listings.Refused("Sign in first.");
    if (form.get("confirm") !== "yes") throw new listings.Refused("Tick the box to confirm.");
    await account.deleteAccount(user.id, String(form.get("password") ?? ""));
    await auth.signOut();
    gone = true;
  });
  if (gone) redirect("/?deleted=1");
  return state;
}

export async function reportAction(_: State, form: FormData) {
  return attempt(async () => {
    await listings.reportListing(number(form, "propertyId"), form.get("reason"));
    return "Thank you. Our team will check this listing.";
  });
}
