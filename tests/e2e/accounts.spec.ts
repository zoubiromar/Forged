import { expect, test, type Page } from "@playwright/test";
import { legacyProgress, seedStorage } from "./seed";
import { FakeSupabase } from "./supabase-mock";

type Log = { id: string; finishedAt: number; updatedAt?: number } & Record<string, unknown>;
type Saved = { logs: Log[]; settings: { name: string }; onboarded: boolean };

const EMAIL = "omar@example.com";
const PASSWORD = "forge-strong-1";

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("forge:state:v1") ?? "null") as Saved | null);
const ids = (s: Saved | null | undefined) => s?.logs.map((l) => l.id);
const cloud = (fake: FakeSupabase, email = EMAIL) => fake.rowFor(email)?.state as Saved | undefined;

async function fillAccount(scope: ReturnType<Page["getByRole"]> | Page, email: string, password: string) {
  await scope.getByLabel("Email").fill(email);
  await scope.getByLabel("Password", { exact: true }).fill(password);
  await scope.locator("form.acct-form button[type=submit]").click();
}

async function finishTodaysWorkout(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: /today's workout/i }).click();
  await page.getByRole("button", { name: "Start workout" }).click();
  const rows = page.locator(".xrow");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  for (let i = 0; i < count; i++) await rows.nth(i).getByRole("checkbox").click();
  await page.locator(".finish-btn").click();
  await expect(page.getByRole("heading", { name: /workout complete/i })).toBeVisible();
}

test("existing progress: the next load offers to save it, and a new account gets every workout unchanged", async ({ page }) => {
  const fake = new FakeSupabase();
  await fake.install(page);
  const before = legacyProgress(12);
  await seedStorage(page, { "forge:state:v1": before });
  await page.goto("/");

  const prompt = page.getByRole("dialog");
  await expect(prompt.getByRole("heading", { name: "Save your 12 workouts?" })).toBeVisible();
  await expect(prompt).toContainText("You have 12 workouts on this phone.");
  await prompt.getByRole("button", { name: "Create account" }).click();
  await fillAccount(prompt, EMAIL, PASSWORD);
  await expect(page.getByText("Account created. Your 12 workouts are backed up.")).toBeVisible();

  const row = fake.rowFor(EMAIL)!;
  expect(row.version).toBe(1);
  const up = row.state as Saved;
  expect(ids(up)).toEqual(ids(before as Saved));
  up.logs.forEach((log, i) => {
    const { updatedAt, ...rest } = log;
    expect(rest).toEqual(before.logs[i]);
    expect(updatedAt).toBe(before.logs[i].finishedAt);
  });
  expect(up.settings).toEqual(before.settings);
  expect(up.onboarded).toBe(true);

  await expect.poll(async () => ids(await saved(page))).toEqual(ids(before as Saved));
  await expect(page.getByRole("button", { name: /not backed up/i })).toHaveCount(0);

  await page.reload();
  await expect(page.locator(".home-title")).toContainText("Omar");
  await page.waitForTimeout(1000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/#/settings");
  const account = page.getByRole("region", { name: "Account" });
  await expect(account.getByText(EMAIL)).toBeVisible();
  await expect(account.getByText(/^Synced/)).toBeVisible();
  expect(ids(await saved(page))).toEqual(ids(before as Saved));
});

test("a new phone that logs in gets the progress, and new workouts sync both ways", async ({ browser }, info) => {
  const fake = new FakeSupabase();
  const firstCtx = await browser.newContext(info.project.use);
  await fake.install(firstCtx);
  const first = await firstCtx.newPage();
  const before = legacyProgress(12);
  await seedStorage(first, { "forge:state:v1": before });
  await first.goto("/");
  await first.getByRole("dialog").getByRole("button", { name: "Create account" }).click();
  await fillAccount(first.getByRole("dialog"), EMAIL, PASSWORD);
  await expect(first.getByText(/Account created/)).toBeVisible();

  const secondCtx = await browser.newContext(info.project.use);
  await fake.install(secondCtx);
  const second = await secondCtx.newPage();
  await second.goto("/");
  for (let i = 0; i < 3; i++) await second.getByRole("button", { name: /continue/i }).click();
  await expect(second.getByRole("heading", { name: /save your progress/i })).toBeVisible();
  await second.getByRole("tab", { name: "Log in" }).click();
  await fillAccount(second, EMAIL, "not-my-password");
  await expect(second.getByRole("alert")).toHaveText("Wrong email or password.");
  await fillAccount(second, EMAIL, PASSWORD);
  await expect(second.locator(".onb")).toHaveCount(0);
  await expect(second.getByText("Welcome back. 12 workouts restored.")).toBeVisible();
  await expect(second.locator(".home-title")).toContainText("Omar");
  await expect.poll(async () => ids(await saved(second))).toEqual(ids(before as Saved));

  await finishTodaysWorkout(second);
  await expect.poll(() => cloud(fake)?.logs.length, { timeout: 15_000 }).toBe(13);

  await first.reload();
  await expect.poll(async () => (await saved(first))?.logs.length, { timeout: 15_000 }).toBe(13);
  await first.goto("/#/calendar");
  await expect(first.locator(".cell.is-today.is-on")).toBeVisible();

  await firstCtx.close();
  await secondCtx.close();
});

test("Not now leaves everything unchanged and asks again after 3 days", async ({ page }) => {
  const fake = new FakeSupabase();
  await fake.install(page);
  const before = legacyProgress(5);
  await seedStorage(page, { "forge:state:v1": before });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Save your 5 workouts?" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /not backed up/i })).toBeVisible();
  expect(await saved(page)).toEqual(before);
  expect(fake.log).toEqual([]);

  await page.reload();
  await expect(page.locator(".home-title")).toContainText("Omar");
  await page.waitForTimeout(1000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /not backed up/i })).toBeVisible();

  await page.evaluate(() => localStorage.setItem("forge:prompt:dismissedAt", String(Date.now() - 4 * 24 * 3600 * 1000)));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Save your 5 workouts?" })).toBeVisible();
  expect(ids(await saved(page))).toEqual(ids(before as Saved));
  expect(fake.users.size).toBe(0);
});

