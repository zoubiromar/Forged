import type { Exercise, Level, Prescription } from "../data/types";
import type { SetLog, WorkoutLog } from "../store/types";

/**
 * The Eisenlink loads 10, 15, 20 … 50 lb. Its two 2.5 lb plates go on as a pair (one per side), which is what
 * makes the 5 lb steps — there is no balanced half step.
 */
export const DB_MIN = 10;
export const DB_MAX = 50;
export const DB_STEP = 5;

export const clampWeight = (w: number) => Math.min(DB_MAX, Math.max(DB_MIN, Math.round(w / DB_STEP) * DB_STEP));

export function lastPerformance(exerciseId: string, logs: WorkoutLog[]): { date: string; sets: SetLog[] } | null {
  for (let i = logs.length - 1; i >= 0; i--) {
    const entry = logs[i].exercises.find((e) => e.exerciseId === exerciseId && e.sets.length > 0);
    if (entry) return { date: logs[i].date, sets: entry.sets };
  }
  return null;
}

export interface WeightSuggestion {
  weight: number;
  note?: string;
  trend: "start" | "up" | "hold" | "down" | "max";
}

export function suggestWeight(ex: Exercise, rx: Prescription, level: Level, logs: WorkoutLog[]): WeightSuggestion {
  const base = clampWeight(ex.load?.[level - 1] ?? 15);
  const last = lastPerformance(ex.id, logs);
  const weighted = last?.sets.filter((s) => typeof s.weight === "number") ?? [];
  if (!last || weighted.length === 0) return { weight: base, trend: "start" };
  const lastWeight = clampWeight(Math.max(...weighted.map((s) => s.weight!)));
  const allTop = weighted.every((s) => s.reps >= rx.reps[1]);
  const missed = weighted.filter((s) => s.reps < rx.reps[0]).length;
  if (allTop) {
    if (lastWeight >= DB_MAX) {
      return { weight: DB_MAX, trend: "max", note: "Maxed the 50 lb — slow the lowering to 4 seconds or add a pause at the hardest point." };
    }
    const w = clampWeight(lastWeight + DB_STEP);
    // On small lifts a 5 lb jump is a big percentage, so offer the tempo fallback.
    const jump = w / lastWeight >= 1.3 ? ` If form slips, stay at ${lastWeight} lb and lower each rep over 3 seconds.` : "";
    return { weight: w, trend: "up", note: `You hit every rep at ${lastWeight} lb last time — level up to ${w} lb.${jump}` };
  }
  if (missed > weighted.length / 2 && lastWeight > DB_MIN) {
    const w = clampWeight(lastWeight - DB_STEP);
    return { weight: w, trend: "down", note: `Last time ${lastWeight} lb was a grind — drop to ${w} lb and own every rep.` };
  }
  return { weight: clampWeight(lastWeight), trend: "hold", note: `Same ${lastWeight} lb as last time — beat your reps.` };
}

export const toUnits = (lb: number, units: "lb" | "kg") => (units === "kg" ? Math.round(lb * 0.4536 * 2) / 2 : lb);
export const unitLabel = (units: "lb" | "kg") => units;
