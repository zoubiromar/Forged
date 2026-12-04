import { BODY, RADII, add, angleOf, dir, len, lerpV, mul, norm, rot, sub } from "./body";
import type { Anchor, JointName, Skeleton, Vec } from "./types";
import type { MuscleId } from "../data/muscles";

/** World (y-up) to SVG (y-down) string. */
export const S = (v: Vec): string => `${v[0].toFixed(2)},${(-v[1]).toFixed(2)}`;

/** Tapered capsule between a and b with radii r1 (at a) and r2 (at b). */
export function capsule(a: Vec, b: Vec, r1: number, r2: number): string {
  const d = sub(b, a);
  const l = len(d);
  if (l < 0.01) {
    const r = Math.max(r1, r2);
    return `M${S([a[0] - r, a[1]])}A${r},${r} 0 1 0 ${S([a[0] + r, a[1]])}A${r},${r} 0 1 0 ${S([a[0] - r, a[1]])}Z`;
  }
  const u: Vec = [d[0] / l, d[1] / l];
  // Tangent correction so caps meet the sides smoothly when radii differ.
  const s = Math.max(-0.95, Math.min(0.95, (r1 - r2) / l));
  const c = Math.sqrt(1 - s * s);
  const n: Vec = [-u[1], u[0]];
  const side = (sign: number): Vec => [u[0] * s + n[0] * c * sign, u[1] * s + n[1] * c * sign];
  const pa = side(1);
  const pb = side(-1);
  const a1 = add(a, mul(pa, r1));
  const b1 = add(b, mul(pa, r2));
  const b2 = add(b, mul(pb, r2));
  const a2 = add(a, mul(pb, r1));
  return `M${S(a1)}L${S(b1)}A${r2.toFixed(2)},${r2.toFixed(2)} 0 0 1 ${S(b2)}L${S(a2)}A${r1.toFixed(2)},${r1.toFixed(2)} 0 0 1 ${S(a1)}Z`;
}

export function footPath(sk: Skeleton, side: "N" | "F"): string {
  const ankle = side === "N" ? sk.ankleN : sk.ankleF;
  if (sk.view === "front") {
    const out = side === "N" ? -1 : 1;
    const knee = side === "N" ? sk.kneeN : sk.kneeF;
    const shin = norm(sub(ankle, knee));
    const across: Vec = [shin[1], -shin[0]];
    return capsule(ankle, add(ankle, add(mul(shin, 5.2), mul(across, -out * 2.5))), 4.6, 4.2);
  }
  const heel = side === "N" ? sk.heelN : sk.heelF;
  const toe = side === "N" ? sk.toeN : sk.toeF;
  return capsule(heel, toe, 4.3, 3.2) + capsule(ankle, heel, 4.6, 4.3);
}

/** Torso drawn as a tapered shape. In the front view it is a broad V. */
export function torsoPaths(sk: Skeleton): { lower: string; upper: string } {
  if (sk.view === "front") {
    const up = sk.up;
    const side: Vec = [up[1], -up[0]];
    const top = add(sk.neck, mul(up, -BODY.shoulderDrop + 1));
    const sl = add(top, mul(side, -BODY.shoulderHalf + 1));
    const sr = add(top, mul(side, BODY.shoulderHalf - 1));
    const wl = add(sk.mid, mul(side, -12.5));
    const wr = add(sk.mid, mul(side, 12.5));
    const hl = add(sk.hip, mul(side, -14));
    const hr = add(sk.hip, mul(side, 14));
    const hb = add(sk.hip, mul(up, -6));
    const upper = `M${S(sl)}Q${S(add(top, mul(up, 6)))} ${S(sr)}L${S(add(sr, mul(up, -6)))}Q${S(add(wr, [side[0] * 3, side[1] * 3]))} ${S(wr)}L${S(wl)}Q${S(add(wl, [-side[0] * 3, -side[1] * 3]))} ${S(add(sl, mul(up, -6)))}Z`;
    const lower = `M${S(wl)}L${S(wr)}L${S(hr)}Q${S(add(hb, mul(side, 8)))} ${S(hb)}Q${S(add(hb, mul(side, -8)))} ${S(hl)}Z`;
    return { lower, upper };
  }
  return {
    lower: capsule(sk.hip, sk.mid, RADII.torsoLower[1] + 1.4, RADII.torsoLower[1]),
    upper: capsule(sk.mid, add(sk.neck, mul(sk.up, -2.5)), RADII.torsoUpper[0], RADII.torsoUpper[1]),
  };
}

export function neckPath(sk: Skeleton): string {
  return capsule(add(sk.neck, mul(sk.up, -3)), sk.head, RADII.neck, RADII.neck - 0.6);
}

