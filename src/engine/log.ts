import { EXERCISE_MAP } from "../data/exercises";
import type { MuscleId } from "../data/muscles";
import { dayKey } from "../lib/dates";
import type { ActiveSession, LoggedExercise, SetLog, WorkoutLog } from "../store/types";
import { estimateSeconds } from "./generate";
import { exerciseLoad, mergeLoad } from "./recovery";
import { uid } from "./rng";

/** Estimated one-rep max (Epley) — used only to compare efforts for PRs. */
export const e1rm = (weight: number, reps: number) => weight * (1 + reps / 30);

export function bestEffort(exerciseId: string, logs: WorkoutLog[]): number {
  let best = 0;
  for (const log of logs) {
    for (const ex of log.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets) if (s.weight) best = Math.max(best, e1rm(s.weight, s.reps));
    }
  }
  return best;
}

/** Sets actually performed: logged sets, or the prescription if the row was simply checked. */
export function performedSets(item: ActiveSession["items"][number], at: number): SetLog[] {
  if (item.sets.length > 0) return item.sets;
  if (!item.done) return [];
  return Array.from({ length: item.rx.sets }, () => ({ reps: item.rx.reps[0], weight: item.rx.weight, at }));
}

/** Longest believable session; anything longer was left open and is re-estimated. */
export const MAX_SESSION_MS = 3 * 3600 * 1000;

export function sessionToLog(session: ActiveSession, finishedAt: number, history: WorkoutLog[], feel?: WorkoutLog["feel"]): WorkoutLog {
  const exercises: LoggedExercise[] = [];
  const load: Partial<Record<MuscleId, number>> = {};
  let totalSets = 0;
  let totalReps = 0;
  let volume = 0;
  const prs: string[] = [];
  for (const it of session.items) {
    const ex = EXERCISE_MAP[it.exerciseId];
    if (!ex) continue;
    const sets = performedSets(it, finishedAt);
    if (sets.length === 0) continue;
    exercises.push({
      exerciseId: ex.id,
      name: ex.name,
      role: it.slot.role,
      label: it.slot.label,
      rx: it.rx,
      sets,
      completed: it.done,
    });
    mergeLoad(load, exerciseLoad(ex, sets.length));
    totalSets += sets.length;
    const sides = it.rx.perSide ? 2 : 1;
    for (const s of sets) {
      if (it.rx.kind === "reps") totalReps += s.reps * sides;
      if (s.weight) volume += s.weight * s.reps * sides;
    }
    if (ex.equipment.includes("dumbbell")) {
      const prev = bestEffort(ex.id, history);
      const now = Math.max(0, ...sets.filter((s) => s.weight).map((s) => e1rm(s.weight!, s.reps)));
      if (prev > 0 && now > prev + 0.01) prs.push(ex.id);
    }
  }
  let startedAt = session.startedAt ?? Math.min(finishedAt, session.createdAt);
  if (finishedAt - startedAt > MAX_SESSION_MS) {
    startedAt = finishedAt - Math.min(MAX_SESSION_MS, Math.max(10 * 60, estimateSeconds(session.items)) * 1000);
  }
  return {
    id: uid(),
    date: dayKey(new Date(finishedAt)),
    startedAt,
    finishedAt,
    title: session.title,
    tagline: session.tagline,
    templateId: session.templateId,
    source: session.source,
    focus: session.focus,
    exercises,
    load,
    totalSets,
    totalReps,
    volume,
    prs,
    feel,
    updatedAt: finishedAt,
  };
}
