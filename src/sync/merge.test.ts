import { describe, expect, it } from "vitest";
import { canonical, sameData } from "../lib/canonical";
import { DEFAULT_SETTINGS } from "../store/store";
import type { CloudState, Settings, WorkoutLog } from "../store/types";
import { mergeStates, mergeSummary } from "./merge";

function log(id: string, finishedAt: number, extra: Partial<WorkoutLog> = {}): WorkoutLog {
  return {
    id,
    date: "2026-11-02",
    startedAt: finishedAt - 2700000,
    finishedAt,
    title: `Workout ${id}`,
    tagline: "",
    templateId: "push",
    source: "library",
    focus: ["chest"],
    exercises: [{ exerciseId: "db-floor-press", sets: [{ reps: 10, weight: 30 }] }],
    load: { chest: 3 },
    totalSets: 3,
    totalReps: 30,
    volume: 900,
    prs: [],
    updatedAt: finishedAt,
    ...extra,
  } as WorkoutLog;
}

function state(logs: WorkoutLog[], extra: Partial<CloudState> = {}): CloudState {
  return { version: 2, settings: { ...DEFAULT_SETTINGS }, settingsAt: 0, logs, deleted: {}, onboarded: true, ...extra };
}

const settings = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

describe("mergeStates", () => {
  it("keeps the workouts from both phones", () => {
    const merged = mergeStates(state([log("a", 1000), log("b", 3000)]), state([log("c", 2000)]));
    expect(merged.logs.map((l) => l.id)).toEqual(["a", "c", "b"]);
  });

  it("keeps the newer edit when both phones hold the same workout", () => {
    const old = log("a", 1000, { feel: 2 });
    const edited = log("a", 1000, { feel: 5, note: "felt strong", updatedAt: 9000 });
    expect(mergeStates(state([old]), state([edited])).logs).toEqual([edited]);
    expect(mergeStates(state([edited]), state([old])).logs).toEqual([edited]);
  });

  it("removes a workout deleted on either phone and keeps the marker", () => {
    const local = state([log("a", 1000), log("b", 2000)]);
    const remote = state([log("a", 1000), log("b", 2000)], { deleted: { b: 5000 } });
    const merged = mergeStates(local, remote);
    expect(merged.logs.map((l) => l.id)).toEqual(["a"]);
    expect(merged.deleted).toEqual({ b: 5000 });
    expect(mergeStates(remote, local).logs.map((l) => l.id)).toEqual(["a"]);
  });

  it("takes the newer settings and never lets untouched defaults win", () => {
    const mine = state([], { settings: settings({ name: "Omar", level: 3, theme: "glacier" }), settingsAt: 5000 });
    const freshPhone = state([], { onboarded: false });
    expect(mergeStates(freshPhone, mine).settings.name).toBe("Omar");
    expect(mergeStates(mine, freshPhone).settings.name).toBe("Omar");
    const later = state([], { settings: settings({ name: "Omar", level: 1 }), settingsAt: 9000 });
    expect(mergeStates(mine, later).settings.level).toBe(1);
    expect(mergeStates(mine, later).settingsAt).toBe(9000);
  });

  it("keeps a set-up phone set up", () => {
    expect(mergeStates(state([], { onboarded: false }), state([], { onboarded: true })).onboarded).toBe(true);
    expect(mergeStates(state([], { onboarded: false }), state([], { onboarded: false })).onboarded).toBe(false);
  });

  it("uploads a phone's progress unchanged into an empty account", () => {
    const mine = state([log("a", 1000), log("b", 2000)], { settings: settings({ name: "Omar" }), settingsAt: 2000 });
    expect(sameData(mergeStates(mine, null), mine)).toBe(true);
    expect(mergeSummary(mine, mergeStates(mine, null))).toEqual({ added: 0, removed: 0 });
  });

  it("migrates either side, including a pre-accounts save", () => {
    const { updatedAt: _u, ...legacy } = log("old", 1000);
    const merged = mergeStates({ version: 1, settings: DEFAULT_SETTINGS, logs: [legacy], active: null, onboarded: true }, state([log("new", 2000)]));
    expect(merged.logs.map((l) => l.id)).toEqual(["old", "new"]);
    expect(merged.logs[0].updatedAt).toBe(1000);
  });
});

/** Deterministic pseudo-random numbers so a failure always reproduces. */
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function randomPhone(rand: () => number): CloudState {
  const logs: WorkoutLog[] = [];
  const deleted: Record<string, number> = {};
  for (let i = 0; i < 12; i++) {
    const roll = rand();
    const finishedAt = 1000 * (i + 1);
    if (roll < 0.45) logs.push(log(`w${i}`, finishedAt, { feel: (1 + Math.floor(rand() * 5)) as 1, updatedAt: finishedAt + Math.floor(rand() * 4) * 100 }));
    else if (roll < 0.55) deleted[`w${i}`] = finishedAt + 50 + Math.floor(rand() * 3) * 100;
  }
  return state(logs, {
    deleted,
    settings: settings({ name: rand() < 0.5 ? "Omar" : "", level: (1 + Math.floor(rand() * 3)) as 1 }),
    settingsAt: Math.floor(rand() * 3) * 1000,
    onboarded: rand() < 0.7,
  });
}

/** The same data with every object's keys in reverse order, the way the database may hand it back. */
function reorder(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(reorder);
  if (x && typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(x).reverse()) out[k] = reorder((x as Record<string, unknown>)[k]);
    return out;
  }
  return x;
}

describe("mergeStates across random phones", () => {
  const rand = rng(20261210);
  const cases = Array.from({ length: 400 }, () => [randomPhone(rand), randomPhone(rand), randomPhone(rand)] as const);

  it("never loses a workout that neither phone deleted", () => {
    for (const [a, b] of cases) {
      const merged = mergeStates(a, b);
      const gone = new Set([...Object.keys(a.deleted), ...Object.keys(b.deleted)]);
      const expected = new Set([...a.logs, ...b.logs].map((l) => l.id).filter((id) => !gone.has(id)));
      expect(new Set(merged.logs.map((l) => l.id))).toEqual(expected);
      expect(merged.logs.length).toBe(expected.size);
      for (const l of merged.logs) {
        const copies = [...a.logs, ...b.logs].filter((c) => c.id === l.id);
        expect(l.updatedAt).toBe(Math.max(...copies.map((c) => c.updatedAt)));
      }
    }
  });

  it("gives the same answer whichever phone syncs first", () => {
    for (const [a, b, c] of cases) {
      expect(canonical(mergeStates(a, b))).toBe(canonical(mergeStates(b, a)));
      expect(canonical(mergeStates(mergeStates(a, b), c))).toBe(canonical(mergeStates(a, mergeStates(b, c))));
    }
  });

  it("changes nothing when merged again", () => {
    for (const [a, b] of cases) {
      const merged = mergeStates(a, b);
      expect(canonical(mergeStates(merged, merged))).toBe(canonical(merged));
      expect(canonical(mergeStates(merged, a))).toBe(canonical(merged));
      expect(canonical(mergeStates(b, merged))).toBe(canonical(merged));
    }
  });

  it("is not fooled by the database reordering keys", () => {
    for (const [a, b] of cases) {
      const merged = mergeStates(a, b);
      expect(sameData(mergeStates(a, reorder(b)), merged)).toBe(true);
      expect(sameData(reorder(merged), merged)).toBe(true);
    }
  });
});
