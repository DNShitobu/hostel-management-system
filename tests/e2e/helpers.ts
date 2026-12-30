import { readFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

export const PASSWORD = "local-test-only";

/** A separate browser session that fails the test on any page error. */
export async function person(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, baseURL: "http://127.0.0.1:3100" });
  // Do not hit the public map servers from tests.
  await context.route("**/tile.openstreetmap.org/**", (route) => route.abort());
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`);
  });
  return { page, errors };
}

export async function fits(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${page.url()} scrolls sideways`).toBeLessThanOrEqual(375);
}

export async function signIn(page: Page, login: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Phone number or email").fill(login);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
}

export function image() {
  return sharp({ create: { width: 60, height: 40, channels: 3, background: "#7fa89c" } })
    .png()
    .toBuffer();
}

export function lastCode() {
  const log = readFileSync("test-output/messages.log", "utf8");
  return [...log.matchAll(/code is (\d{6})/g)].at(-1)![1];
}
