import { expect, test, type Page } from "@playwright/test";

const fresh = async (page: Page) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".onb")).toHaveCount(0);
};

test("first run walks through name, level, gear and the account step", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.getByPlaceholder("Your name").fill("Omar");
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByRole("button", { name: /advanced/i }).click();
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page.getByText("Eisenlink Adjustable Dumbbell")).toBeVisible();
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page.getByRole("heading", { name: /save your progress/i })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.locator(".home-title")).toContainText("Omar");
});

test("home has the three main buttons", async ({ page }) => {
  await fresh(page);
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: /calendar/i })).toBeVisible();
  await expect(nav.getByRole("link", { name: /today's workout/i })).toBeVisible();
  await expect(nav.getByRole("link", { name: /select a workout/i })).toBeVisible();
});

test("coach workout: reroll, check everything, finish, see it on the calendar", async ({ page }) => {
  await fresh(page);
  await page.getByRole("link", { name: /today's workout/i }).click();
  await expect(page.getByText("Coach's pick")).toBeVisible();
  await page.getByRole("button", { name: "Start workout" }).click();
  await expect(page).toHaveURL(/#\/session$/);

  const rows = page.locator(".xrow");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(4);

  const secondName = rows.nth(1).locator(".xrow-name");
  const before = await secondName.textContent();
  const slotBefore = await rows.nth(1).locator(".xrow-slot").textContent();
  await rows.nth(1).getByRole("button", { name: /swap/i }).click();
  await expect(secondName).toHaveCount(1);
  await expect(secondName).not.toHaveText(before ?? "");
  await expect(rows.nth(1).locator(".xrow-slot")).toHaveText(slotBefore ?? "");

  const finish = page.locator(".finish-btn");
  await expect(finish).toBeDisabled();
  for (let i = 0; i < count; i++) await rows.nth(i).getByRole("checkbox").click();
  await expect(finish).toBeEnabled();
  await finish.click();

  await expect(page.getByRole("heading", { name: /workout complete/i })).toBeVisible();
  await page.getByRole("link", { name: /view in calendar/i }).click();
  await expect(page.locator(".cell.is-today.is-on")).toBeVisible();
  await expect(page.locator(".log-title strong").first()).toBeVisible();
});

test("exercise page logs sets and starts the rest timer", async ({ page }) => {
  await fresh(page);
  await page.goto("/#/workouts");
  await page.locator(".wrow").filter({ hasText: "Pull Day" }).click();
  await expect(page).toHaveURL(/#\/session$/);
  await page.locator(".xrow-card").nth(1).click();
  await expect(page.locator(".stage")).toBeVisible();
  await page.getByRole("button", { name: /log set 1|start .*set 1/i }).click();
  await expect(page.locator(".timer-sheet")).toBeVisible();
  await expect(page.locator(".bubble.is-on")).toHaveCount(1);

  // The countdown keeps running on the workout list and links back to the exercise.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/#\/session$/);
  const timer = page.getByRole("timer", { name: "Rest timer" });
  await expect(timer).toBeVisible();
  await expect(timer).toHaveClass(/timer-sheet--raised/);
  await timer.locator(".timer-link").click();
  await expect(page.locator(".stage")).toBeVisible();
  await timer.getByRole("button", { name: /skip/i }).click();
  await expect(timer).toHaveCount(0);
});

test("opening another workout while one is in progress asks first", async ({ page }) => {
  await fresh(page);
  await page.goto("/#/workouts");
  await page.locator(".wrow").filter({ hasText: "Leg Day" }).click();
  await page.locator(".xrow").first().getByRole("checkbox").click();
  await page.goto("/#/workouts");
  await page.locator(".wrow").filter({ hasText: "Push Day" }).click();
  await expect(page.getByRole("dialog")).toContainText("Workout in progress");
  await page.getByRole("button", { name: /resume leg day/i }).click();
  await expect(page.locator(".sess-title")).toHaveText(/leg day/i);
});

test("themes recolour the whole app", async ({ page }) => {
  await fresh(page);
  await page.goto("/#/settings");
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim());
  expect(await accent()).toBe("#e8132e");
  await page.locator(".theme").filter({ hasText: "Glacier" }).click();
  // The theme lands inside a view transition, a frame after the click.
  await expect.poll(accent).toBe("#2fb8f5");
  await page.reload();
  expect(await accent()).toBe("#2fb8f5");
});

test("backups export, refuse a wrong file, and restore after confirming", async ({ page }, info) => {
  await fresh(page);
  await page.goto("/#/workouts");
  await page.locator(".wrow").filter({ hasText: "Six-Pack Express" }).click();
  const boxes = page.locator(".xrow").getByRole("checkbox");
  await expect(boxes.first()).toBeVisible();
  for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).click();
  await page.getByRole("button", { name: /finish/i }).click();
  await expect(page.getByRole("heading", { name: /workout complete/i })).toBeVisible();

  await page.goto("/#/settings");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /export backup/i }).click();
  const file = info.outputPath("backup.json");
  await (await download).saveAs(file);

  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from('{"hello":"world"}') });
  await expect(page.getByText(/isn't a Forge backup/)).toBeVisible();

  // Restoring over existing data asks first.
  await input.setInputFiles(file);
  const confirm = page.getByRole("dialog").filter({ hasText: "Restore this backup?" });
  await expect(confirm).toContainText("1 logged workout");
  await confirm.getByRole("button", { name: /restore backup/i }).click();
  await expect(page.getByText("Backup restored")).toBeVisible();

  // A wiped device can restore straight from the first-run screen.
  await page.getByRole("button", { name: /reset everything/i }).click();
  await page.getByRole("button", { name: /yes, reset/i }).click();
  await expect(page.getByRole("button", { name: /restore a backup/i })).toBeVisible();
  await page.getByLabel("Backup file").setInputFiles(file);
  await expect(page.getByText(/welcome back/)).toBeVisible();
  await page.goto("/#/calendar");
  await expect(page.locator(".cell.is-today.is-on")).toBeVisible();
});

test("an exercise page offers replacements that fit the slot", async ({ page }) => {
  await fresh(page);
  await page.goto("/#/workouts");
  await page.locator(".wrow").filter({ hasText: "Pull Day" }).click();
  await expect(page).toHaveURL(/#\/session$/);
  const second = page.locator(".xrow").nth(1);
  const label = (await second.locator(".xrow-slot").textContent())!;
  await second.locator(".xrow-card").click();
  const list = page.getByRole("region", { name: "Swap for a better fit" });
  await expect(list).toBeVisible();
  const option = list.getByRole("listitem").nth(1);
  const name = (await option.getAttribute("aria-label"))!.replace("Swap for ", "");
  await option.click();
  await expect(page.locator(".ex-title")).toHaveText(name);
  await page.getByRole("button", { name: "Back" }).click();
  const row = page.locator(".xrow").nth(1);
  await expect(row.locator(".xrow-name")).toHaveText(name);
  await expect(row.locator(".xrow-slot")).toHaveText(label);
});
