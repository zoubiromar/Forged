import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { EquipmentId } from "../data/types";
import { TEMPLATE_MAP } from "../data/workouts";
import { buildSession } from "../engine/generate";
import { sessionToLog } from "../engine/log";
import { actions, getState, getSyncSnapshot, migrate, setState, toCloud } from "./store";
import type { WorkoutLog } from "./types";

const ALL = new Set<EquipmentId>(["bench", "dumbbell", "tower", "miniband", "hipband"]);

/** A saved state exactly as the app wrote it before accounts existed (version 1, no sync fields). */
function v1State() {
  const logs: WorkoutLog[] = [];
  const days = [
    ["push", new Date(2026, 10, 2, 18)],
    ["pull", new Date(2026, 10, 4, 18)],
    ["legs", new Date(2026, 10, 6, 9)],
  ] as const;
  for (const [id, at] of days) {
    const session = buildSession(TEMPLATE_MAP[id], { level: 2, length: "standard", equipment: ALL, seed: 1, jitter: 0, logs }, "library");
    session.startedAt = at.getTime() - 45 * 60000;
    for (const it of session.items) it.done = true;
    logs.push(sessionToLog(session, at.getTime(), logs, 4));
  }
  const legacyLogs = logs.map(({ updatedAt: _drop, ...rest }) => rest);
  const active = buildSession(TEMPLATE_MAP.upper, { level: 2, length: "standard", equipment: ALL, seed: 2, jitter: 0 }, "coach");
  active.startedAt = new Date(2026, 10, 8, 18).getTime();
  active.items[0].done = true;
  return {
    version: 1,
    settings: {
      theme: "glacier",
      name: "Omar",
      level: 3,
      units: "lb",
      length: "long",
      weeklyGoal: 5,
      weekStart: 1,
      sound: false,
      haptics: true,
      autoRest: true,
      equipment: { bench: true, dumbbell: true, tower: false, miniband: true, hipband: true },
      showPaths: true,
    },
    logs: legacyLogs,
    active,
    onboarded: true,
  };
}

describe("state migration", () => {
  it("keeps every workout, setting and the workout in progress from a pre-accounts save", () => {
    const before = v1State();
    const after = migrate(JSON.parse(JSON.stringify(before)));
    expect(after.version).toBe(2);
    expect(after.logs.map((l) => l.id)).toEqual(before.logs.map((l) => l.id));
    after.logs.forEach((log, i) => {
      const { updatedAt, ...rest } = log;
      expect(rest).toEqual(before.logs[i]);
      expect(updatedAt).toBe(before.logs[i].finishedAt);
    });
    expect(after.settings).toEqual(before.settings);
    expect(after.active).toEqual(before.active);
    expect(after.onboarded).toBe(true);
    expect(after.deleted).toEqual({});
  });

  it("dates set-up settings to the latest workout so a new phone's defaults never beat them", () => {
    const before = v1State();
    const after = migrate(before);
    expect(after.settingsAt).toBe(Math.max(...before.logs.map((l) => l.finishedAt)));
    expect(migrate({ ...before, logs: [] }).settingsAt).toBeGreaterThan(0);
    expect(migrate({ ...before, onboarded: false }).settingsAt).toBe(0);
  });

  it("is a no-op on already-migrated data", () => {
    const once = migrate(v1State());
    expect(migrate(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it("drops workouts the account marked as deleted and ignores garbage", () => {
    const once = migrate(v1State());
    const gone = once.logs[1].id;
    const withMarker = migrate({ ...once, deleted: { [gone]: Date.now() } });
    expect(withMarker.logs.map((l) => l.id)).not.toContain(gone);
    expect(withMarker.logs).toHaveLength(once.logs.length - 1);
    expect(migrate(null).logs).toEqual([]);
    expect(migrate("nope").onboarded).toBe(false);
  });

  it("never sends the workout in progress to the account", () => {
    const cloud = toCloud(migrate(v1State()));
    expect("active" in cloud).toBe(false);
    expect(cloud.logs).toHaveLength(3);
  });
});

describe("applySynced", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("takes the merged copy, keeps the workout in progress and snapshots the old copy once", () => {
    const before = migrate(v1State());
    setState(() => before);
    const merged = toCloud({ ...before, logs: before.logs.slice(0, 2), settingsAt: before.settingsAt + 1 });

    actions.applySynced(toCloud(before));
    expect(getState()).toBe(before);
    expect(getSyncSnapshot()).toBeNull();

    actions.applySynced(merged);
    expect(getState().logs).toHaveLength(2);
    expect(getState().active).toBe(before.active);
    expect(getSyncSnapshot()?.state.logs).toHaveLength(3);

    actions.applySynced(toCloud(before));
    expect(getState().logs).toHaveLength(3);
    expect(getSyncSnapshot()?.state.logs).toHaveLength(3);
    expect(getSyncSnapshot()?.state.settingsAt).toBe(before.settingsAt);
  });

  it("restores the snapshot without touching the workout in progress", () => {
    const before = migrate(v1State());
    setState(() => before);
    actions.applySynced(toCloud({ ...before, logs: [] }));
    const workout = { ...before.active!, title: "Still going" };
    setState((s) => ({ ...s, active: workout }));
    expect(actions.restoreSyncSnapshot()).toBe(true);
    expect(getState().logs.map((l) => l.id)).toEqual(before.logs.map((l) => l.id));
    expect(getState().active).toBe(workout);
  });
});

describe("yieldSettingsToAccount", () => {
  it("lets the account's settings win the next merge without touching workouts", () => {
    const mine = migrate(v1State());
    setState(() => mine);
    actions.yieldSettingsToAccount();
    expect(getState().settingsAt).toBe(0);
    expect(getState().logs).toBe(mine.logs);
    expect(getState().settings).toBe(mine.settings);
  });
});