/** Accent head band with two tails trailing behind the head. */
export function headbandPath(sk: Skeleton): string {
  const axis = norm(sub(sk.head, sk.neck));
  const fwd: Vec = [axis[1], -axis[0]];
  const c = add(sk.head, mul(axis, 3.2));
  const r = BODY.headR + 0.2;
  const back = add(c, mul(fwd, -r * 0.96));
  const front = add(c, mul(fwd, r * 0.96));
  if (sk.view === "front") return `M${S(back)}L${S(front)}`;
  const t1 = add(back, add(mul(fwd, -6.5), mul(axis, -3.5)));
  const t2 = add(back, add(mul(fwd, -5.2), mul(axis, -7.5)));
  return `M${S(front)}L${S(back)}M${S(back)}L${S(t1)}M${S(back)}L${S(t2)}`;
}

export function joint(sk: Skeleton, name: JointName): Vec {
  return sk[name] as Vec;
}

const isVec = (a: Anchor): a is Vec => Array.isArray(a);

/** Axis of the limb a band anchor wraps around. */
function anchorAxis(sk: Skeleton, a: Anchor): Vec {
  if (isVec(a)) return [0, 1];
  const name: JointName = typeof a === "string" ? a : a.j;
  const pair: Partial<Record<JointName, [JointName, JointName]>> = {
    kneeN: ["hipN", "kneeN"],
    kneeF: ["hipF", "kneeF"],
    ankleN: ["kneeN", "ankleN"],
    ankleF: ["kneeF", "ankleF"],
    gripN: ["elbowN", "gripN"],
    gripF: ["elbowF", "gripF"],
    elbowN: ["shoulderN", "elbowN"],
    elbowF: ["shoulderF", "elbowF"],
    hipN: ["hipN", "kneeN"],
    hipF: ["hipF", "kneeF"],
    toeN: ["ankleN", "toeN"],
    toeF: ["ankleF", "toeF"],
  };
  if (typeof a !== "string") {
    return norm(sub(joint(sk, a.to), joint(sk, a.j)));
  }
  const p = pair[name];
  if (!p) return [0, 1];
  return norm(sub(joint(sk, p[1]), joint(sk, p[0])));
}

export function anchorPos(sk: Skeleton, a: Anchor): Vec {
  if (isVec(a)) return a;
  if (typeof a === "string") return joint(sk, a);
  return lerpV(joint(sk, a.j), joint(sk, a.to), a.t);
}

function anchorRadius(a: Anchor): number {
  if (isVec(a)) return 2;
  const name = typeof a === "string" ? a : a.j;
  if (name.startsWith("knee") || name.startsWith("hip")) return 8.2;
  if (name.startsWith("ankle")) return 5.4;
  if (name.startsWith("grip")) return 4.8;
  if (name.startsWith("elbow")) return 5.6;
  return 4.6;
}

/** Band: wraps at both anchors plus the stretched strand between them. */
export function bandPaths(sk: Skeleton, a: Anchor, b: Anchor): { wraps: string; strand: string; stretch: number } {
  const pa = anchorPos(sk, a);
  const pb = anchorPos(sk, b);
  const wrap = (p: Vec, anchor: Anchor) => {
    const ax = anchorAxis(sk, anchor);
    const n: Vec = [-ax[1], ax[0]];
    const r = anchorRadius(anchor) + 1.2;
    return `M${S(add(p, mul(n, -r)))}L${S(add(p, mul(n, r)))}`;
  };
  const dist = len(sub(pb, pa));
  return {
    wraps: wrap(pa, a) + wrap(pb, b),
    strand: dist > 1 ? `M${S(pa)}L${S(pb)}` : "",
    stretch: dist,
  };
}

export type SegKey = "armN" | "armF" | "foreN" | "foreF" | "thighN" | "thighF" | "shinN" | "shinF" | "torsoU" | "torsoL";

