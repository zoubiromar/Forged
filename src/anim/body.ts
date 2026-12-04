import type { Limb, LimbIK, Pose, Skeleton, Vec } from "./types";

/** Segment lengths in centimetres for a ~178 cm athlete. */
export const BODY = {
  headR: 11,
  neck: 18,
  torso: 52,
  shoulderDrop: 5,
  upperArm: 30,
  forearm: 29,
  thigh: 44,
  shin: 43,
  shoulderHalf: 18,
  hipHalf: 9,
  /** Standing hip height with a hair of knee bend so IK never snaps. */
  standHip: 93.4,
};

/** Capsule radii [proximal, distal]. */
export const RADII = {
  upperArm: [6.1, 5.0],
  forearm: [5.0, 4.0],
  fist: 4.7,
  thigh: [9.2, 6.3],
  shin: [6.1, 4.4],
  torsoLower: [12.6, 11.2],
  torsoUpper: [11.4, 12.8],
  neck: 5.2,
} as const;

const D2R = Math.PI / 180;

export const dir = (deg: number): Vec => [Math.sin(deg * D2R), Math.cos(deg * D2R)];
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s];
export const len = (a: Vec): number => Math.hypot(a[0], a[1]);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerpV = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const angleOf = (v: Vec): number => Math.atan2(v[0], v[1]) / D2R;
export const norm = (v: Vec): Vec => {
  const l = len(v) || 1e-6;
  return [v[0] / l, v[1] / l];
};
/** Rotate counter-clockwise by deg (y-up coordinates). */
export const rot = (v: Vec, deg: number): Vec => {
  const c = Math.cos(deg * D2R);
  const s = Math.sin(deg * D2R);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};

export const isIK = (l: Limb): l is LimbIK => "ik" in l;

/**
 * Two-bone IK. Returns the middle joint and the (possibly clamped) end point.
 * The pole decides which of the two mirror solutions is used.
 */
export function solveTwoBone(root: Vec, target: Vec, l1: number, l2: number, pole: Vec, side?: 1 | -1): [Vec, Vec] {
  const d = sub(target, root);
  let dist = len(d);
  const maxReach = l1 + l2 - 0.05;
  const minReach = Math.abs(l1 - l2) + 0.5;
  const u = norm(d);
  if (dist > maxReach) dist = maxReach;
  if (dist < minReach) dist = minReach;
  const end = add(root, mul(u, dist));
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA))) / D2R;
  const c1 = add(root, mul(rot(u, a), l1));
  const c2 = add(root, mul(rot(u, -a), l1));
  if (side) return [side > 0 ? c1 : c2, end];
  const p = norm(pole);
  const s1 = (c1[0] - root[0]) * p[0] + (c1[1] - root[1]) * p[1];
  const s2 = (c2[0] - root[0]) * p[0] + (c2[1] - root[1]) * p[1];
  return [s1 >= s2 ? c1 : c2, end];
}

const ARM_POLE: Vec = [-0.4, -1];
const LEG_POLE: Vec = [1, 0.15];

function limb(root: Vec, spec: Limb, l1: number, l2: number, defaultPole: Vec, neck: Vec, up: Vec, naturalSide?: 1 | -1): [Vec, Vec] {
  const s1 = spec.len?.[0] ?? 1;
  const s2 = spec.len?.[1] ?? 1;
  if (isIK(spec)) {
    let target = spec.ik;
    if (spec.rel === "torso") {
      const fwd: Vec = [up[1], -up[0]];
      target = add(neck, add(mul(fwd, spec.ik[0]), mul(up, spec.ik[1])));
    }
    return solveTwoBone(root, target, l1 * s1, l2 * s2, spec.pole ?? defaultPole, spec.side ?? (spec.pole ? undefined : naturalSide));
  }
  const mid = add(root, mul(dir(spec.fk[0]), l1 * s1));
  const end = add(mid, mul(dir(spec.fk[1]), l2 * s2));
  return [mid, end];
}

