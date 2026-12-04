import { useEffect, useMemo, useState } from "react";
import type { SessionLength } from "../data/types";
import { TEMPLATE_MAP } from "../data/workouts";
import { rankTemplates, sessionSeed, type Recommendation } from "../engine/coach";
import { buildSession, type GenContext } from "../engine/generate";
import { muscleStates, type MuscleStates } from "../engine/recovery";
import { dayKey } from "../lib/dates";
import { equipmentSet, getState } from "../store/store";
import type { ActiveSession, Settings, WorkoutLog } from "../store/types";
import { useStore } from "../store/store";

/** Re-render periodically so recovery percentages stay live. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function genContext(settings: Settings, logs: WorkoutLog[], seed: number, jitter: number, now = Date.now(), length?: SessionLength): GenContext {
  return {
    level: settings.level,
    length: length ?? settings.length,
    equipment: equipmentSet(settings),
    states: muscleStates(logs, now),
    recent: [...logs]
      .reverse()
      .slice(0, 3)
      .map((l) => l.exercises.map((e) => e.exerciseId)),
    logs,
    seed,
    jitter,
  };
}

export interface CoachView {
  now: Date;
  states: MuscleStates;
  recs: Recommendation[];
  trainedToday: WorkoutLog[];
}

export function useCoach(lengthOverride?: SessionLength, at?: Date): CoachView {
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const live = useNow();
  const now = at ?? live;
  const hourKey = `${dayKey(now)}-${now.getHours()}`;
  const length = lengthOverride ?? settings.length;
  return useMemo(() => {
    const states = muscleStates(logs, now.getTime());
    const recs = rankTemplates({ logs, now, level: settings.level, length, equipment: equipmentSet(settings) }, states);
    const today = dayKey(now);
    return { now, states, recs, trainedToday: logs.filter((l) => l.date === today) };
    // hourKey keeps the memo stable within the hour while still refreshing recovery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs, settings.level, settings.equipment, length, hourKey]);
}

/** Today's coach pick, generated into a concrete (unsaved) session preview. */
export function useTodayPlan(lengthOverride?: SessionLength) {
  const coach = useCoach(lengthOverride);
  const logs = useStore((s) => s.logs);
  const settings = useStore((s) => s.settings);
  const length = lengthOverride ?? settings.length;
  const top = coach.recs[0];
  const day = dayKey(coach.now);
  const active = useStore((s) => s.active);
  const generated = useMemo(
    () => createSession(top.template.id, "coach", { length, reasons: top.reasons, now: coach.now }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top.template.id, length, day, logs.length, settings.level, settings.equipment],
  );
  // Show the user's own edits (rerolls) when today's pick is already open.
  const fresh = !!active && new Date(active.createdAt).toDateString() === coach.now.toDateString();
  const session = active && fresh && active.source === "coach" && active.templateId === top.template.id && active.length === length ? active : generated;
  return { ...coach, top, session, length };
}

export function createSession(
  templateId: string,
  source: "coach" | "library",
  opts: { length?: SessionLength; reasons?: string[]; now?: Date } = {},
): ActiveSession {
  const { settings, logs } = getState();
  const template = TEMPLATE_MAP[templateId];
  const length = opts.length ?? settings.length;
  const now = opts.now ?? new Date();
  const seed = source === "coach" ? sessionSeed(now, templateId, length) : sessionSeed(new Date(2026, 0, 1), templateId, length);
  const ctx = genContext(settings, logs, seed, source === "coach" ? 0.9 : 0, now.getTime(), length);
  const session = buildSession(template, ctx, source, opts.reasons);
  session.seed = seed;
  return session;
}

export function sessionContext(session: ActiveSession): GenContext {
  const { settings, logs } = getState();
  return genContext(settings, logs, session.seed ?? 1, session.source === "coach" ? 0.9 : 0, Date.now(), session.length);
}
