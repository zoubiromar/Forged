import type { EquipmentId, Exercise } from "../types";
import { CONDITIONING } from "./conditioning";
import { CORE } from "./core";
import { LEGS } from "./legs";
import { MOBILITY } from "./mobility";
import { PULL } from "./pull";
import { PUSH } from "./push";

export const EXERCISES: Exercise[] = [...PUSH, ...PULL, ...LEGS, ...CORE, ...CONDITIONING, ...MOBILITY];

export const EXERCISE_MAP: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise {
  const e = EXERCISE_MAP[id];
  if (!e) throw new Error(`Unknown exercise: ${id}`);
  return e;
}

export const usesOnly = (e: Exercise, available: Set<EquipmentId>): boolean => e.equipment.every((q) => available.has(q));

export const CATEGORY_OF: Record<string, "Push" | "Pull" | "Legs" | "Core" | "Conditioning" | "Mobility"> = Object.fromEntries([
  ...PUSH.map((e) => [e.id, "Push"]),
  ...PULL.map((e) => [e.id, "Pull"]),
  ...LEGS.map((e) => [e.id, "Legs"]),
  ...CORE.map((e) => [e.id, "Core"]),
  ...CONDITIONING.map((e) => [e.id, "Conditioning"]),
  ...MOBILITY.map((e) => [e.id, "Mobility"]),
]);