export function segEnds(sk: Skeleton, seg: SegKey): [Vec, Vec, number, number] {
  switch (seg) {
    case "armN":
      return [sk.shoulderN, sk.elbowN, RADII.upperArm[0], RADII.upperArm[1]];
    case "armF":
      return [sk.shoulderF, sk.elbowF, RADII.upperArm[0], RADII.upperArm[1]];
    case "foreN":
      return [sk.elbowN, sk.gripN, RADII.forearm[0], RADII.forearm[1]];
    case "foreF":
      return [sk.elbowF, sk.gripF, RADII.forearm[0], RADII.forearm[1]];
    case "thighN":
      return [sk.hipN, sk.kneeN, RADII.thigh[0], RADII.thigh[1]];
    case "thighF":
      return [sk.hipF, sk.kneeF, RADII.thigh[0], RADII.thigh[1]];
    case "shinN":
      return [sk.kneeN, sk.ankleN, RADII.shin[0], RADII.shin[1]];
    case "shinF":
      return [sk.kneeF, sk.ankleF, RADII.shin[0], RADII.shin[1]];
    case "torsoU":
      return [add(sk.neck, mul(sk.up, -2.5)), sk.mid, RADII.torsoUpper[1], RADII.torsoUpper[0]];
    case "torsoL":
      return [sk.mid, sk.hip, RADII.torsoLower[1], RADII.torsoLower[1] + 1.4];
  }
}

export interface Highlight {
  seg: SegKey;
  /** +1 front of the segment, -1 back, 0 centred. */
  side: number;
  from: number;
  to: number;
  w: number;
}

type HL = [base: "arm" | "fore" | "thigh" | "shin" | "torsoU" | "torsoL", side: number, from: number, to: number, w: number];

const HL_SIDE: Record<MuscleId, HL[]> = {
  chest: [["torsoU", 1, 0.1, 0.72, 0.62]],
  frontDelts: [["arm", 1, -0.05, 0.36, 0.78]],
  sideDelts: [["arm", 0, -0.08, 0.34, 0.95]],
  rearDelts: [["arm", -1, -0.05, 0.36, 0.78]],
  traps: [["torsoU", -1, -0.05, 0.36, 0.6]],
  lats: [
    ["torsoU", -1, 0.3, 1.0, 0.62],
    ["torsoL", -1, 0.0, 0.35, 0.55],
  ],
  upperBack: [["torsoU", -1, 0.1, 0.68, 0.64]],
  lowerBack: [["torsoL", -1, 0.05, 0.95, 0.55]],
  biceps: [["arm", 1, 0.3, 0.92, 0.64]],
  triceps: [["arm", -1, 0.22, 0.92, 0.64]],
  forearms: [["fore", 0, 0.06, 0.62, 0.82]],
  abs: [
    ["torsoL", 1, 0.0, 0.88, 0.6],
    ["torsoU", 1, 0.72, 1.0, 0.55],
  ],
  obliques: [["torsoL", 0, 0.05, 0.8, 0.5]],
  glutes: [
    ["thigh", -1, -0.08, 0.3, 0.95],
    ["torsoL", -1, 0.8, 1.06, 0.7],
  ],
  quads: [["thigh", 1, 0.14, 0.95, 0.66]],
  hamstrings: [["thigh", -1, 0.24, 0.95, 0.6]],
  adductors: [["thigh", 0, 0.08, 0.62, 0.46]],
  abductors: [["thigh", 0, -0.1, 0.3, 0.75]],
  calves: [["shin", -1, 0.06, 0.55, 0.72]],
};

export function highlightsFor(muscle: MuscleId, view: "side" | "front"): Highlight[] {
  const out: Highlight[] = [];
  for (const [base, side, from, to, w] of HL_SIDE[muscle]) {
    const s = view === "front" ? 0 : side;
    if (base === "torsoU" || base === "torsoL") {
      if (view === "front" && side < 0 && muscle !== "lats" && muscle !== "traps") continue;
      out.push({ seg: base, side: s, from, to, w: view === "front" ? w * 1.4 : w });
    } else {
      out.push({ seg: `${base}N` as SegKey, side: s, from, to, w });
      out.push({ seg: `${base}F` as SegKey, side: s, from, to, w });
    }
  }
  return out;
}

/** Ellipse placement for a highlight: centre, radii and rotation (SVG degrees). */
export function highlightGeom(sk: Skeleton, h: Highlight): { cx: number; cy: number; rx: number; ry: number; rot: number } {
  const [a, b, r1, r2] = segEnds(sk, h.seg);
  const d = sub(b, a);
  const l = len(d) || 0.01;
  const u: Vec = [d[0] / l, d[1] / l];
  const front: Vec = [-u[1], u[0]];
  const tm = (h.from + h.to) / 2;
  const r = r1 + (r2 - r1) * Math.min(1, Math.max(0, tm));
  const c = add(add(a, mul(u, l * tm)), mul(front, h.side * r * 0.36));
  const rx = Math.max(1.5, ((h.to - h.from) * l) / 2);
  const ry = Math.max(1.2, r * h.w * 0.72);
  // SVG rotation is clockwise with y down; world angle of u measured from +x CCW.
  const ang = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
  return { cx: c[0], cy: -c[1], rx, ry, rot: -ang };
}

export { angleOf, dir, rot };
