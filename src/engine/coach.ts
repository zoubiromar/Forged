import { EXERCISE_MAP } from "../data/exercises";
import { GROUPS, MUSCLE_IDS, type GroupId, type MuscleId } from "../data/muscles";
import type { EquipmentId, Level, SessionLength, WorkoutTemplate } from "../data/types";
import { COACH_TEMPLATES } from "../data/workouts";
import { addDays, dayKey, parseDay, relativeDay } from "../lib/dates";
import type { WorkoutLog } from "../store/types";
import { buildItems, templateFit, type GenContext } from "./generate";
import { exerciseLoad, groupStates, mergeLoad, muscleStates, trainingDaysInARow, type GroupState, type MuscleStates } from "./recovery";
import { hashString } from "./rng";

export interface CoachContext {
  logs: WorkoutLog[];
  now: Date;
  level: Level;
  length: SessionLength;
  equipment: Set<EquipmentId>;
}

export interface Recommendation {
  template: WorkoutTemplate;
  score: number;
  emphasis: Partial<Record<MuscleId, number>>;
  reasons: string[];
  headline: string;
  readiness: number;
}

const emphasisCache = new Map<string, Partial<Record<MuscleId, number>>>();

/** What a template actually trains, measured from the exercises it would generate. */
export function templateEmphasis(t: WorkoutTemplate, level: Level, length: SessionLength, equipment: Set<EquipmentId>): Partial<Record<MuscleId, number>> {
  const key = `${t.id}|${level}|${length}|${[...equipment].sort().join(",")}`;
  const hit = emphasisCache.get(key);
  if (hit) return hit;
  const ctx: GenContext = { level, length, equipment, seed: hashString(t.id), jitter: 0 };
  const load: Partial<Record<MuscleId, number>> = {};
  for (const it of buildItems(t, ctx)) {
    if (it.slot.role === "warmup" || it.slot.role === "cooldown") continue;
    const ex = EXERCISE_MAP[it.exerciseId];
    mergeLoad(load, exerciseLoad(ex, it.rx.sets));
  }
  const total = Object.values(load).reduce((a, b) => a + (b ?? 0), 0) || 1;
  const out: Partial<Record<MuscleId, number>> = {};
  for (const [m, v] of Object.entries(load) as [MuscleId, number][]) out[m] = v / total;
  emphasisCache.set(key, out);
  return out;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const prevKey = (k: string) => dayKey(addDays(parseDay(k), -1));

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

function focusLine(g: GroupState, now: Date): string {
  const info = GROUPS[g.id];
  const name = info.name;
  const be = info.plural ? "are" : "is";
  const have = info.plural ? "haven't" : "hasn't";
  if (g.daysSince === null) return `${name} ${have} been trained yet — top of the list today.`;
  const days = Math.round(g.daysSince);
  if (days >= 3) {
    const when = relativeDay(now, new Date(now.getTime() - g.daysSince * 86400000));
    return `${name} last trained ${when} — ${days} days of rest, fully recharged.`;
  }
  if (g.weekly < g.target * 0.5) return `${name} ${be} behind on weekly volume (${Math.round(g.weekly)} of ${g.target} sets).`;
  return `${name} ${be} ${pct(g.readiness)} recovered and ready.`;
}

const BIG_MUSCLES = new Set<MuscleId>(["quads", "hamstrings", "glutes", "chest", "lats"]);

export function rankTemplates(ctx: CoachContext, states: MuscleStates = muscleStates(ctx.logs, ctx.now.getTime())): Recommendation[] {
  const groups = groupStates(states);
  const todayKey = dayKey(ctx.now);
  const streak = trainingDaysInARow(ctx.logs, todayKey, prevKey);
  const last = ctx.logs[ctx.logs.length - 1];
  const fresh = ctx.logs.length === 0;
  const avgReadiness = MUSCLE_IDS.reduce((a, m) => a + states[m].readiness, 0) / MUSCLE_IDS.length;
  const trainedToday = ctx.logs.some((l) => l.date === todayKey);
  const daysOff = last ? (ctx.now.getTime() - last.finishedAt) / 86400000 : 0;
  const maxPriority = Math.max(...MUSCLE_IDS.map((m) => states[m].priority));

  // Only suggest workouts the athlete's current gear can actually deliver.
  const doable = COACH_TEMPLATES.filter((t) => templateFit(t, ctx.equipment, ctx.length).ratio >= 0.6);
  const pool = doable.length >= 3 ? doable : COACH_TEMPLATES;
  const recs: Recommendation[] = pool.map((t) => {
    const emphasis = templateEmphasis(t, ctx.level, ctx.length, ctx.equipment);
    let avgPriority = 0;
    let penalty = 0;
    let coverage = 0;
    let readiness = 0;
    for (const m of MUSCLE_IDS) {
      const e = emphasis[m] ?? 0;
      const st = states[m];
      avgPriority += e * st.priority;
      readiness += e * st.readiness;
      penalty += e * Math.max(0, 0.8 - st.readiness) * 2.4;
      // Big muscles get a full 48 hours between hard sessions, even when the numbers say "nearly ready".
      if (BIG_MUSCLES.has(m) && st.daysSince !== null && st.daysSince < 2) penalty += e * Math.min(1, 2 - st.daysSince) * 2;
      if (e >= 0.03) coverage += st.priority / MUSCLE_IDS.length;
    }
    let score = avgPriority + 0.35 * coverage - penalty;
    if (t.id === "recovery") {
      score = 0.12 + (streak >= 3 ? 0.55 : 0) + Math.max(0, 0.72 - avgReadiness) * 1.6 + (maxPriority < 0.25 ? 0.35 : 0) + (trainedToday ? 0.5 : 0);
      readiness = avgReadiness;
    } else if (t.id === "conditioning") {
      score *= 0.82;
    }
    // After a week or more off, ease back in through every pattern rather than one split.
    if (t.id === "full" && daysOff >= 7) score += 0.35;
    // A second hard session on the same day is the exception, not the default.
    if (trainedToday && t.id !== "recovery") score *= 0.55;
    if (last && last.templateId === t.id) score -= 0.22;
    return { template: t, score, emphasis, reasons: [], headline: "", readiness };
  });

  recs.sort((a, b) => b.score - a.score);

  for (const r of recs) {
    const reasons: string[] = [];
    if (fresh) {
      reasons.push("No sessions logged yet — every muscle is 100% fresh.");
      if (r.template.id === "full") reasons.push("A full-body session is the smartest place to start: one big move per pattern.");
    }
    if (r.template.id === "full" && daysOff >= 7) {
      reasons.push(`It's been ${Math.round(daysOff)} days since your last session — full body eases you back into every pattern.`);
    }
    if (r.template.id === "recovery") {
      if (trainedToday) reasons.push("You've already trained today — keep the rest of the day light and let it sink in.");
      if (streak >= 3) reasons.push(`You've trained ${streak} days in a row — today the muscles rebuild.`);
      if (avgReadiness < 0.72) reasons.push(`Overall recovery is at ${pct(avgReadiness)}. Move, stretch and breathe — no hard sets.`);
      if (reasons.length === 0) reasons.push("A light mobility day keeps the joints happy between hard sessions.");
    } else if (!fresh) {
      const focus = r.template.focus
        .map((g) => groups[g])
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 2);
      for (const g of focus) reasons.push(focusLine(g, ctx.now));
      const resting = (Object.values(groups) as GroupState[])
        .filter((g) => g.readiness < 0.8 && !r.template.focus.includes(g.id as GroupId))
        .sort((a, b) => a.readiness - b.readiness)
        .slice(0, 3);
      if (resting.length > 0) {
        const lowest = resting[0];
        reasons.push(
          `${joinNames(resting.map((g) => GROUPS[g.id].name))} still recovering (${pct(lowest.readiness)}) — resting ${resting.length > 1 ? "them" : "it"} today.`,
        );
      }
    }
    r.reasons = reasons;
    r.headline = r.template.id === "recovery" ? "Recovery day" : fresh ? "Day one" : `${pct(r.readiness)} ready`;
  }
  return recs;
}

export function sessionSeed(now: Date, templateId: string, length: SessionLength): number {
  return hashString(`${dayKey(now)}|${templateId}|${length}`);
}