/** Foot geometry: ankle, foot direction angle -> heel and toe centres. */
function foot(ankle: Vec, deg: number): { heel: Vec; toe: Vec } {
  const u = dir(deg);
  const n = rot(u, 90);
  return {
    heel: add(ankle, add(mul(u, -1.5), mul(n, -3.4))),
    toe: add(ankle, add(mul(u, 15.5), mul(n, -4.2))),
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Default foot angle. A loaded foot pivots so the ball of the foot stays on the floor (flat when the ankle is low,
 * up on the toes as it rises); a foot in the air relaxes with the shin. The two blend smoothly by ankle height, so a
 * foot never snaps between poses.
 */
function defaultFoot(knee: Vec, ankle: Vec): number {
  const shin = angleOf(sub(ankle, knee));
  const relaxed = shin - 68;
  const h = ankle[1];
  const s = ((shin % 360) + 360) % 360;
  // Only a shin pointing down-ish carries weight through the foot (standing, kneeling, planks, lunges); fade in
  // and out of that range so a swinging leg never snaps its foot.
  const loaded = smooth(95, 125, s) * (1 - smooth(275, 305, s)) * (1 - smooth(17, 26, h));
  if (loaded <= 0) return relaxed;
  // Angle at which the toe pad just touches the floor: 15.5·cos θ − 4.2·sin θ = 2.8 − h.
  const R = 16.06;
  const phi = 15.16;
  const c = Math.max(-1, Math.min(1, (2.8 - h) / R));
  const contact = Math.max(90, Math.acos(c) / D2R - phi);
  const d = ((((contact - relaxed + 180) % 360) + 360) % 360) - 180;
  return relaxed + d * loaded;
}

export function solve(pose: Pose, view: "side" | "front" = "side"): Skeleton {
  const half = BODY.torso / 2;
  const lowerDir = dir(pose.torso);
  const upperDeg = pose.torso + (pose.curve ?? 0);
  const up = dir(upperDeg);
  const mid = add(pose.hip, mul(lowerDir, half));
  const neck = add(mid, mul(up, half));
  const head = add(neck, mul(dir(upperDeg + (pose.head ?? 0)), BODY.neck));

  let shoulderN: Vec;
  let shoulderF: Vec;
  let hipN: Vec;
  let hipF: Vec;
  if (view === "front") {
    const side: Vec = [up[1], -up[0]];
    const shoulderBase = add(neck, mul(up, -BODY.shoulderDrop + (pose.sh ?? 0)));
    shoulderN = add(shoulderBase, mul(side, -BODY.shoulderHalf));
    shoulderF = add(shoulderBase, mul(side, BODY.shoulderHalf));
    const hipSide: Vec = [lowerDir[1], -lowerDir[0]];
    hipN = add(pose.hip, mul(hipSide, -BODY.hipHalf));
    hipF = add(pose.hip, mul(hipSide, BODY.hipHalf));
  } else {
    shoulderN = shoulderF = add(neck, mul(up, -BODY.shoulderDrop + (pose.sh ?? 0)));
    hipN = hipF = pose.hip;
  }

  const armPoleN: Vec = view === "front" ? [-1, -0.2] : ARM_POLE;
  const armPoleF: Vec = view === "front" ? [1, -0.2] : ARM_POLE;
  const legPoleN: Vec = view === "front" ? [-0.25, 1] : LEG_POLE;
  const legPoleF: Vec = view === "front" ? [0.25, 1] : LEG_POLE;

  const [elbowN, gripN] = limb(shoulderN, pose.aN, BODY.upperArm, BODY.forearm, armPoleN, neck, up);
  const [elbowF, gripF] = limb(shoulderF, pose.aF, BODY.upperArm, BODY.forearm, armPoleF, neck, up);
  // In profile a knee only ever bends forward of the hip→ankle line (counter-clockwise for a figure facing +x).
  const knee: 1 | undefined = view === "side" ? 1 : undefined;
  const [kneeN, ankleN] = limb(hipN, pose.lN, BODY.thigh, BODY.shin, legPoleN, neck, up, knee);
  const [kneeF, ankleF] = limb(hipF, pose.lF, BODY.thigh, BODY.shin, legPoleF, neck, up, knee);

  const footN = pose.fN ?? (view === "front" ? 180 : defaultFoot(kneeN, ankleN));
  const footF = pose.fF ?? (view === "front" ? 180 : defaultFoot(kneeF, ankleF));
  const fn = foot(ankleN, footN);
  const ff = foot(ankleF, footF);

  return {
    view,
    hip: pose.hip,
    mid,
    neck,
    head,
    up,
    shoulderN,
    shoulderF,
    elbowN,
    elbowF,
    gripN,
    gripF,
    hipN,
    hipF,
    kneeN,
    kneeF,
    ankleN,
    ankleF,
    footN,
    footF,
    toeN: fn.toe,
    toeF: ff.toe,
    heelN: fn.heel,
    heelF: ff.heel,
  };
}

const SKELETON_POINTS = [
  "hip",
  "mid",
  "neck",
  "head",
  "shoulderN",
  "shoulderF",
  "elbowN",
  "elbowF",
  "gripN",
  "gripF",
  "hipN",
  "hipF",
  "kneeN",
  "kneeF",
  "ankleN",
  "ankleF",
  "toeN",
  "toeF",
  "heelN",
  "heelF",
] as const;

/** Apply a rigid transform (rotation about `at`, then translation) to a solved skeleton. */
export function transformSkeleton(sk: Skeleton, xf: { rot: number; at?: Vec; dx?: number; dy?: number }): Skeleton {
  const at = xf.at ?? [0, 0];
  const t: Vec = [xf.dx ?? 0, xf.dy ?? 0];
  const out = { ...sk } as Record<string, unknown>;
  for (const k of SKELETON_POINTS) {
    const p = sk[k] as Vec;
    out[k] = add(add(rot(sub(p, at), xf.rot), at), t);
  }
  out.up = rot(sk.up, xf.rot);
  out.footN = sk.footN - xf.rot;
  out.footF = sk.footF - xf.rot;
  return out as unknown as Skeleton;
}
