import type { EquipmentId } from "../../src/data/types";
import { TEMPLATE_MAP } from "../../src/data/workouts";
import { buildSession } from "../../src/engine/generate";
import { sessionToLog } from "../../src/engine/log";
import type { WorkoutLog } from "../../src/store/types";

const ALL = new Set<EquipmentId>(["bench", "dumbbell", "tower", "miniband", "hipband"]);
const PLAN = ["push", "pull", "legs", "upper", "lower", "full"];

/**
 * Progress exactly as a phone saved it before accounts existed (state version 1, no sync fields): `count` finished
 * workouts on consecutive days ending yesterday.
 */
export function legacyProgress(count: number, name = "Omar") {
  const logs: WorkoutLog[] = [];
  const today = new Date();
  for (let i = 0; i < count; i++) {
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() - count + i, 18, 30);
    const template = TEMPLATE_MAP[PLAN[i % PLAN.length]];
    const session = buildSession(template, { level: 2, length: "standard", equipment: ALL, seed: i + 1, jitter: 0, logs }, "library");
    session.startedAt = at.getTime() - 45 * 60000;
    for (const it of session.items) it.done = true;
    logs.push(sessionToLog(session, at.getTime(), logs, 4));
  }
  return {
    version: 1,
    settings: {
      theme: "crimson",
      name,
      level: 2,
      units: "lb",
      length: "standard",
      weeklyGoal: 4,
      weekStart: 1,
      sound: true,
      haptics: true,
      autoRest: true,
      equipment: { bench: true, dumbbell: true, tower: true, miniband: true, hipband: true },
      showPaths: true,
    },
    logs: logs.map(({ updatedAt: _u, ...rest }) => rest),
    active: null,
    onboarded: true,
  };
}

/**
 * Replace this browser's saved data before the app loads. Done from a static file so the app's own save-on-leave
 * can't write over it.
 */
export async function seedStorage(page: import("@playwright/test").Page, entries: Record<string, unknown>) {
  await page.goto("/icon.svg");
  await page.evaluate((all) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(all)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  }, entries);
}
