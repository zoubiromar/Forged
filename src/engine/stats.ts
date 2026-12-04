import { addDays, dayKey, startOfWeek } from "../lib/dates";
import type { WorkoutLog } from "../store/types";

export function logsByDay(logs: WorkoutLog[]): Map<string, WorkoutLog[]> {
  const map = new Map<string, WorkoutLog[]>();
  for (const l of logs) {
    const list = map.get(l.date) ?? [];
    list.push(l);
    map.set(l.date, list);
  }
  return map;
}

export function workoutsThisWeek(logs: WorkoutLog[], now: Date, weekStart: 0 | 1): number {
  const start = dayKey(startOfWeek(now, weekStart));
  const days = new Set(logs.filter((l) => l.date >= start && l.date <= dayKey(now)).map((l) => l.date));
  return days.size;
}

/** Consecutive weeks hitting the weekly goal. The current week counts once the goal is met. */
export function weekStreak(logs: WorkoutLog[], now: Date, weekStart: 0 | 1, goal: number): number {
  const byDay = logsByDay(logs);
  const daysIn = (start: Date) => {
    let n = 0;
    for (let i = 0; i < 7; i++) if (byDay.has(dayKey(addDays(start, i)))) n++;
    return n;
  };
  let start = startOfWeek(now, weekStart);
  let streak = daysIn(start) >= goal ? 1 : 0;
  for (let i = 0; i < 520; i++) {
    start = addDays(start, -7);
    if (daysIn(start) >= goal) streak++;
    else break;
  }
  return streak;
}

export function totals(logs: WorkoutLog[]) {
  let seconds = 0;
  let sets = 0;
  let volume = 0;
  for (const l of logs) {
    seconds += Math.max(0, (l.finishedAt - l.startedAt) / 1000);
    sets += l.totalSets;
    volume += l.volume;
  }
  return { workouts: logs.length, seconds, sets, volume };
}
