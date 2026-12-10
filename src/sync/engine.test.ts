import { describe, expect, it } from "vitest";
import { sameData } from "../lib/canonical";
import { DEFAULT_SETTINGS } from "../store/store";
import type { CloudState, WorkoutLog } from "../store/types";
import { type Local, type Remote, SyncConflictError, syncOnce } from "./engine";

function log(id: string, finishedAt: number): WorkoutLog {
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
    exercises: [],
    load: {},
    totalSets: 3,
    totalReps: 30,
    volume: 900,
    prs: [],
    updatedAt: finishedAt,
  };
}

const phone = (logs: WorkoutLog[], extra: Partial<CloudState> = {}): CloudState => ({
  version: 2,
  settings: { ...DEFAULT_SETTINGS, name: "Omar" },
  settingsAt: 100,
  logs,
  deleted: {},
  onboarded: true,
  ...extra,
});

/** Round-trip through JSON with keys reversed, like Postgres jsonb hands data back. */
function viaDatabase<T>(x: T): T {
  const reorder = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(reorder)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.keys(v)
              .reverse()
              .map((k) => [k, reorder((v as Record<string, unknown>)[k])]),
          )
        : v;
  return reorder(JSON.parse(JSON.stringify(x))) as T;
}

class FakeRemote implements Remote {
  row: { state: unknown; version: number } | null = null;
  calls: string[] = [];
  offline = false;
  /** Runs just before an update lands, e.g. another phone saving first. */
  beforeUpdate?: () => void;
  /** Runs while the pull is in flight. */
  duringPull?: () => void;

  private guard() {
    if (this.offline) throw new TypeError("Failed to fetch");
  }
  async pull() {
    this.guard();
    this.calls.push("pull");
    this.duringPull?.();
    await Promise.resolve();
    return this.row ? { state: viaDatabase(this.row.state), version: this.row.version } : null;
  }
  async insert(state: CloudState) {
    this.guard();
    this.calls.push("insert");
    if (this.row) return "exists" as const;
    this.row = { state: viaDatabase(state), version: 1 };
    return "ok" as const;
  }
  async update(state: CloudState, version: number) {
    this.guard();
    this.beforeUpdate?.();
    if (!this.row || this.row.version !== version) {
      this.calls.push("conflict");
      return "conflict" as const;
    }
    this.calls.push("update");
    this.row = { state: viaDatabase(state), version: version + 1 };
    return "ok" as const;
  }
  /** Another phone saving its own merged copy straight to the account. */
  otherPhoneSaves(extra: WorkoutLog) {
    const current = this.row!.state as CloudState;
    this.row = { state: viaDatabase({ ...current, logs: [...current.logs, extra] }), version: this.row!.version + 1 };
  }
}

function localPhone(initial: CloudState): Local & { state: CloudState; applied: number } {
  const local = {
    state: initial,
    applied: 0,
    read: () => local.state,
    apply: (merged: CloudState) => {
      local.applied++;
      local.state = merged;
    },
  };
  return local;
}

const ids = (s: unknown) => (s as CloudState).logs.map((l) => l.id);

