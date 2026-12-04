import { describe, expect, it } from "vitest";
import { EXERCISE_MAP } from "../data/exercises";
import { MUSCLES } from "../data/muscles";
import type { EquipmentId, Role } from "../data/types";
import { TEMPLATE_MAP } from "../data/workouts";
import type { WorkoutLog } from "../store/types";
import { rankTemplates } from "./coach";
import { buildSession, candidates, estimateSeconds, reroll, rerollOptions, SUPERSET_GAP, supersetFlow, swapTo, templateFit, type GenContext } from "./generate";
import { sessionToLog } from "./log";
import { clampWeight, suggestWeight } from "./progression";
import { muscleStates } from "./recovery";
import { badgesUnlockedBy, earnedBadges } from "./badges";
import { DEFAULT_SETTINGS } from "../store/store";

const ALL = new Set<EquipmentId>(["bench", "dumbbell", "tower", "miniband", "hipband"]);
const ctx = (over: Partial<GenContext> = {}): GenContext => ({ level: 2, length: "standard", equipment: ALL, seed: 42, jitter: 0, ...over });

/** Simulate finishing a template at a given time with every row checked. */
function train(templateId: string, at: Date, logs: WorkoutLog[]): WorkoutLog {
  const session = buildSession(TEMPLATE_MAP[templateId], ctx({ logs }), "library");
  session.startedAt = at.getTime() - 50 * 60 * 1000;
  for (const it of session.items) it.done = true;
  return sessionToLog(session, at.getTime(), logs);
}

const ROLE_ORDER: Role[] = ["warmup", "main", "secondary", "accessory", "isolation", "finisher", "conditioning", "core", "cooldown"];

describe("recovery model", () => {
  it("fatigues trained muscles and recovers them over their recovery window", () => {
    const mon = new Date(2026, 10, 2, 18);
    const log = train("legs", mon, []);
    const right = muscleStates([log], mon.getTime() + 60 * 60 * 1000);
    expect(right.quads.readiness).toBeLessThan(0.45);
    expect(right.biceps.readiness).toBeGreaterThan(0.95);
    const later = muscleStates([log], mon.getTime() + MUSCLES.quads.recoveryH * 3600 * 1000);
    expect(later.quads.readiness).toBeGreaterThan(0.9);
  });

  it("tracks weekly volume and staleness", () => {
    const now = new Date(2026, 10, 9, 12);
    const fresh = muscleStates([], now.getTime());
    expect(fresh.lats.need).toBe(1);
    const log = train("pull", new Date(2026, 10, 8, 18), []);
    const after = muscleStates([log], now.getTime());
    expect(after.lats.weekly).toBeGreaterThan(5);
    expect(after.lats.need).toBeLessThan(fresh.lats.need);
  });
});

describe("coach recommendations", () => {
  const base = { level: 2 as const, length: "standard" as const, equipment: ALL };

  it("starts brand-new users with a full-body session", () => {
    const recs = rankTemplates({ ...base, logs: [], now: new Date(2026, 10, 2, 9) });
    expect(recs[0].template.id).toBe("full");
  });

  it("Mon legs+shoulders, Wed chest+biceps → Fri back+triceps", () => {
    const logs: WorkoutLog[] = [];
    logs.push(train("legs-shoulders", new Date(2026, 10, 2, 18), logs));
    logs.push(train("chest-bis", new Date(2026, 10, 4, 18), logs));
    const recs = rankTemplates({ ...base, logs, now: new Date(2026, 10, 6, 17) });
    expect(recs[0].template.id).toBe("back-tris");
    expect(recs[0].reasons.join(" ")).toMatch(/Back/);
  });

  it("does not hammer the same muscles two days running", () => {
    const logs = [train("push", new Date(2026, 10, 2, 18), [])];
    const recs = rankTemplates({ ...base, logs, now: new Date(2026, 10, 3, 18) });
    expect(recs[0].template.focus).not.toContain("chest");
    expect(["push", "chest-tris", "chest-bis", "chest-back"]).not.toContain(recs[0].template.id);
  });

  it("prescribes recovery after a hard streak", () => {
    const logs: WorkoutLog[] = [];
    logs.push(train("full", new Date(2026, 10, 2, 18), logs));
    logs.push(train("upper", new Date(2026, 10, 3, 18), logs));
    logs.push(train("lower", new Date(2026, 10, 4, 18), logs));
    logs.push(train("full", new Date(2026, 10, 5, 18), logs));
    const recs = rankTemplates({ ...base, logs, now: new Date(2026, 10, 6, 9) });
    expect(recs[0].template.id).toBe("recovery");
  });
});

