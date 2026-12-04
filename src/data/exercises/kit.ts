import { add, mul } from "../../anim/body";
import { CH, FK, HANG, IK, P, bodyLine, neckOf, pose, shoulderOf, stand } from "../../anim/poses";
import type { Anchor, AnimSpec, PropSpec, Step, Vec } from "../../anim/types";
import type { MuscleId } from "../muscles";
import type { BandHint, EquipmentId, Exercise, Level, Pattern, Role } from "../types";

export { CH, FK, HANG, IK, P, bodyLine, neckOf, pose, shoulderOf, stand };

const rad = (d: number) => (d * Math.PI) / 180;

export const PAD_TOP = 45;
const TORSO_R = 12.6;

/**
 * Lying on the back pad of a bench whose hinge sits at x.
 * angle: 0 flat, + incline, - decline. t slides the hip along the spine (negative = toward the seat).
 */
export function onBackPad(angle: number, t = 0, x = 0): { hip: Vec; torso: number } {
  const d: Vec = [-Math.cos(rad(angle)), Math.sin(rad(angle))];
  const n: Vec = [d[1], -d[0]];
  const base = add([x, PAD_TOP], mul(n, TORSO_R));
  return { hip: add(base, mul(d, t)), torso: angle - 90 };
}

/** Prone on a flipped bench's back pad (head toward +x, chest on the pad). */
export function proneOnPad(angle: number, t = 0, x = 0): { hip: Vec; torso: number } {
  const d: Vec = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const n: Vec = [-d[1], d[0]];
  const base = add([x, PAD_TOP], mul(n, TORSO_R));
  return { hip: add(base, mul(d, t)), torso: 90 - angle };
}

/** Straight supine body line from the ankle heading toward -x at `elev` degrees. */
export function supineFromAnkle(ankle: Vec, elev: number): { hip: Vec; torso: number } {
  const d: Vec = [-Math.cos(rad(elev)), Math.sin(rad(elev))];
  return { hip: add(ankle, mul(d, 86.4)), torso: elev - 90 };
}

export const bench = (back = 0, extra: Partial<Extract<PropSpec, { kind: "bench" }>> = {}): PropSpec => ({
  kind: "bench",
  x: 0,
  back,
  ...extra,
});

export const db = (
  at: Extract<PropSpec, { kind: "db" }>["at"],
  look: "face" | "side" = "face",
  extra: Partial<Extract<PropSpec, { kind: "db" }>> = {},
): PropSpec => ({
  kind: "db",
  at,
  look,
  ...extra,
});

export const tower = (x: number, extra: Partial<Extract<PropSpec, { kind: "tower" }>> = {}): PropSpec => ({ kind: "tower", x, ...extra });

export const mini = (a: Anchor, b: Anchor): PropSpec => ({ kind: "band", type: "mini", a, b });
export const fabric = (a: Anchor, b: Anchor): PropSpec => ({ kind: "band", type: "fabric", a, b });
export const aboveKnees = (type: "mini" | "fabric" = "fabric"): PropSpec => ({
  kind: "band",
  type,
  a: { j: "kneeN", to: "hipN", t: 0.2 },
  b: { j: "kneeF", to: "hipF", t: 0.2 },
});
export const ankles = (type: "mini" | "fabric" = "mini"): PropSpec => ({
  kind: "band",
  type,
  a: { j: "ankleN", to: "kneeN", t: 0.12 },
  b: { j: "ankleF", to: "kneeF", t: 0.12 },
});
export const wrists = (type: "mini" | "fabric" = "mini"): PropSpec => ({
  kind: "band",
  type,
  a: { j: "gripN", to: "elbowN", t: 0.18 },
  b: { j: "gripF", to: "elbowF", t: 0.18 },
});

