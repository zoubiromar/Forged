import { useSyncExternalStore } from "react";
import type { EquipmentId } from "../data/types";
import { sessionToLog } from "../engine/log";
import { sameData } from "../lib/canonical";
import type { ActiveSession, AppState, CloudState, Settings, WorkoutLog } from "./types";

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

const fresh = (): AppState => ({
  version: 2,
  settings: { ...DEFAULT_SETTINGS },
  settingsAt: 0,
  logs: [],
  deleted: {},
  active: null,
  onboarded: false,
});

/**
 * Bring any saved state (v1 from before accounts, or v2) up to date. Only ever adds: every workout, setting and the
 * in-progress session are kept as they were.
 */
export function migrate(raw: unknown): AppState {
  const base = fresh();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<AppState>;
  const deleted: Record<string, number> = {};
  if (r.deleted && typeof r.deleted === "object") {
    for (const [id, at] of Object.entries(r.deleted)) if (typeof at === "number") deleted[id] = at;
  }
  const logs = (Array.isArray(r.logs) ? r.logs : [])
    .filter((l) => !!l && typeof l.id === "string" && !(l.id in deleted))
    .map((l) => ({ ...l, updatedAt: typeof l.updatedAt === "number" ? l.updatedAt : l.finishedAt }))
    .sort((a, b) => a.finishedAt - b.finishedAt);
  const onboarded = !!r.onboarded;
  // Before accounts there was no settings timestamp: date chosen settings to the latest activity so they beat a new
  // phone's untouched defaults.
  const settingsAt = typeof r.settingsAt === "number" ? r.settingsAt : onboarded ? Math.max(1, ...logs.map((l) => l.updatedAt)) : 0;
  return {
    version: 2,
    settings: { ...base.settings, ...(r.settings ?? {}), equipment: { ...base.settings.equipment, ...(r.settings?.equipment ?? {}) } },
    settingsAt,
    logs,
    deleted,
    active: r.active && Array.isArray(r.active.items) ? r.active : null,
    onboarded,
  };
}

const sanitize = migrate;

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

export const subscribeState = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const subscribe = subscribeState;

/** Select a stable slice of state. Selectors must return existing references, not new objects. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

/** Choices made mid-onboarding stay undated, so logging in on a new phone keeps the account's settings. */
const settingsStamp = (s: AppState) => (s.onboarded ? Date.now() : s.settingsAt);

const SNAPSHOT_KEY = "forge:snapshot";

/** The copy of this phone's data saved just before sync first changed it, if any. */
export function getSyncSnapshot(): { at: number; state: AppState } | null {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; state?: unknown };
    return typeof parsed.at === "number" && parsed.state ? { at: parsed.at, state: migrate(parsed.state) } : null;
  } catch {
    return null;
  }
}

function saveSnapshotOnce(s: AppState) {
  if (typeof localStorage === "undefined" || localStorage.getItem(SNAPSHOT_KEY)) return;
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: Date.now(), state: s }));
  } catch {
    /* storage full: sync still never removes a workout, the snapshot is only a second net */
  }
}

export const toCloud = (s: AppState): CloudState => ({
  version: 2,
  settings: s.settings,
  settingsAt: s.settingsAt,
  logs: s.logs,
  deleted: s.deleted,
  onboarded: s.onboarded,
});

export const actions = {
  updateSettings(patch: Partial<Settings>) {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch }, settingsAt: settingsStamp(s) }));
  },
  setEquipment(id: EquipmentId, on: boolean) {
    setState((s) => ({ ...s, settings: { ...s.settings, equipment: { ...s.settings.equipment, [id]: on } }, settingsAt: settingsStamp(s) }));
  },
  completeOnboarding() {
    setState((s) => ({ ...s, onboarded: true, settingsAt: s.onboarded ? s.settingsAt : Date.now() }));
  },
  /** Logging in adopts the account's settings: the next merge treats this phone's settings as the older copy. */
  yieldSettingsToAccount() {
    if (state.settingsAt !== 0) setState((s) => ({ ...s, settingsAt: 0 }));
  },
  /** Put back the copy saved before sync first changed this phone. The workout in progress is kept. */
  restoreSyncSnapshot(): boolean {
    const snap = getSyncSnapshot();
    if (!snap) return false;
    setState((s) => ({ ...snap.state, active: s.active, settingsAt: Date.now() }));
    return true;
  },
  /** Take the merged account copy. Never touches the workout in progress. */
  applySynced(merged: CloudState) {
    const s = state;
    if (sameData(toCloud(s), merged)) return;
    saveSnapshotOnce(s);
    setState((st) => ({
      ...st,
      settings: merged.settings,
      settingsAt: merged.settingsAt,
      logs: merged.logs,
      deleted: merged.deleted,
      onboarded: merged.onboarded,
    }));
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
    setState((s) => ({ ...s, logs: s.logs.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: Date.now() } : l)) }));
  },
  deleteLog(id: string) {
    setState((s) => ({ ...s, logs: s.logs.filter((l) => l.id !== id), deleted: { ...s.deleted, [id]: Date.now() } }));
  },
  importState(json: string): boolean {
    const backup = parseBackup(json);
    if (!backup) return false;
    // A restore is a deliberate choice: its settings win the next sync; its workouts merge with the account's.
    setState(() => ({ ...backup, settingsAt: Date.now() }));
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
