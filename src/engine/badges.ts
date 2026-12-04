import { EXERCISE_MAP } from "../data/exercises";
import { GROUP_IDS, GROUPS } from "../data/muscles";
import { addDays, dayKey, parseDay, startOfWeek } from "../lib/dates";
import type { Settings, WorkoutLog } from "../store/types";

export interface Badge {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Returns [current, target]; the badge is earned once current >= target. */
  progress: (logs: WorkoutLog[], settings: Settings) => [number, number];
}

const count =
  (target: number) =>
  (logs: WorkoutLog[]): [number, number] => [logs.length, target];

function bestSetReps(logs: WorkoutLog[], match: (id: string) => boolean): number {
  let best = 0;
  for (const l of logs) for (const e of l.exercises) if (match(e.exerciseId)) for (const s of e.sets) best = Math.max(best, s.reps);
  return best;
}

function longestWeekStreak(logs: WorkoutLog[], settings: Settings): number {
  if (logs.length === 0) return 0;
  const weeks = new Map<string, Set<string>>();
  for (const l of logs) {
    const wk = dayKey(startOfWeek(parseDay(l.date), settings.weekStart));
    if (!weeks.has(wk)) weeks.set(wk, new Set());
    weeks.get(wk)!.add(l.date);
  }
  const hit = [...weeks.entries()]
    .filter(([, days]) => days.size >= settings.weeklyGoal)
    .map(([wk]) => wk)
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const wk of hit) {
    run = prev && dayKey(addDays(parseDay(prev), 7)) === wk ? run + 1 : 1;
    best = Math.max(best, run);
    prev = wk;
  }
  return best;
}

/** Most muscle groups trained inside any rolling 7-day window. */
function groupsInAWeek(logs: WorkoutLog[]): number {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  let best = 0;
  for (let i = 0; i < sorted.length; i++) {
    const end = dayKey(addDays(parseDay(sorted[i].date), 6));
    const hit = new Set<string>();
    for (let j = i; j < sorted.length && sorted[j].date <= end; j++) {
      for (const g of GROUP_IDS) if (GROUPS[g].major.some((m) => (sorted[j].load[m] ?? 0) >= 2)) hit.add(g);
    }
    best = Math.max(best, hit.size);
  }
  return best;
}

function equipmentInAWeek(logs: WorkoutLog[]): number {
  const byWeek = new Map<string, Set<string>>();
  for (const l of logs) {
    const wk = dayKey(startOfWeek(parseDay(l.date), 1));
    if (!byWeek.has(wk)) byWeek.set(wk, new Set());
    const set = byWeek.get(wk)!;
    for (const e of l.exercises) if (e.sets.length > 0 || e.completed) for (const q of EXERCISE_MAP[e.exerciseId]?.equipment ?? []) set.add(q);
  }
  return Math.max(0, ...[...byWeek.values()].map((s) => s.size));
}

const hourOf = (l: WorkoutLog) => new Date(l.finishedAt).getHours();
const isPull = (id: string) => id === "pullup" || id === "chinup" || id === "pullup-wide";
const isPush = (id: string) => id.startsWith("pushup");