/** Common timing patterns. Frame 0 is always the start position. */
export const SEQ = {
  /** Lower to frame 1 (eccentric), drive back up to 0. */
  press: (down = 1.6, up = 0.9): Step[] => [{ to: 1, dur: down }, { hold: 0.25 }, { to: 0, dur: up, effort: true }, { hold: 0.45 }],
  /** Lift/pull to frame 1 with effort, lower back under control. */
  lift: (up = 0.9, down = 1.5, top = 0.3): Step[] => [{ to: 1, dur: up, effort: true }, { hold: top }, { to: 0, dur: down }, { hold: 0.35 }],
  /** Move into an isometric position and hold it. */
  hold: (into = 1.1, hold = 2.6): Step[] => [{ to: 1, dur: into, effort: true }, { hold }, { to: 0, dur: 1.0 }, { hold: 0.5 }],
  /** Alternate sides: frames [base, sideA, base?, sideB] given as [base, a, b]. */
  alt: (go = 0.8, back = 0.8, pause = 0.25): Step[] => [
    { to: 1, dur: go, effort: true },
    { hold: pause },
    { to: 0, dur: back },
    { to: 2, dur: go, effort: true },
    { hold: pause },
    { to: 0, dur: back },
  ],
  /** Fast alternating between frame 0 and 1 (cardio, marching). */
  swap: (t = 0.32): Step[] => [
    { to: 1, dur: t, effort: true, ease: "inOut" },
    { to: 0, dur: t, effort: true, ease: "inOut" },
  ],
  /** Gentle breathing loop for stretches. */
  breathe: (t = 2.2): Step[] => [{ to: 1, dur: t, ease: "inOut" }, { hold: 0.8 }, { to: 0, dur: t, ease: "inOut" }, { hold: 0.6 }],
};

export interface ExInput {
  id: string;
  name: string;
  short: string;
  equipment?: EquipmentId[];
  primary: MuscleId[];
  secondary?: MuscleId[];
  pattern: Pattern;
  roles: Role[];
  level?: Level;
  mechanics?: "compound" | "isolation";
  kind?: "reps" | "time";
  reps?: [number, number];
  perSide?: boolean;
  setup?: string;
  band?: BandHint;
  load?: [number, number, number];
  steps: string[];
  cues: string[];
  mistakes: string[];
  intensity?: number;
  tempo?: number;
  anim: AnimSpec;
  tags?: string[];
}

const ISOLATION_PATTERNS: Pattern[] = [
  "fly",
  "rear-delt",
  "shrug",
  "lateral-raise",
  "front-raise",
  "curl",
  "tri-ext",
  "forearm",
  "leg-curl",
  "leg-ext",
  "calf",
  "abduction",
  "adduction",
  "kickback",
  "pullover",
];

function defaultIntensity(e: ExInput): number {
  if (e.roles.every((r) => r === "warmup" || r === "cooldown")) return 0.15;
  if (e.pattern === "stretch") return 0.1;
  if (e.pattern === "mobility" || e.pattern === "activation") return 0.25;
  if (e.pattern === "cardio" || e.pattern === "plyo") return 0.55;
  if (e.equipment?.includes("miniband") || e.equipment?.includes("hipband")) return e.equipment.includes("dumbbell") ? 0.85 : 0.6;
  if (ISOLATION_PATTERNS.includes(e.pattern)) return 0.75;
  return 0.95;
}

export function ex(e: ExInput): Exercise {
  const mechanics = e.mechanics ?? (ISOLATION_PATTERNS.includes(e.pattern) ? "isolation" : "compound");
  const kind = e.kind ?? "reps";
  return {
    id: e.id,
    name: e.name,
    short: e.short,
    equipment: e.equipment ?? [],
    primary: e.primary,
    secondary: e.secondary ?? [],
    pattern: e.pattern,
    roles: e.roles,
    level: e.level ?? 1,
    mechanics,
    kind,
    reps: e.reps ?? (kind === "time" ? [30, 45] : mechanics === "compound" ? [8, 12] : [10, 15]),
    perSide: e.perSide ?? false,
    setup: e.setup,
    band: e.band,
    load: e.load,
    steps: e.steps,
    cues: e.cues,
    mistakes: e.mistakes,
    intensity: e.intensity ?? defaultIntensity(e),
    tempo: e.tempo ?? (kind === "time" ? 1 : 3),
    anim: e.anim,
    tags: e.tags ?? [],
  };
}
