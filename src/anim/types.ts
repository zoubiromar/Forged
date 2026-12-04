/** World coordinates are centimetres with y pointing up and the floor at y = 0. */
export type Vec = readonly [number, number];

/**
 * Angles use one convention everywhere: degrees, where 0 points straight up,
 * 90 points forward (+x, the direction a side-view figure faces), 180 points
 * down and -90 points backward.
 */
export interface LimbIK {
  /** Target for the grip centre (arms) or ankle (legs). */
  ik: Vec;
  /** Direction the elbow/knee should bulge toward. */
  pole?: Vec;
  /** "torso" places the target in the chest frame: x = forward, y = along the spine from the neck. */
  rel?: "torso";
  /** Projected length multipliers for upper and lower segment (foreshortening). */
  len?: readonly [number, number];
  /**
   * Which side of the root→target line the elbow/knee sits on (+1 counter-clockwise, -1 clockwise).
   * Set by the timeline so a joint never flips sides mid-move; overrides the pole.
   */
  side?: 1 | -1;
}

export interface LimbFK {
  fk: readonly [number, number];
  len?: readonly [number, number];
}

export type Limb = LimbIK | LimbFK;

export interface Pose {
  hip: Vec;
  torso: number;
  /** Bend of the upper spine relative to the lower spine. */
  curve?: number;
  /** Head tilt relative to the upper spine. */
  head?: number;
  aN: Limb;
  aF: Limb;
  lN: Limb;
  lF: Limb;
  /** Absolute foot angles; default keeps planted feet flat and relaxes hanging feet. */
  fN?: number;
  fF?: number;
  /** Shoulder elevation (cm) along the spine: + shrug, - depress. */
  sh?: number;
}

export type Ease = "inOut" | "in" | "out" | "linear" | "snap" | "spring" | "steady";

export type Step = { to: number; dur: number; ease?: Ease; effort?: boolean } | { hold: number };

export type JointName =
  | "hip"
  | "mid"
  | "neck"
  | "head"
  | "shoulderN"
  | "shoulderF"
  | "elbowN"
  | "elbowF"
  | "gripN"
  | "gripF"
  | "hipN"
  | "hipF"
  | "kneeN"
  | "kneeF"
  | "ankleN"
  | "ankleF"
  | "toeN"
  | "toeF";

export type Anchor = JointName | { j: JointName; to: JointName; t: number } | Vec;

export type PropSpec =
  | {
      kind: "bench";
      x: number;
      /** Back pad angle: 0 flat, positive incline (head end up), negative decline. */
      back: number;
      seat?: number;
      rollers?: boolean;
      /** Draw the bench pointing the other way (back pad toward +x). */
      flip?: boolean;
      /** "end" draws the bench end-on (cross-section), "top" from above. */
      look?: "side" | "end" | "top";
      y?: number;
    }
  | {
      kind: "tower";
      x: number;
      bar?: number;
      dip?: number;
      /** Which way the dip arms / bar bracket extend from the upright. */
      dir?: 1 | -1;
      look?: "side" | "front";
    }
  | {
      kind: "db";
      at: "aN" | "aF" | "both" | "chest" | "hips" | "feet" | "floor";
      /** "face" shows the square plate; "side" shows the dumbbell in profile. */
      look?: "face" | "side";
      /** Rotation in degrees. For hands it is relative to the forearm, otherwise absolute. */
      angle?: number;
      /** Offset in the local frame (hand: along forearm / across; chest: forward / up). */
      offset?: Vec;
      /** For floor placement. */
      pos?: Vec;
    }
  | {
      kind: "band";
      type: "mini" | "fabric";
      a: Anchor;
      b: Anchor;
    };

export interface AnimSpec {
  view?: "side" | "front";
  frames: Pose[];
  seq: Step[];
  props?: PropSpec[];
  /** Mirror horizontally. */
  mirror?: boolean;
  /** Joint whose path is traced in the large view. */
  trace?: JointName;
  /** Camera override [centerX, centerY, size]. */
  cam?: readonly [number, number, number];
  /**
   * Rigid transform applied to the solved figure. Lets a pose authored upright
   * (e.g. a front view) be laid on the floor for side planks or clamshells.
   */
  xf?: { rot: number; at?: Vec; dx?: number; dy?: number };
  /** Hide floor line and shadow (top-down scenes). */
  floorless?: boolean;
}

export interface Skeleton {
  view: "side" | "front";
  hip: Vec;
  mid: Vec;
  neck: Vec;
  head: Vec;
  /** Upper spine direction, used for the head band and chest frame. */
  up: Vec;
  shoulderN: Vec;
  shoulderF: Vec;
  elbowN: Vec;
  elbowF: Vec;
  gripN: Vec;
  gripF: Vec;
  hipN: Vec;
  hipF: Vec;
  kneeN: Vec;
  kneeF: Vec;
  ankleN: Vec;
  ankleF: Vec;
  footN: number;
  footF: number;
  toeN: Vec;
  toeF: Vec;
  heelN: Vec;
  heelF: Vec;
}