export const BADGES: Badge[] = [
  { id: "first", name: "First Rep", desc: "Log your first workout.", icon: "bolt", progress: count(1) },
  { id: "regular", name: "Regular", desc: "Log 5 workouts.", icon: "repeat", progress: count(5) },
  { id: "committed", name: "Committed", desc: "Log 25 workouts.", icon: "shield", progress: count(25) },
  { id: "iron-habit", name: "Iron Habit", desc: "Log 100 workouts.", icon: "crown", progress: count(100) },
  { id: "goal", name: "Goal Getter", desc: "Hit your weekly goal.", icon: "target", progress: (l, s) => [Math.min(1, longestWeekStreak(l, s)), 1] },
  { id: "month-strong", name: "Month Strong", desc: "Hit your weekly goal 4 weeks in a row.", icon: "flame", progress: (l, s) => [longestWeekStreak(l, s), 4] },
  { id: "unbreakable", name: "Unbreakable", desc: "Hit your weekly goal 12 weeks in a row.", icon: "flame", progress: (l, s) => [longestWeekStreak(l, s), 12] },
  { id: "record", name: "Record Breaker", desc: "Set a personal best.", icon: "sparkle", progress: (l) => [l.reduce((a, x) => a + x.prs.length, 0), 1] },
  { id: "pr-hunter", name: "PR Hunter", desc: "Set 15 personal bests.", icon: "star", progress: (l) => [l.reduce((a, x) => a + x.prs.length, 0), 15] },
  {
    id: "maxed",
    name: "Maxed Out",
    desc: "Log a set with the dumbbell at 50 lb.",
    icon: "dumbbell",
    progress: (l) => [Math.max(0, ...l.flatMap((x) => x.exercises.flatMap((e) => e.sets.map((s) => s.weight ?? 0)))), 50],
  },
  { id: "bar-boss", name: "Bar Boss", desc: "10 pull-ups or chin-ups in one set.", icon: "trophy", progress: (l) => [bestSetReps(l, isPull), 10] },
  { id: "push-machine", name: "Push Machine", desc: "30 push-ups in one set.", icon: "bolt", progress: (l) => [bestSetReps(l, isPush), 30] },
  { id: "volume", name: "Volume Dealer", desc: "Complete 500 sets.", icon: "stack", progress: (l) => [l.reduce((a, x) => a + x.totalSets, 0), 500] },
  { id: "tons", name: "Ten Tons", desc: "Move 20,000 lb in total.", icon: "layers", progress: (l) => [Math.round(l.reduce((a, x) => a + x.volume, 0)), 20000] },
  { id: "balanced", name: "Balanced", desc: "Train all 10 muscle groups within 7 days.", icon: "scale", progress: (l) => [groupsInAWeek(l), GROUP_IDS.length] },
  { id: "arsenal", name: "Full Arsenal", desc: "Use all five pieces of your gym in one week.", icon: "gear", progress: (l) => [equipmentInAWeek(l), 5] },
  { id: "early", name: "Early Bird", desc: "Finish a workout before 7 am.", icon: "sun", progress: (l) => [l.some((x) => hourOf(x) < 7) ? 1 : 0, 1] },
  { id: "night", name: "Night Owl", desc: "Finish a workout after 10 pm.", icon: "moon", progress: (l) => [l.some((x) => hourOf(x) >= 22) ? 1 : 0, 1] },
  {
    id: "weekend",
    name: "Weekend Warrior",
    desc: "Train on both days of a weekend.",
    icon: "calendar",
    progress: (l) => {
      const days = new Set(l.map((x) => x.date));
      const hit = l.some((x) => parseDay(x.date).getDay() === 6 && days.has(dayKey(addDays(parseDay(x.date), 1))));
      return [hit ? 1 : 0, 1];
    },
  },
  {
    id: "recovery",
    name: "Smart Recovery",
    desc: "Complete a recovery or mobility session.",
    icon: "heart",
    progress: (l) => [l.some((x) => x.templateId === "recovery" || x.templateId === "mobility") ? 1 : 0, 1],
  },
];

export function earnedBadges(logs: WorkoutLog[], settings: Settings): Set<string> {
  const out = new Set<string>();
  for (const b of BADGES) {
    const [cur, target] = b.progress(logs, settings);
    if (cur >= target) out.add(b.id);
  }
  return out;
}

/** Badges this log unlocked (earned with it, not without it). */
export function badgesUnlockedBy(logId: string, logs: WorkoutLog[], settings: Settings): Badge[] {
  const log = logs.find((l) => l.id === logId);
  if (!log) return [];
  const before = earnedBadges(
    logs.filter((l) => l.id !== logId && l.finishedAt <= log.finishedAt),
    settings,
  );
  const after = earnedBadges(
    logs.filter((l) => l.finishedAt <= log.finishedAt),
    settings,
  );
  return BADGES.filter((b) => after.has(b.id) && !before.has(b.id));
}
