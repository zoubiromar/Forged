import { useSyncExternalStore } from "react";
import type { EquipmentId } from "../data/types";
import { sessionToLog } from "../engine/log";
import type { ActiveSession, AppState, Settings, WorkoutLog } from "./types";

const KEY = "forge:state:v1";

export const ALL_EQUIPMENT: EquipmentId[] = ["bench", "dumbbell", "tower", "miniband", "hipband"];

export const DEFAULT_SETTINGS: Settings = {
  theme: "crimson",
  name: "",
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
};

const fresh = (): AppState => ({ version: 1, settings: { ...DEFAULT_SETTINGS }, logs: [], active: null, onboarded: false });

function sanitize(raw: unknown): AppState {
  const base = fresh();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<AppState>;
  return {
    version: 1,
    settings: { ...base.settings, ...(r.settings ?? {}), equipment: { ...base.settings.equipment, ...(r.settings?.equipment ?? {}) } },
    logs: Array.isArray(r.logs) ? [...r.logs].sort((a, b) => a.finishedAt - b.finishedAt) : [],
    active: r.active && Array.isArray(r.active.items) ? r.active : null,
    onboarded: !!r.onboarded,
  };
}

/** A Forge backup, or null for anything else — so a wrong file can never wipe the log. */
export function parseBackup(json: string): AppState | null {
  try {
    const raw = JSON.parse(json) as Partial<AppState> | null;
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.logs) || !raw.settings || typeof raw.settings !== "object") return null;
    const valid = raw.logs.every((l) => !!l && typeof l.id === "string" && typeof l.date === "string" && Array.isArray(l.exercises));
    return valid ? sanitize(raw) : null;
  } catch {
    return null;
  }
}

function load(): AppState {
  if (typeof localStorage === "undefined") return fresh();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : fresh();
  } catch {
    return fresh();
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function persist() {
  if (typeof localStorage === "undefined") return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or unavailable: keep running in memory */
    }
  }, 120);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  });
}

export const getState = () => state;

export function setState(update: (s: AppState) => AppState) {
  state = update(state);
  persist();
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Select a stable slice of state. Selectors must return existing references, not new objects. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

export const actions = {
  updateSettings(patch: Partial<Settings>) {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  },
  setEquipment(id: EquipmentId, on: boolean) {
    setState((s) => ({ ...s, settings: { ...s.settings, equipment: { ...s.settings.equipment, [id]: on } } }));
  },
  completeOnboarding() {
    setState((s) => ({ ...s, onboarded: true }));
  },
  setActive(session: ActiveSession | null) {
    setState((s) => ({ ...s, active: session }));
  },
  updateActive(fn: (a: ActiveSession) => ActiveSession) {
    setState((s) => (s.active ? { ...s, active: fn(s.active) } : s));
  },
  startTimer() {
    setState((s) => (s.active && !s.active.startedAt ? { ...s, active: { ...s.active, startedAt: Date.now() } } : s));
  },
  finishActive(feel?: WorkoutLog["feel"]): WorkoutLog | null {
    const s = state;
    if (!s.active) return null;
    const log = sessionToLog(s.active, Date.now(), s.logs, feel);
    setState((st) => ({ ...st, logs: [...st.logs, log], active: null }));
    return log;
  },
  updateLog(id: string, patch: Partial<WorkoutLog>) {
    setState((s) => ({ ...s, logs: s.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  },
  deleteLog(id: string) {
    setState((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id) }));
  },
  importState(json: string): boolean {
    const backup = parseBackup(json);
    if (!backup) return false;
    setState(() => backup);
    return true;
  },
  exportState(): string {
    return JSON.stringify(state, null, 2);
  },
  reset() {
    const theme = state.settings.theme;
    setState(() => ({ ...fresh(), settings: { ...DEFAULT_SETTINGS, theme } }));
  },
};

export const equipmentSet = (settings: Settings) => new Set(ALL_EQUIPMENT.filter((e) => settings.equipment[e]));

export const isInProgress = (a: ActiveSession | null): boolean => !!a && (!!a.startedAt || a.items.some((i) => i.done || i.sets.length > 0));
