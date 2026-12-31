import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PASSWORD, fits, person, signIn } from "./helpers";
import bcrypt from "bcryptjs";

test("offer a time, book, confirm, message, arrive, answer", async ({ browser }) => {
  const db = new PrismaClient();
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const owner = await db.user.create({ data: { name: "Yaw Owner", phone: "0242222222", role: "LANDLORD", passwordHash } });
  await db.user.create({ data: { name: "Ama Student", phone: "0243333333", role: "TENANT", passwordHash } });
  const property = await db.property.create({
    data: {
      landlordId: owner.id, name: "Harmony Hostel", area: "West Gate", address: "4 Hidden Lane", description: "", rules: "",
      latitude: 5.6412, longitude: -0.1923, status: "PUBLISHED",
      rooms: { create: { name: "A1", capacity: 1, lettingMode: "WHOLE", pricePesewas: 200000, units: { create: { label: "Whole room" } } } },
    },
  });
  const listing = `/listings/${property.id}`;

  const visitor = await person(browser);
  await visitor.page.goto(listing);
  await expect(visitor.page.getByRole("link", { name: /Sign in to book/ })).toBeVisible();

  const landlord = await person(browser);
  const lp = landlord.page;
  await signIn(lp, "0242222222");
  await lp.getByRole("link", { name: "Harmony Hostel" }).click();
  await lp.getByLabel("I accept the landlord terms").check();
  await lp.getByRole("button", { name: "Accept", exact: true }).click();
  const offer = lp.getByLabel("Offer a viewing time (Ghana time)");
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 11);
  await offer.fill(`${inDays(3)}10:00`);
  await lp.getByRole("button", { name: "Add time" }).click();
  await expect(lp.getByText("Time added.")).toBeVisible();
  await offer.fill(`${inDays(4)}15:30`);
  await lp.getByRole("button", { name: "Add time" }).click();
  await expect(lp.getByRole("button", { name: /Remove time/ })).toHaveCount(2);
  await fits(lp);

  const student = await person(browser);
  const sp = student.page;
  await signIn(sp, "0243333333");
  await expect(sp.getByRole("heading", { name: "Find a room near campus" })).toBeVisible();
  await sp.goto(listing);
  await sp.getByRole("button", { name: /Request .*10:00/ }).click();
  // One viewing per property, so the other times give way to a link.
  await expect(sp.getByRole("link", { name: /You have a viewing coming up/ })).toBeVisible();
  await expect(sp.getByRole("button", { name: /^Request/ })).toHaveCount(0);
  expect(await sp.content()).not.toContain("4 Hidden Lane");
  await sp.getByLabel("Your question").fill("Is water included? Call me on 024 333 3333");
  await sp.getByRole("button", { name: "Send message" }).click();
  await expect(sp.getByText("We hid the contact details")).toBeVisible();
  await expect(sp.getByText("Call me on [number hidden]")).toBeVisible();
  await fits(sp);

  await lp.reload();
  await expect(lp.getByRole("link", { name: "Messages (1)" })).toBeVisible();
  await lp.getByRole("link", { name: "Messages (1)" }).click();
  await lp.getByRole("link", { name: /Harmony Hostel/ }).click();
  await lp.getByLabel("Message", { exact: true }).fill("Yes, water is included.");
  await lp.getByRole("button", { name: "Send" }).click();
  await expect(lp.getByText("Yes, water is included.")).toBeVisible();
  await expect(lp.getByLabel("Message", { exact: true })).toHaveValue("");

  await lp.getByRole("link", { name: "Viewings", exact: true }).click();
  await expect(lp.getByText("Waiting for you to confirm")).toBeVisible();
  await lp.getByRole("button", { name: "Confirm" }).click();
  await expect(lp.getByText("Confirmed", { exact: true })).toBeVisible();
  await fits(lp);

  await sp.goto("/viewings");
  const code = /\d{6}/.exec(await sp.getByText("Your code:").innerText())![0];
  expect(await lp.content()).not.toContain(code);
  await fits(sp);
  await sp.goto(listing);
  await expect(sp.getByText("4 Hidden Lane")).toBeVisible();
  await expect(sp.getByRole("link", { name: "Get directions" })).toHaveAttribute("href", /5\.6412%2C-0\.1923|5\.6412,-0\.1923/);
  await fits(sp);

  // Move to the other time, which needs confirming again.
  await sp.goto("/viewings");
  await sp.getByText("Change the time").click();
  await sp.getByRole("button", { name: "Move to this time" }).click();
  await expect(sp.getByText("Waiting for confirmation")).toBeVisible();
  await lp.goto("/viewings");
  await lp.getByText("Suggest another time").click();
  await lp.getByLabel("New time").fill(`${inDays(5)}09:00`);
  await lp.getByRole("button", { name: "Suggest this time" }).click();
  await expect(lp.getByText("Waiting for the student")).toBeVisible();
  await sp.reload();
  await sp.getByRole("button", { name: "Accept this time" }).click();
  await expect(sp.getByText("Your code:")).toBeVisible();
  const newCode = /\d{6}/.exec(await sp.getByText("Your code:").innerText())![0];

  await lp.goto(`/landlord/${property.id}`);
  await lp.getByLabel("Student's code, when they arrive").fill(newCode);
  await lp.getByRole("button", { name: "Record arrival" }).click();
  await expect(lp.getByText("Arrival recorded.")).toBeVisible();

  // Move the viewing into the past to reach the follow-up question.
  await db.viewing.updateMany({ where: { propertyId: property.id }, data: { startsAt: new Date(Date.now() - 3_600_000) } });
  await sp.reload();
  await sp.getByRole("button", { name: "Yes" }).click();
  await expect(sp.getByText("You answered: taken.")).toBeVisible();

  // Report the conversation; only then can the administrator read it.
  const thread = await db.thread.findFirstOrThrow({ where: { propertyId: property.id } });
  const admin = await person(browser);
  await signIn(admin.page, "admin@example.test");
  await expect(admin.page.getByRole("heading", { name: /Waiting for review/ })).toBeVisible();
  expect((await admin.page.goto(`/messages/${thread.id}`))!.status()).toBe(404);
  await sp.goto(`/messages/${thread.id}`);
  await sp.getByText("Report this conversation").click();
  await sp.getByLabel("What is wrong?").fill("Asked me to pay in cash");
  await sp.getByRole("button", { name: "Report", exact: true }).click();
  await expect(sp.getByText("Our team can now read")).toBeVisible();
  await admin.page.goto("/admin");
  await admin.page.getByRole("link", { name: /Asked me to pay in cash/ }).click();
  await expect(admin.page.getByText("Yes, water is included.")).toBeVisible();
  await admin.page.getByRole("button", { name: "Close this report" }).click();
  await fits(admin.page);

  expect([...visitor.errors, ...landlord.errors, ...student.errors]).toEqual([]);
  await db.$disconnect();
});
