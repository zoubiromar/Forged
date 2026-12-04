import { GROUPS, MUSCLES, MUSCLE_IDS, type GroupId, type MuscleId } from "../data/muscles";
import type { Exercise } from "../data/types";
import type { WorkoutLog } from "../store/types";

export interface MuscleState {
  id: MuscleId;
  /** 0 = wrecked, 1 = fully recovered. */
  readiness: number;
  fatigue: number;
  /** Effective sets in the last 7 days. */
  weekly: number;
  target: number;
  /** Fractional days since the muscle last got meaningful work (null = never). */
  daysSince: number | null;
  /** 0..1 how much the muscle needs training this week. */
  need: number;
  /** Need gated by readiness — what the coach actually optimises. */
  priority: number;
  lastTrained: number | null;
}

export type MuscleStates = Record<MuscleId, MuscleState>;

const HOUR = 3600 * 1000;
const FEEL_FACTOR = [1, 0.85, 0.95, 1, 1.08, 1.18];

/** Effective-set contribution of one exercise to each muscle. */
export function exerciseLoad(ex: Exercise, sets: number): Partial<Record<MuscleId, number>> {
  const out: Partial<Record<MuscleId, number>> = {};
  const k = Math.min(1, ex.intensity / 0.75);
  for (const m of ex.primary) out[m] = (out[m] ?? 0) + sets * k;
  for (const m of ex.secondary) out[m] = (out[m] ?? 0) + sets * k * 0.5;
  return out;
}

export function mergeLoad(a: Partial<Record<MuscleId, number>>, b: Partial<Record<MuscleId, number>>) {
  for (const [m, v] of Object.entries(b) as [MuscleId, number][]) a[m] = (a[m] ?? 0) + v;
  return a;
}

const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

export function muscleStates(logs: WorkoutLog[], now: number): MuscleStates {
  const out = {} as MuscleStates;
  for (const id of MUSCLE_IDS) {
    const info = MUSCLES[id];
    const tau = info.recoveryH / 3;
    let fatigue = 0;
    let weekly = 0;
    let last: number | null = null;
    for (const log of logs) {
      const load = log.load[id] ?? 0;
      if (load <= 0) continue;
      const hours = (now - log.finishedAt) / HOUR;
      if (hours < 0) continue;
      // How the session felt nudges the fatigue estimate (Easy 0.85× … Brutal 1.18×).
      const feel = log.feel ? FEEL_FACTOR[log.feel] : 1;
      const f0 = Math.min(1.2, (load / info.saturation) * feel);
      fatigue += f0 * Math.exp(-hours / tau);
      if (hours <= 24 * 7) weekly += load;
      if (load >= 1.5 && (last === null || log.finishedAt > last)) last = log.finishedAt;
    }
    fatigue = Math.min(1, fatigue);
    const readiness = 1 - fatigue;
    const daysSince = last === null ? null : (now - last) / (24 * HOUR);
    const deficit = Math.min(1, Math.max(0, (info.weekly - weekly) / info.weekly));
    const stale = daysSince === null ? 1 : Math.min(1, Math.max(0, (daysSince - 1.5) / 5));
    const need = 0.6 * deficit + 0.4 * stale;
    const priority = need * smooth(0.5, 0.92, readiness);
    out[id] = { id, readiness, fatigue, weekly, target: info.weekly, daysSince, need, priority, lastTrained: last };
  }
  return out;
}

export interface GroupState {
  id: GroupId;
  readiness: number;
  need: number;
  priority: number;
  weekly: number;
  target: number;
  daysSince: number | null;
}

/** Roll muscles up to the groups people actually talk about ("back", "triceps"). */
export function groupStates(states: MuscleStates): Record<GroupId, GroupState> {
  const out = {} as Record<GroupId, GroupState>;
  for (const g of Object.values(GROUPS)) {
    let w = 0;
    let readiness = 0;
    let need = 0;
    let priority = 0;
    let weekly = 0;
    let target = 0;
    let days: number | null = -1;
    for (const m of g.major) {
      const d = states[m].daysSince;
      days = d === null || days === null ? null : Math.max(days, d);
    }
    for (const m of g.muscles) {
      const s = states[m];
      const weight = MUSCLES[m].weekly;
      w += weight;
      readiness += s.readiness * weight;
      need += s.need * weight;
      priority += s.priority * weight;
      weekly += s.weekly;
      target += s.target;
    }
    out[g.id] = { id: g.id, readiness: readiness / w, need: need / w, priority: priority / w, weekly, target, daysSince: days };
  }
  return out;
}

/** Consecutive calendar days with a logged workout, ending today or yesterday. */
export function trainingDaysInARow(logs: WorkoutLog[], todayKey: string, prevKey: (k: string) => string): number {
  const days = new Set(logs.map((l) => l.date));
  let k = days.has(todayKey) ? todayKey : prevKey(todayKey);
  let n = 0;
  while (days.has(k)) {
    n++;
    k = prevKey(k);
  }
  return n;
}