describe("syncOnce", () => {
  it("uploads the phone's progress unchanged to a new account", async () => {
    const mine = phone([log("a", 1000), log("b", 2000)]);
    const remote = new FakeRemote();
    const local = localPhone(mine);
    expect(await syncOnce(remote, local)).toBe(1);
    expect(remote.calls).toEqual(["pull", "insert"]);
    expect(sameData(remote.row!.state, mine)).toBe(true);
    expect(local.state).toBe(mine);
  });

  it("downloads the account onto a new phone and finishes its setup", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("a", 1000), log("b", 2000), log("c", 3000)], { settingsAt: 3000 }), version: 4 };
    const local = localPhone(phone([], { onboarded: false, settingsAt: 0, settings: { ...DEFAULT_SETTINGS } }));
    expect(await syncOnce(remote, local)).toBe(4);
    expect(ids(local.state)).toEqual(["a", "b", "c"]);
    expect(local.state.onboarded).toBe(true);
    expect(local.state.settings.name).toBe("Omar");
    expect(remote.calls).toEqual(["pull"]);
  });

  it("keeps workouts from both sides on both sides", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("cloud", 1500)]), version: 2 };
    const local = localPhone(phone([log("a", 1000), log("b", 2000)]));
    expect(await syncOnce(remote, local)).toBe(3);
    expect(ids(local.state)).toEqual(["a", "cloud", "b"]);
    expect(ids(remote.row.state)).toEqual(["a", "cloud", "b"]);
  });

  it("re-merges and retries when another phone saved in between", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("cloud", 1500)]), version: 1 };
    let once = true;
    remote.beforeUpdate = () => {
      if (once) remote.otherPhoneSaves(log("other", 2500));
      once = false;
    };
    const local = localPhone(phone([log("a", 1000)]));
    expect(await syncOnce(remote, local)).toBe(3);
    expect(remote.calls).toEqual(["pull", "conflict", "pull", "update"]);
    expect(ids(remote.row.state)).toEqual(["a", "cloud", "other"]);
    expect(ids(local.state)).toEqual(["a", "cloud", "other"]);
  });

  it("gives up after three retries without losing anything on the phone", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("cloud", 1500)]), version: 1 };
    let n = 0;
    remote.beforeUpdate = () => remote.otherPhoneSaves(log(`other${n++}`, 3000 + n));
    const local = localPhone(phone([log("a", 1000)]));
    await expect(syncOnce(remote, local)).rejects.toBeInstanceOf(SyncConflictError);
    expect(remote.calls.filter((c) => c === "conflict")).toHaveLength(4);
    expect(ids(local.state)).toContain("a");
    expect(ids(local.state)).toContain("cloud");
  });

  it("leaves the phone untouched when offline", async () => {
    const remote = new FakeRemote();
    remote.offline = true;
    const mine = phone([log("a", 1000)]);
    const local = localPhone(mine);
    await expect(syncOnce(remote, local)).rejects.toThrow("Failed to fetch");
    expect(local.state).toBe(mine);
    expect(local.applied).toBe(0);
  });

  it("keeps a workout finished while the sync was downloading", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("cloud", 1500)]), version: 1 };
    const local = localPhone(phone([log("a", 1000)]));
    remote.duringPull = () => {
      local.state = { ...local.state, logs: [...local.state.logs, log("just-now", 5000)] };
    };
    await syncOnce(remote, local);
    expect(ids(local.state)).toEqual(["a", "cloud", "just-now"]);
    expect(ids(remote.row.state)).toEqual(["a", "cloud", "just-now"]);
  });

  it("keeps a workout finished while the sync was uploading and sends it next time", async () => {
    const remote = new FakeRemote();
    remote.row = { state: phone([log("cloud", 1500)]), version: 1 };
    const local = localPhone(phone([log("a", 1000)]));
    remote.beforeUpdate = () => {
      local.state = { ...local.state, logs: [...local.state.logs, log("just-now", 5000)] };
      remote.beforeUpdate = undefined;
    };
    await syncOnce(remote, local);
    expect(ids(local.state)).toEqual(["a", "cloud", "just-now"]);
    expect(ids(remote.row.state)).toEqual(["a", "cloud"]);
    await syncOnce(remote, local);
    expect(ids(remote.row.state)).toEqual(["a", "cloud", "just-now"]);
  });

  it("does nothing when both copies already match", async () => {
    const mine = phone([log("a", 1000)]);
    const remote = new FakeRemote();
    remote.row = { state: viaDatabase(mine), version: 7 };
    const local = localPhone(mine);
    expect(await syncOnce(remote, local)).toBe(7);
    expect(remote.calls).toEqual(["pull"]);
  });
});
