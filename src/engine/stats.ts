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

export interface WeekBar {
  start: Date;
  sessions: number;
  sets: number;
}

export function lastWeeks(logs: WorkoutLog[], now: Date, weekStart: 0 | 1, count = 8): WeekBar[] {
  const out: WeekBar[] = [];
  const first = addDays(startOfWeek(now, weekStart), -7 * (count - 1));
  for (let w = 0; w < count; w++) {
    const start = addDays(first, w * 7);
    const from = dayKey(start);
    const to = dayKey(addDays(start, 6));
    const inWeek = logs.filter((l) => l.date >= from && l.date <= to);
    out.push({ start, sessions: new Set(inWeek.map((l) => l.date)).size, sets: inWeek.reduce((a, l) => a + l.totalSets, 0) });
  }
  return out;
}

export interface PersonalBest {
  exerciseId: string;
  weight: number;
  reps: number;
  date: string;
  score: number;
}

/** Best dumbbell effort per exercise, ranked by estimated one-rep max. */
export function personalBests(logs: WorkoutLog[], limit = 6): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const l of logs) {
    for (const e of l.exercises) {
      for (const s of e.sets) {
        if (!s.weight) continue;
        const score = s.weight * (1 + s.reps / 30);
        const cur = best.get(e.exerciseId);
        if (!cur || score > cur.score) best.set(e.exerciseId, { exerciseId: e.exerciseId, weight: s.weight, reps: s.reps, date: l.date, score });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
