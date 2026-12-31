import { expect, test } from "@playwright/test";
import { PASSWORD, fits, image, lastCode, person, signIn, signOut } from "./helpers";

test.describe.configure({ mode: "serial" });

test("landlord lists, admin approves, visitor finds", async ({ browser }) => {
  const landlord = await person(browser);
  const { page } = landlord;

  await page.goto("/register");
  await page.getByLabel("Your name").fill("Kofi Landlord");
  await page.getByLabel("Phone number or email").fill("+233 24 111 1111");
  await page.getByLabel("Password (at least 8 characters)").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "My properties" })).toBeVisible();
  await fits(page);

  await page.getByLabel("Property name").fill("Unity Hostel");
  await page.getByLabel("Area", { exact: true }).fill("East Gate");
  await page.getByLabel("Address (not shown to the public)").fill("9 Sample Close");
  await page.getByLabel("Description").fill("Call 0240 000 000. Quiet rooms.");
  await page.getByLabel("Latitude").fill("5.651234");
  await page.getByLabel("Longitude").fill("-0.187654");
  await page.getByRole("button", { name: "Save and add rooms" }).click();
  await expect(page.getByRole("heading", { name: "Unity Hostel" })).toBeVisible();

  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Add at least one room first.")).toBeVisible();

  await page.getByLabel("Room name or number").fill("Room 1");
  await page.getByLabel("Price in GH₵ a year (per bed or per room, as you let it)").fill("2800");
  await page.getByRole("button", { name: "Add room" }).click();
  await expect(page.getByText("Bed 1: Free")).toBeVisible();

  for (const label of ["Photo", "ID document", "Proof you may let it"]) {
    const input = page.getByLabel(`${label} (up to 10 MB)`);
    await input.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await image() });
    const form = page.locator("form", { has: input });
    await form.getByRole("button", { name: "Upload" }).click();
    await expect(form.getByText("Uploaded.")).toBeVisible();
  }
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();
  await fits(page);

  const visitor = await person(browser);
  await visitor.page.goto("/?q=east");
  await expect(visitor.page.getByText("No vacant rooms match")).toBeVisible();

  const admin = await person(browser);
  await signIn(admin.page, "admin@example.test");
  await expect(admin.page.getByRole("heading", { name: "Waiting for review (1)" })).toBeVisible();
  await fits(admin.page);
  await admin.page.getByRole("button", { name: "Approve" }).click();
  await expect(admin.page.getByRole("heading", { name: "Waiting for review (0)" })).toBeVisible();

  await visitor.page.goto("/?q=east&maxPrice=3000");
  await visitor.page.getByRole("link", { name: /Unity Hostel/ }).click();
  await expect(visitor.page.getByRole("heading", { name: "Unity Hostel" })).toBeVisible();
  await expect(visitor.page.getByText("Call [number hidden]. Quiet rooms.")).toBeVisible();
  const html = await visitor.page.content();
  expect(html).not.toContain("9 Sample Close");
  expect(html).not.toContain("5.651234");
  await fits(visitor.page);

  // Documents are private; the photo is public.
  expect((await visitor.page.request.get((await visitor.page.locator("img").first().getAttribute("src"))!)).status()).toBe(200);
  await page.reload();
  const idLink = (await page.getByRole("link", { name: /ID document/ }).getAttribute("href"))!;
  expect((await visitor.page.request.get(idLink)).status()).toBe(404);
  expect((await page.request.get(idLink)).status()).toBe(200);

  // Report, then suspend, lift and approve again.
  await visitor.page.getByText("Report this listing").click();
  await visitor.page.getByLabel("What is wrong?").fill("These photos are not of this place.");
  await visitor.page.getByRole("button", { name: "Send report" }).click();
  await expect(visitor.page.getByText("Our team will check")).toBeVisible();

  await admin.page.reload();
  await expect(admin.page.getByRole("heading", { name: "Reports (1)" })).toBeVisible();
  await admin.page.getByRole("button", { name: "Dismiss report" }).click();
  await expect(admin.page.getByRole("heading", { name: "Reports (0)" })).toBeVisible();
  await admin.page.getByLabel("Reason for suspending").fill("Checking ownership");
  await admin.page.getByRole("button", { name: "Suspend" }).click();
  await expect(admin.page.getByRole("heading", { name: "Suspended (1)" })).toBeVisible();
  expect((await visitor.page.goto(visitor.page.url()))!.status()).toBe(404);
  await admin.page.getByRole("button", { name: /Lift suspension/ }).click();
  await admin.page.getByRole("button", { name: "Approve" }).click();
  await expect(admin.page.getByRole("heading", { name: "Waiting for review (0)" })).toBeVisible();

  // Vacancies and files.
  await page.reload();
  await page.getByRole("button", { name: "Mark taken" }).first().click();
  await expect(page.getByText("Bed 1: Taken")).toBeVisible();
  await page.getByRole("button", { name: "My vacancies are up to date" }).click();
  await expect(page.getByText("stays visible for 30 days")).toBeVisible();
  await page.getByRole("button", { name: /Remove ID document/ }).click();
  await expect(page.getByText("Upload a replacement")).toBeVisible();
  await page.getByRole("button", { name: /Remove Photo/ }).click();
  await expect(page.getByRole("link", { name: /^Photo/ })).toHaveCount(0);

  await visitor.page.goto("/");
  await expect(visitor.page.getByText("1 bed free")).toBeVisible();

  expect([...landlord.errors, ...admin.errors, ...visitor.errors]).toEqual([]);
});

test("wrong password, reset, and account deletion", async ({ browser }) => {
  const { page, errors } = await person(browser);

  await signIn(page, "0241111111", "not-the-password");
  await expect(page.getByText("do not match")).toBeVisible();

  await page.getByRole("link", { name: "Forgot your password?" }).click();
  // The sign-in page has a field with the same label, so wait for the new page.
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Phone number or email", { exact: true }).fill("0241111111");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByText("we have sent it a code")).toBeVisible();
  await page.getByLabel("Phone number or email again").fill("0241111111");
  await page.getByLabel("Code").fill(lastCode());
  await page.getByLabel("New password (at least 8 characters)").fill("a-new-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();
  await fits(page);

  await signIn(page, "0241111111", "a-new-password");
  await expect(page.getByRole("heading", { name: "My properties" })).toBeVisible();
  await page.getByRole("link", { name: "Account" }).click();
  await page.getByText("Delete my account").click();
  await page.getByLabel("Your password").fill("a-new-password");
  await page.getByRole("checkbox").check();
  await fits(page);
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByText("Your account has been deleted.")).toBeVisible();
  await expect(page.getByText("No vacant rooms match")).toBeVisible();
  await signIn(page, "0241111111", "a-new-password");
  await expect(page.getByText("do not match")).toBeVisible();
  expect(errors).toEqual([]);
});

test("protected pages turn strangers away", async ({ browser }) => {
  const { page } = await person(browser);
  for (const path of ["/admin", "/landlord", "/landlord/1", "/account", "/viewings", "/messages", "/messages/1"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  expect((await page.goto("/listings/999999"))!.status()).toBe(404);
  expect((await page.goto("/listings/abc"))!.status()).toBe(404);
  await page.goto("/?maxPrice=abc&gender=X");
  await expect(page.getByRole("heading", { name: "Find a room near campus" })).toBeVisible();
  await signIn(page, "admin@example.test");
  await signOut(page);
});
