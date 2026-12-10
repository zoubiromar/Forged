import { expect, test, type Page } from "@playwright/test";
import { legacyProgress, seedStorage } from "../e2e/seed";

/** Against a real Supabase project; see playwright.live.config.ts. Leaves one forge-live-…@example.com user behind. */
const EMAIL = `forge-live-${Math.random().toString(36).slice(2, 8)}-ui@example.com`;
const PASSWORD = "forge-live-test-1";

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("forge:state:v1") ?? "null") as { logs: { id: string }[] } | null);

async function fillAccount(scope: Page | ReturnType<Page["getByRole"]>, email: string, password: string) {
  await scope.getByLabel("Email").fill(email);
  await scope.getByLabel("Password", { exact: true }).fill(password);
  await scope.locator("form.acct-form button[type=submit]").click();
}

test("two phones: save existing progress to a new account, log in on another phone, sync a new workout back", async ({ browser }, info) => {
  const firstCtx = await browser.newContext(info.project.use);
  const first = await firstCtx.newPage();
  const before = legacyProgress(12);
  await seedStorage(first, { "forge:state:v1": before });
  await first.goto("/");
  const prompt = first.getByRole("dialog");
  await expect(prompt.getByRole("heading", { name: "Save your 12 workouts?" })).toBeVisible();
  await prompt.getByRole("button", { name: "Create account" }).click();
  await fillAccount(prompt, EMAIL, PASSWORD);
  await expect(first.getByText("Account created. Your 12 workouts are backed up.")).toBeVisible();

  const secondCtx = await browser.newContext(info.project.use);
  const second = await secondCtx.newPage();
  await second.goto("/");
  for (let i = 0; i < 3; i++) await second.getByRole("button", { name: /continue/i }).click();
  await second.getByRole("tab", { name: "Log in" }).click();
  await fillAccount(second, EMAIL, PASSWORD);
  await expect(second.getByText("Welcome back. 12 workouts restored.")).toBeVisible();
  await expect.poll(async () => (await saved(second))?.logs.map((l) => l.id)).toEqual(before.logs.map((l) => l.id));

  await second.getByRole("link", { name: /today's workout/i }).click();
  await second.getByRole("button", { name: "Start workout" }).click();
  const rows = second.locator(".xrow");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  for (let i = 0; i < count; i++) await rows.nth(i).getByRole("checkbox").click();
  await second.locator(".finish-btn").click();
  await expect(second.getByRole("heading", { name: /workout complete/i })).toBeVisible();
  await second.goto("/#/settings");
  await second.getByRole("region", { name: "Account" }).getByRole("button", { name: "Sync now" }).click();
  await expect(second.getByText("Synced", { exact: true })).toBeVisible({ timeout: 15_000 });

  await first.reload();
  await expect.poll(async () => (await saved(first))?.logs.length, { timeout: 15_000 }).toBe(13);
  await first.goto("/#/settings");
  await expect(first.getByRole("region", { name: "Account" }).getByText(EMAIL)).toBeVisible();
  await expect(first.getByRole("region", { name: "Account" }).getByText(/^Synced/)).toBeVisible();

  await firstCtx.close();
  await secondCtx.close();
});
