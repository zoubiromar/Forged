import type { AnimSpec } from "../anim/types";
import type { GroupId, MuscleId } from "./muscles";

export type EquipmentId = "bench" | "dumbbell" | "tower" | "miniband" | "hipband";

/** Where an exercise can sit in a session. Order of a workout is built from these. */
export type Role = "warmup" | "main" | "secondary" | "accessory" | "isolation" | "finisher" | "core" | "conditioning" | "cooldown";

export type Pattern =
  | "h-push"
  | "incline-push"
  | "v-push"
  | "dip"
  | "fly"
  | "v-pull"
  | "h-pull"
  | "pullover"
  | "rear-delt"
  | "shrug"
  | "lateral-raise"
  | "front-raise"
  | "upright-row"
  | "curl"
  | "tri-ext"
  | "tri-press"
  | "forearm"
  | "squat"
  | "lunge"
  | "hinge"
  | "bridge"
  | "leg-curl"
  | "leg-ext"
  | "calf"
  | "abduction"
  | "adduction"
  | "kickback"
  | "back-ext"
  | "core-flex"
  | "leg-raise"
  | "anti-ext"
  | "anti-rot"
  | "rotation"
  | "lateral-core"
  | "carry"
  | "plyo"
  | "cardio"
  | "complex"
  | "mobility"
  | "activation"
  | "stretch";

export type Level = 1 | 2 | 3;

export interface BandHint {
  type: "mini" | "fabric";
  /** Mini: 1 Light … 5 XX-Heavy. Fabric: 1 Light … 3 Heavy. */
  level: number;
}

export interface Exercise {
  id: string;
  name: string;
  short: string;
  equipment: EquipmentId[];
  primary: MuscleId[];
  secondary: MuscleId[];
  pattern: Pattern;
  roles: Role[];
  level: Level;
  mechanics: "compound" | "isolation";
  kind: "reps" | "time";
  /** Default rep range, or seconds for timed holds. */
  reps: [number, number];
  perSide: boolean;
  setup?: string;
  band?: BandHint;
  /** Suggested starting dumbbell weight in lb for beginner / intermediate / advanced. */
  load?: [number, number, number];
  steps: string[];
  cues: string[];
  mistakes: string[];
  /** 0..1 how much systemic and local fatigue a hard set creates. */
  intensity: number;
  /** Seconds per rep for time estimates. */
  tempo: number;
  anim: AnimSpec;
  tags: string[];
}

export interface Prescription {
  sets: number;
  /** Reps (or seconds for timed work). */
  reps: [number, number];
  kind: "reps" | "time";
  perSide: boolean;
  rest: number;
  /** Suggested load in lb when the exercise uses the dumbbell. */
  weight?: number;
  note?: string;
}

export type SessionLength = "quick" | "standard" | "long";

export interface SlotSpec {
  role: Role;
  /** Human label for the slot ("Vertical pull"). */
  label: string;
  patterns: Pattern[];
  /** At least one of these must be a primary muscle of the chosen exercise. */
  targets?: MuscleId[];
  /** Curated first choice(s). */
  prefer?: string[];
  /** Exercises that should never land here. */
  avoid?: string[];
  /** Only include for sessions at least this long. */
  min?: SessionLength;
  /** Override sets/reps/rest for this slot. */
  sets?: number;
  reps?: [number, number];
  rest?: number;
  /** Superset/circuit label, e.g. "A". Rows sharing a label are linked. */
  group?: string;
}

export type WorkoutFormat = "straight" | "superset" | "circuit";

export interface WorkoutTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: WorkoutCategory;
  focus: GroupId[];
  format: WorkoutFormat;
  /** Rounds for circuits. */
  rounds?: number;
  level: Level;
  /** Exercise used to draw the cover art. */
  cover: string;
  slots: SlotSpec[];
  tags: string[];
  /** Gear this workout promises to stay within (e.g. bands only). Omitted = anything the athlete owns. */
  gear?: EquipmentId[];
}

export type WorkoutCategory = "split" | "full" | "upper" | "lower" | "arms" | "core" | "conditioning" | "bands" | "recovery";