test("logging in on a phone with its own workouts merges both sides", async ({ browser }, info) => {
  const fake = new FakeSupabase();
  const aCtx = await browser.newContext(info.project.use);
  await fake.install(aCtx);
  const a = await aCtx.newPage();
  const accountLogs = legacyProgress(5);
  await seedStorage(a, { "forge:state:v1": accountLogs });
  await a.goto("/");
  await a.getByRole("dialog").getByRole("button", { name: "Create account" }).click();
  await fillAccount(a.getByRole("dialog"), EMAIL, PASSWORD);
  await expect(a.getByText(/Account created/)).toBeVisible();

  const bCtx = await browser.newContext(info.project.use);
  await fake.install(bCtx);
  const b = await bCtx.newPage();
  const phoneLogs = legacyProgress(3, "Sam");
  await seedStorage(b, { "forge:state:v1": phoneLogs });
  await b.goto("/");
  const prompt = b.getByRole("dialog");
  await prompt.getByRole("button", { name: "Create account" }).click();
  await fillAccount(prompt, EMAIL, PASSWORD);
  await expect(prompt.getByRole("alert")).toHaveText("That email already has an account. Log in instead.");
  await prompt.getByRole("tab", { name: "Log in" }).click();
  await fillAccount(prompt, EMAIL, PASSWORD);
  await expect(b.getByText("Logged in. Merged 5 workouts from your account with 3 on this phone.")).toBeVisible();

  const all = [...ids(accountLogs as Saved)!, ...ids(phoneLogs as Saved)!].sort();
  await expect.poll(async () => ids(await saved(b))?.sort()).toEqual(all);
  expect(ids(cloud(fake))?.sort()).toEqual(all);
  expect(fake.rowFor(EMAIL)!.version).toBe(2);
  expect((await saved(b))?.settings.name).toBe("Omar");
  expect(cloud(fake)?.settings.name).toBe("Omar");

  await aCtx.close();
  await bCtx.close();
});

test("changes made offline wait on the phone and sync once it's back online", async ({ page, context }) => {
  const fake = new FakeSupabase();
  await fake.install(page);
  await seedStorage(page, { "forge:state:v1": legacyProgress(4) });
  await page.goto("/");
  await page.getByRole("dialog").getByRole("button", { name: "Create account" }).click();
  await fillAccount(page.getByRole("dialog"), EMAIL, PASSWORD);
  await expect(page.getByText(/Account created/)).toBeVisible();

  await page.goto("/#/settings");
  const account = page.getByRole("region", { name: "Account" });
  await expect(account.getByText(/^Synced/)).toBeVisible();
  fake.offline = true;
  await context.setOffline(true);
  await page.getByPlaceholder("What should the coach call you?").fill("Omar K");
  await expect(account.getByText("Offline · will sync when online")).toBeVisible({ timeout: 10_000 });
  expect(cloud(fake)?.settings.name).toBe("Omar");
  expect((await saved(page))?.settings.name).toBe("Omar K");

  fake.offline = false;
  await context.setOffline(false);
  await expect.poll(() => cloud(fake)?.settings.name, { timeout: 10_000 }).toBe("Omar K");
  await expect(account.getByText(/^Synced/)).toBeVisible();
  expect(cloud(fake)?.logs).toHaveLength(4);
});

test("the workout in progress never leaves the phone, and logging out keeps every workout", async ({ page }) => {
  const fake = new FakeSupabase();
  await fake.install(page);
  await seedStorage(page, { "forge:state:v1": legacyProgress(4) });
  await page.goto("/");
  await page.getByRole("dialog").getByRole("button", { name: "Create account" }).click();
  await fillAccount(page.getByRole("dialog"), EMAIL, PASSWORD);
  await expect(page.getByText(/Account created/)).toBeVisible();

  await page.getByRole("link", { name: /today's workout/i }).click();
  await page.getByRole("button", { name: "Start workout" }).click();
  await page.locator(".xrow").first().getByRole("checkbox").click();
  await page.goto("/#/settings");
  await page.getByPlaceholder("What should the coach call you?").fill("Omar K");
  await expect.poll(() => cloud(fake)?.settings.name, { timeout: 10_000 }).toBe("Omar K");
  expect(Object.keys(fake.rowFor(EMAIL)!.state as object)).not.toContain("active");

  await page.getByRole("region", { name: "Account" }).getByRole("button", { name: "Log out" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByText("Logged out. Your workouts are still here.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Account" }).getByText("Not backed up")).toBeVisible();
  expect((await saved(page))?.logs).toHaveLength(4);

  await page.goto("/");
  await expect(page.locator(".resume")).toBeVisible();
  await expect(page.getByRole("button", { name: /not backed up/i })).toBeVisible();
  await page.reload();
  await page.waitForTimeout(1000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await saved(page))?.logs).toHaveLength(4);
});