describe("session generation", () => {
  it("keeps the template's intentional order", () => {
    for (const id of ["push", "pull", "legs", "full", "back-tris"]) {
      const s = buildSession(TEMPLATE_MAP[id], ctx({ length: "long" }), "library");
      expect(s.items[0].slot.role).toBe("warmup");
      expect(s.items[s.items.length - 1].slot.role).toBe("cooldown");
      const firstMain = s.items.findIndex((i) => i.slot.role === "main");
      const firstIso = s.items.findIndex((i) => i.slot.role === "isolation");
      if (firstIso >= 0) expect(firstMain).toBeLessThan(firstIso);
    }
  });

  it("never repeats an exercise inside one session", () => {
    for (const t of Object.values(TEMPLATE_MAP)) {
      const s = buildSession(t, ctx({ length: "long" }), "library");
      const ids = s.items.map((i) => i.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("respects the equipment you have", () => {
    const none = new Set<EquipmentId>();
    const s = buildSession(TEMPLATE_MAP.full, ctx({ equipment: none }), "library");
    for (const it of s.items) expect(EXERCISE_MAP[it.exerciseId].equipment).toEqual([]);
  });

  it("is deterministic for the same seed", () => {
    const a = buildSession(TEMPLATE_MAP.push, ctx({ jitter: 0.8, seed: 7 }), "coach");
    const b = buildSession(TEMPLATE_MAP.push, ctx({ jitter: 0.8, seed: 7 }), "coach");
    expect(a.items.map((i) => i.exerciseId)).toEqual(b.items.map((i) => i.exerciseId));
  });
});

describe("reroll", () => {
  it("swaps within the same slot role and movement pattern, without duplicates", () => {
    let s = buildSession(TEMPLATE_MAP.pull, ctx(), "library");
    const idx = s.items.findIndex((i) => i.slot.role === "main");
    const slot = s.items[idx].slot;
    const seen = new Set<string>([s.items[idx].exerciseId]);
    for (let n = 0; n < 6; n++) {
      s = reroll(s, idx, ctx());
      const item = s.items[idx];
      const ex = EXERCISE_MAP[item.exerciseId];
      expect(item.slot.role).toBe(slot.role);
      expect(slot.patterns.includes(ex.pattern) || slot.prefer?.includes(ex.id)).toBe(true);
      const ids = s.items.map((i) => i.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
      seen.add(item.exerciseId);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it("keeps every row in its original position", () => {
    const s = buildSession(TEMPLATE_MAP.legs, ctx(), "library");
    const roles = s.items.map((i) => i.slot.role);
    const after = reroll(reroll(s, 1, ctx()), 3, ctx());
    expect(after.items.map((i) => i.slot.role)).toEqual(roles);
    for (let i = 1; i < roles.length; i++) {
      if (roles[i] === "cooldown") continue;
      expect(ROLE_ORDER.indexOf(roles[i])).toBeGreaterThanOrEqual(ROLE_ORDER.indexOf(roles[i - 1]) - 6);
    }
  });

  it("offers real alternatives for the important slots", () => {
    const pull = TEMPLATE_MAP.pull;
    const vPull = pull.slots.find((s) => s.label === "Vertical pull")!;
    const options = candidates(vPull, ctx(), new Set());
    expect(options.map((e) => e.id)).toEqual(expect.arrayContaining(["pullup", "chinup", "pullup-negative"]));
  });
});

describe("progression", () => {
  it("adds weight after hitting the top of the range, within the dumbbell's limits", () => {
    const ex = EXERCISE_MAP["db-row"];
    const rx = { sets: 3, reps: [8, 12] as [number, number], kind: "reps" as const, perSide: true, rest: 90 };
    const log = {
      date: "2026-11-02",
      exercises: [
        {
          exerciseId: "db-row",
          sets: [
            { reps: 12, weight: 35, at: 0 },
            { reps: 12, weight: 35, at: 0 },
            { reps: 12, weight: 35, at: 0 },
          ],
        },
      ],
    } as unknown as WorkoutLog;
    expect(suggestWeight(ex, rx, 2, [log]).weight).toBe(40);
    const maxed = { ...log, exercises: [{ exerciseId: "db-row", sets: [{ reps: 12, weight: 50, at: 0 }] }] } as unknown as WorkoutLog;
    expect(suggestWeight(ex, rx, 2, [maxed]).trend).toBe("max");
    expect(clampWeight(3)).toBe(10);
    expect(clampWeight(61)).toBe(50);
  });

  it("only ever suggests weights the Eisenlink can actually load", () => {
    const real = new Set([10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(clampWeight(12.5)).toBe(15);
    expect(clampWeight(22)).toBe(20);
    for (const ex of Object.values(EXERCISE_MAP)) {
      if (!ex.equipment.includes("dumbbell")) continue;
      const rx = { sets: 3, reps: ex.reps, kind: ex.kind, perSide: ex.perSide, rest: 60 } as const;
      for (const lvl of [1, 2, 3] as const) {
        expect(real.has(suggestWeight(ex, rx, lvl, []).weight), `${ex.id} L${lvl}`).toBe(true);
        for (const w of [10, 25, 50]) {
          for (const reps of [1, ex.reps[0], ex.reps[1]]) {
            const log = { date: "2026-11-02", exercises: [{ exerciseId: ex.id, sets: [{ reps, weight: w, at: 0 }] }] } as unknown as WorkoutLog;
            expect(real.has(suggestWeight(ex, rx, lvl, [log]).weight), `${ex.id} after ${reps}@${w}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("trophies", () => {
  const settings = { ...DEFAULT_SETTINGS, weeklyGoal: 2 };

  it("unlocks First Rep on the first log only", () => {
    const logs: WorkoutLog[] = [];
    logs.push(train("push", new Date(2026, 10, 2, 18), logs));
    expect(badgesUnlockedBy(logs[0].id, logs, settings).map((b) => b.id)).toContain("first");
    logs.push(train("pull", new Date(2026, 10, 3, 18), logs));
    expect(badgesUnlockedBy(logs[1].id, logs, settings).map((b) => b.id)).not.toContain("first");
  });

  it("counts week streaks against the weekly goal", () => {
    const logs: WorkoutLog[] = [];
    for (let w = 0; w < 4; w++) {
      logs.push(train("upper", new Date(2026, 10, 2 + w * 7, 18), logs));
      logs.push(train("lower", new Date(2026, 10, 4 + w * 7, 18), logs));
    }
    const earned = earnedBadges(logs, settings);
    expect(earned.has("goal")).toBe(true);
    expect(earned.has("month-strong")).toBe(true);
    expect(earned.has("unbreakable")).toBe(false);
  });

  it("awards Maxed Out for a 50 lb set", () => {
    const logs = [train("legs", new Date(2026, 10, 2, 18), [])];
    expect(earnedBadges(logs, settings).has("maxed")).toBe(false);
    logs[0].exercises[0].sets = [{ reps: 8, weight: 50, at: logs[0].finishedAt }];
    expect(earnedBadges(logs, settings).has("maxed")).toBe(true);
  });
});

describe("logging", () => {
  it("re-estimates the duration of a session left open overnight", () => {
    const session = buildSession(TEMPLATE_MAP.push, ctx(), "library");
    const finished = new Date(2026, 10, 3, 9).getTime();
    session.startedAt = finished - 20 * 3600 * 1000;
    for (const it of session.items) it.done = true;
    const log = sessionToLog(session, finished, []);
    const minutes = (log.finishedAt - log.startedAt) / 60000;
    expect(minutes).toBeGreaterThan(10);
    expect(minutes).toBeLessThanOrEqual(180);
  });
});

describe("supersets", () => {
  it("hand the first exercise straight to its partner and send the partner back", () => {
    const session = buildSession(TEMPLATE_MAP.express, ctx(), "library");
    const [a1, a2] = session.items;
    expect(a1.slot.group).toBe("A");
    expect(a1.rx.rest).toBe(SUPERSET_GAP);
    expect(a2.rx.rest).toBeGreaterThan(SUPERSET_GAP);
    expect(supersetFlow(session.items, 0).next?.key).toBe(a2.key);
    expect(supersetFlow(session.items, 1).back?.key).toBe(a1.key);
    const rerolled = reroll(session, 0, ctx());
    expect(rerolled.items[0].rx.rest).toBe(SUPERSET_GAP);
  });

  it("keeps the express workout close to its 20 minutes", () => {
    const minutes = estimateSeconds(buildSession(TEMPLATE_MAP.express, ctx(), "library").items) / 60;
    expect(minutes).toBeLessThan(26);
  });

  it("Spartan 300 adds up to exactly 300 reps", () => {
    const session = buildSession(TEMPLATE_MAP.spartan, ctx({ level: 3 }), "library");
    const reps = session.items.reduce((a, it) => a + it.rx.reps[0] * it.rx.sets * (it.rx.perSide ? 2 : 1), 0);
    expect(reps).toBe(300);
  });
});

describe("limited gear", () => {
  it("the coach only suggests workouts the remaining gear can deliver", () => {
    const bodyweight = new Set<EquipmentId>();
    const logs: WorkoutLog[] = [];
    logs.push(train("legs", new Date(2026, 10, 2, 18), logs));
    const recs = rankTemplates({ level: 2, length: "standard", equipment: bodyweight, logs, now: new Date(2026, 10, 4, 17) });
    for (const r of recs) expect(templateFit(r.template, bodyweight).ratio, r.template.id).toBeGreaterThanOrEqual(0.6);
    expect(recs.map((r) => r.template.id)).not.toContain("pull");
  });

  it("reports what a workout is missing", () => {
    const noTower = new Set<EquipmentId>(["bench", "dumbbell", "miniband", "hipband"]);
    const fit = templateFit(TEMPLATE_MAP["tower-power"], noTower);
    expect(fit.missing).toEqual(["tower"]);
    expect(fit.ratio).toBeLessThan(0.6);
    expect(templateFit(TEMPLATE_MAP.grip, new Set()).ratio).toBe(0);
  });
});

describe("coach judgement", () => {
  const base = { level: 2 as const, length: "standard" as const, equipment: ALL };

  it("waits 48 hours before hitting the legs again on a body-part split", () => {
    const logs: WorkoutLog[] = [];
    logs.push(train("chest-tris", new Date(2026, 10, 2, 18), logs));
    logs.push(train("back-bis", new Date(2026, 10, 3, 18), logs));
    logs.push(train("legs-shoulders", new Date(2026, 10, 5, 18), logs));
    const top = rankTemplates({ ...base, logs, now: new Date(2026, 10, 7, 10) })[0];
    expect(["legs", "lower", "glutes-hams", "legs-shoulders"]).not.toContain(top.template.id);
  });

  it("brings you back with full body after a week or more off", () => {
    const logs = [train("upper", new Date(2026, 10, 1, 18), [])];
    const top = rankTemplates({ ...base, logs, now: new Date(2026, 10, 13, 17) })[0];
    expect(top.template.id).toBe("full");
    expect(top.reasons[0]).toMatch(/12 days/);
  });

  it("keeps the rest of the day light after you've trained", () => {
    const logs = [train("legs", new Date(2026, 10, 5, 8), [])];
    const top = rankTemplates({ ...base, logs, now: new Date(2026, 10, 5, 19) })[0];
    expect(top.template.id).toBe("recovery");
    expect(top.reasons[0]).toMatch(/already trained today/);
  });

  it("runs push / pull / legs in order", () => {
    const logs: WorkoutLog[] = [];
    logs.push(train("push", new Date(2026, 10, 2, 18), logs));
    expect(["legs", "lower", "glutes-hams", "pull", "back-bis"]).toContain(rankTemplates({ ...base, logs, now: new Date(2026, 10, 3, 17) })[0].template.id);
    logs.push(train("pull", new Date(2026, 10, 3, 18), logs));
    expect(["legs", "lower", "glutes-hams"]).toContain(rankTemplates({ ...base, logs, now: new Date(2026, 10, 4, 17) })[0].template.id);
  });
});

describe("picking a replacement", () => {
  it("puts the chosen exercise in the same slot and position with a fresh prescription", () => {
    const session = buildSession(TEMPLATE_MAP.push, ctx(), "library");
    const index = 1;
    const options = rerollOptions(session, index, ctx());
    expect(options.length).toBeGreaterThan(2);
    const choice = options[2];
    const logged = { ...session, items: session.items.map((it, i) => (i === index ? { ...it, sets: [{ reps: 8, at: 0 }] } : it)) };
    const swapped = swapTo(logged, index, choice.id, ctx());
    const item = swapped.items[index];
    expect(item.exerciseId).toBe(choice.id);
    expect(item.slot).toBe(session.items[index].slot);
    expect(item.key).toBe(session.items[index].key);
    expect(item.sets).toEqual([]);
    expect(item.seen).toContain(choice.id);
    expect(swapped.items.filter((_, i) => i !== index).map((it) => it.exerciseId)).toEqual(
      session.items.filter((_, i) => i !== index).map((it) => it.exerciseId),
    );
    expect(swapTo(session, index, "not-an-exercise", ctx())).toBe(session);
  });
});
