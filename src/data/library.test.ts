import { describe, expect, it } from "vitest";
import { EXERCISES, EXERCISE_MAP } from "./exercises";
import { MUSCLES } from "./muscles";
import { ALL_TEMPLATES } from "./workouts";
import { candidates, slotActive } from "../engine/generate";
import type { EquipmentId, Level } from "./types";

const ALL_EQUIPMENT = new Set<EquipmentId>(["bench", "dumbbell", "tower", "miniband", "hipband"]);

describe("exercise library", () => {
  it("has a large library with unique ids", () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(130);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });

  it("only uses the five pieces of equipment the athlete owns", () => {
    for (const e of EXERCISES) for (const q of e.equipment) expect(ALL_EQUIPMENT.has(q)).toBe(true);
  });

  it.each(EXERCISES.map((e) => [e.id, e] as const))("%s animation draws exactly the gear it lists", (_, e) => {
    const drawn = new Set<string>();
    for (const p of e.anim.props ?? []) {
      if (p.kind === "bench" || p.kind === "tower") drawn.add(p.kind);
      if (p.kind === "db") drawn.add("dumbbell");
      if (p.kind === "band") drawn.add(p.type === "mini" ? "miniband" : "hipband");
    }
    expect([...drawn].sort()).toEqual([...new Set(e.equipment)].sort());
    const banded = e.equipment.includes("miniband") || e.equipment.includes("hipband");
    expect(!!e.band).toBe(banded);
    if (e.band) expect(e.equipment).toContain(e.band.type === "mini" ? "miniband" : "hipband");
  });

  it.each(EXERCISES.map((e) => [e.id, e] as const))("%s is complete and animatable", (_, e) => {
    expect(e.steps.length).toBeGreaterThanOrEqual(2);
    expect(e.cues.length).toBeGreaterThanOrEqual(1);
    expect(e.primary.length).toBeGreaterThanOrEqual(1);
    for (const m of [...e.primary, ...e.secondary]) expect(MUSCLES[m]).toBeDefined();
    expect(e.anim.frames.length).toBeGreaterThanOrEqual(2);
    for (const step of e.anim.seq) if ("to" in step) expect(step.to).toBeLessThan(e.anim.frames.length);
    if (e.equipment.includes("dumbbell") && !e.load) {
      // Dumbbell moves need a starting weight unless they are mobility work.
      expect(["mobility", "stretch"]).toContain(e.pattern);
    }
    if (e.load) for (const w of e.load) expect(w).toBeGreaterThanOrEqual(10);
    if (e.load) for (const w of e.load) expect(w).toBeLessThanOrEqual(50);
    if (e.load) for (const w of e.load) expect(w % 5, `${e.id} load ${w} is not a real dumbbell setting`).toBe(0);
  });
});

describe("workout templates", () => {
  it("have unique ids and only reference real exercises", () => {
    expect(new Set(ALL_TEMPLATES.map((t) => t.id)).size).toBe(ALL_TEMPLATES.length);
    for (const t of ALL_TEMPLATES) {
      expect(EXERCISE_MAP[t.cover], `${t.id} cover`).toBeDefined();
      for (const s of t.slots) {
        for (const id of s.prefer ?? []) expect(EXERCISE_MAP[id], `${t.id}/${s.label} prefers ${id}`).toBeDefined();
        for (const id of s.avoid ?? []) expect(EXERCISE_MAP[id], `${t.id}/${s.label} avoids ${id}`).toBeDefined();
      }
    }
  });

  it.each(ALL_TEMPLATES.map((t) => [t.id, t] as const))("%s fills every slot at every level", (_, t) => {
    for (const level of [1, 2, 3] as Level[]) {
      const used = new Set<string>();
      for (const s of t.slots) {
        if (!slotActive(s, "long")) continue;
        const pick = candidates(s, { level, length: "long", equipment: ALL_EQUIPMENT, seed: 1, jitter: 0 }, used)[0];
        expect(pick, `${t.id} / ${s.label} @ level ${level}`).toBeDefined();
        used.add(pick.id);
      }
    }
  });
});
