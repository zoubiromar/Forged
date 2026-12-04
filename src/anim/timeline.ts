import { angleOf, isIK, len, lerp, lerpV, solve, sub } from "./body";
import type { AnimSpec, Ease, Limb, Pose, Skeleton, Step, Vec } from "./types";

const smoothstep = (t: number) => t * t * (3 - 2 * t);

const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  inOut: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  // Explosive but still starting from rest: most of the travel happens early.
  snap: (t) => smoothstep(1 - Math.pow(1 - t, 1.7)),
  spring: (t) => 1 - Math.cos(t * Math.PI * 1.5) * Math.exp(-4.2 * t),
  // Constant speed with soft starts and stops — slow negatives and controlled lowering.
  steady: (t) => cruise(t, 0.14),
};

type LimbKey = "aN" | "aF" | "lN" | "lF";
const LIMBS: [LimbKey, keyof Skeleton, keyof Skeleton, keyof Skeleton][] = [
  ["aN", "shoulderN", "elbowN", "gripN"],
  ["aF", "shoulderF", "elbowF", "gripF"],
  ["lN", "hipN", "kneeN", "ankleN"],
  ["lF", "hipF", "kneeF", "ankleF"],
];

/** Per-keyframe facts the blender needs: solved segment angles, bend sides, foot angles and joint positions. */
interface FrameData {
  pose: Pose;
  fk: Record<LimbKey, [number, number]>;
  side: Record<LimbKey, 0 | 1 | -1>;
  /** Solved root (shoulder/hip) and end (grip/ankle) of each limb. */
  root: Record<LimbKey, Vec>;
  end: Record<LimbKey, Vec>;
  foot: [number, number];
  points: Vec[];
}

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
/** Interpolate angles the short way round, so a limb never spins backwards through its whole range. */
const lerpAngle = (a: number, b: number, t: number) => a + wrap(b - a) * t;
/** Authored FK numbers are kept as written unless they would swing more than half a turn. */
const lerpAuthored = (a: number, b: number, t: number) => (Math.abs(b - a) <= 180 ? lerp(a, b, t) : lerpAngle(a, b, t));
const opt = (a: number | undefined, b: number | undefined, t: number): number | undefined =>
  a === undefined && b === undefined ? undefined : lerp(a ?? 0, b ?? 0, t);

function bend(root: Vec, mid: Vec, end: Vec): 0 | 1 | -1 {
  const u = sub(end, root);
  const m = sub(mid, root);
  const cross = u[0] * m[1] - u[1] * m[0];
  // Treat a nearly straight limb as having no side, so either neighbour may decide.
  return Math.abs(cross) < 0.02 * len(u) * len(m) ? 0 : cross > 0 ? 1 : -1;
}

const cache = new WeakMap<AnimSpec, { frames: FrameData[]; plan: Plan }>();

function prepare(anim: AnimSpec) {
  let hit = cache.get(anim);
  if (hit) return hit;
  const frames = anim.frames.map((pose): FrameData => {
    const sk = solve(pose, anim.view ?? "side");
    const fk = {} as FrameData["fk"];
    const side = {} as FrameData["side"];
    const roots = {} as FrameData["root"];
    const ends = {} as FrameData["end"];
    for (const [k, r, m, e] of LIMBS) {
      const root = sk[r] as Vec;
      const mid = sk[m] as Vec;
      const end = sk[e] as Vec;
      fk[k] = [angleOf(sub(mid, root)), angleOf(sub(end, mid))];
      side[k] = bend(root, mid, end);
      roots[k] = root;
      ends[k] = end;
    }
    const points = [sk.hip, sk.neck, sk.head, sk.elbowN, sk.elbowF, sk.gripN, sk.gripF, sk.kneeN, sk.kneeF, sk.ankleN, sk.ankleF];
    return { pose, fk, side, root: roots, end: ends, foot: [sk.footN, sk.footF], points };
  });
  hit = { frames, plan: planSeq(anim.seq, frames) };
  cache.set(anim, hit);
  return hit;
}

/**
 * Would sliding the hand/foot in a straight line drag it through its own shoulder/hip? Then the limb has to
 * swing (rotate at its joints) instead, the way a real arm sweeps from the floor to overhead.
 */
function sweepsThroughRoot(k: LimbKey, A: FrameData, B: FrameData): boolean {
  const reach = k[0] === "a" ? 22 : 26;
  const gap = (u: number) => len(sub(lerpV(A.end[k], B.end[k], u), lerpV(A.root[k], B.root[k], u)));
  if (gap(0) < reach || gap(1) < reach) return false;
  for (let i = 1; i < 12; i++) if (gap(i / 12) < reach) return true;
  return false;
}

function blendLimb(k: LimbKey, A: FrameData, B: FrameData, u: number, view: "side" | "front"): Limb {
  const a = A.pose[k];
  const b = B.pose[k];
  const lengths = a.len || b.len ? ([lerp(a.len?.[0] ?? 1, b.len?.[0] ?? 1, u), lerp(a.len?.[1] ?? 1, b.len?.[1] ?? 1, u)] as const) : undefined;
  if (isIK(a) && isIK(b) && a.rel === b.rel && !sweepsThroughRoot(k, A, B)) {
    const sa = A.side[k];
    const sb = B.side[k];
    // Same bend side at both ends: track the target and lock the side so the joint can't pop over mid-move.
    if (!(sa && sb && sa !== sb)) {
      const side = (sa || sb || undefined) as 1 | -1 | undefined;
      return { ik: lerpV(a.ik, b.ik, u), rel: a.rel, len: lengths, side, pole: a.pole ?? b.pole };
    }
  }
  if (!isIK(a) && !isIK(b)) return { fk: [lerpAuthored(a.fk[0], b.fk[0], u), lerpAuthored(a.fk[1], b.fk[1], u)], len: lengths };
  // Mixed targets/angles (or a deliberate change of bend): rotate the joints smoothly instead of snapping.
  return { fk: jointBlend(k, A, B, u, view), len: lengths };
}

/**
 * Joint ranges in profile, as [start of the impossible zone] for each joint. Angles are measured relative to the
 * parent segment and kept on the anatomical side of that cut, so blending can never swing a hip, knee, shoulder or
 * elbow through a range a real joint can't reach (e.g. a knee folding backwards while the legs rise).
 */
const CUT = { hip: 270, knee: -60, shoulder: 300, elbow: 60 };
const norm = (deg: number, cut: number) => cut - 360 + ((((deg - cut) % 360) + 360) % 360);

function jointBlend(k: LimbKey, A: FrameData, B: FrameData, u: number, view: "side" | "front"): [number, number] {
  if (view === "front") return [lerpAngle(A.fk[k][0], B.fk[k][0], u), lerpAngle(A.fk[k][1], B.fk[k][1], u)];
  const arm = k[0] === "a";
  const parent = (F: FrameData) => (arm ? F.pose.torso + (F.pose.curve ?? 0) : F.pose.torso);
  const rel = (F: FrameData): [number, number] => [
    norm(F.fk[k][0] - parent(F), arm ? CUT.shoulder : CUT.hip),
    norm(F.fk[k][1] - F.fk[k][0], arm ? CUT.elbow : CUT.knee),
  ];
  const [a1, a2] = rel(A);
  const [b1, b2] = rel(B);
  const p = parent(A) + (Math.abs(parent(B) - parent(A)) <= 180 ? parent(B) - parent(A) : wrap(parent(B) - parent(A))) * u;
  const j1 = lerp(a1, b1, u);
  // Knees are true hinges in profile; an elbow can look bent either way once the arm lifts out to the side,
  // so it takes the shorter path (through straight, never through a full fold).
  const j2 = arm ? lerpAngle(a2, b2, u) : lerp(a2, b2, u);
  return [p + j1, p + j1 + j2];
}

export function blendFrames(A: FrameData, B: FrameData, u: number, view: "side" | "front" = "side"): Pose {
  const a = A.pose;
  const b = B.pose;
  return {
    hip: lerpV(a.hip, b.hip, u),
    torso: lerpAuthored(a.torso, b.torso, u),
    curve: opt(a.curve, b.curve, u),
    head: opt(a.head, b.head, u),
    sh: opt(a.sh, b.sh, u),
    aN: blendLimb("aN", A, B, u, view),
    aF: blendLimb("aF", A, B, u, view),
    lN: blendLimb("lN", A, B, u, view),
    lF: blendLimb("lF", A, B, u, view),
    fN: a.fN === undefined && b.fN === undefined ? undefined : lerpAngle(A.foot[0], B.foot[0], u),
    fF: a.fF === undefined && b.fF === undefined ? undefined : lerpAngle(A.foot[1], B.foot[1], u),
  };
}

/** Blend two poses directly (no animation context): used by tests and tools. */
export function lerpPose(a: Pose, b: Pose, t: number, view: "side" | "front" = "side"): Pose {
  const anim: AnimSpec = { view, frames: [a, b], seq: [{ to: 1, dur: 1 }] };
  const { frames } = prepare(anim);
  return blendFrames(frames[0], frames[1], t, view);
}

export function cycleLength(seq: Step[]): number {
  return seq.reduce((sum, s) => sum + ("hold" in s ? s.hold : s.dur), 0);
}

interface Segment {
  start: number;
  dur: number;
  hold: boolean;
  from: number;
  to: number;
  ease: Ease;
  effort: boolean;
  /** Index of the run of moves this segment flows through without stopping (-1 = stands alone). */
  chain: number;
}

interface Plan {
  segments: Segment[];
  /** cyclic: the run is the whole loop (e.g. arm circles) and keeps its own timing with no start/stop. */
  chains: { start: number; dur: number; segs: number[]; cyclic?: boolean }[];
}

/**
 * Consecutive moves that keep heading the same general way are played as one continuous motion: the figure eases
 * out of the first pose, flows through the in-between poses at speed and eases into the last. A sharp change of
 * direction (or a hold) still comes to a natural stop.
 */
function planSeq(seq: Step[], frames: FrameData[]): Plan {
  const segments: Segment[] = [];
  let t = 0;
  let from = 0;
  for (const s of seq) {
    if ("hold" in s) {
      segments.push({ start: t, dur: s.hold, hold: true, from, to: from, ease: "linear", effort: false, chain: -1 });
      t += s.hold;
    } else {
      segments.push({ start: t, dur: s.dur, hold: false, from, to: s.to, ease: s.ease ?? "inOut", effort: !!s.effort, chain: -1 });
      t += s.dur;
      from = s.to;
    }
  }
  const delta = (a: number, b: number) => frames[b].points.flatMap((p, i) => [p[0] - frames[a].points[i][0], p[1] - frames[a].points[i][1]]);
  const flows = (x: Segment, y: Segment) => {
    const d1 = delta(x.from, x.to);
    const d2 = delta(y.from, y.to);
    let dot = 0;
    let n1 = 0;
    let n2 = 0;
    for (let i = 0; i < d1.length; i += 2) {
      const a: Vec = [d1[i], d1[i + 1]];
      const b: Vec = [d2[i], d2[i + 1]];
      dot += a[0] * b[0] + a[1] * b[1];
      n1 += a[0] * a[0] + a[1] * a[1];
      n2 += b[0] * b[0] + b[1] * b[1];
      // Any joint that travels a real distance and then turns back must stop first, even if the body flows on.
      const la = len(a);
      const lb = len(b);
      if (la > 5 && lb > 5 && (a[0] * b[0] + a[1] * b[1]) / (la * lb) < 0.1) return false;
      // A joint that travels and then stops dead (a foot landing, knees locking out) needs to slow down first.
      if (la > 8 && lb < la * 0.15) return false;
      if (lb > 8 && la < lb * 0.15) return false;
    }
    return n1 > 1 && n2 > 1 && dot / Math.sqrt(n1 * n2) > 0.35;
  };
  const chains: Plan["chains"] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.hold) continue;
    const prev = segments[i - 1];
    if (prev && !prev.hold && flows(prev, seg)) {
      if (prev.chain < 0) {
        prev.chain = chains.length;
        chains.push({ start: prev.start, dur: prev.dur, segs: [i - 1] });
      }
      seg.chain = prev.chain;
      const c = chains[seg.chain];
      c.segs.push(i);
      c.dur += seg.dur;
    }
  }
  const total = t;
  for (const c of chains) {
    const first = segments[c.segs[0]];
    const last = segments[c.segs[c.segs.length - 1]];
    c.cyclic = c.start <= 1e-9 && Math.abs(c.start + c.dur - total) < 1e-6 && last.to === first.from;
  }
  return { segments, chains };
}

/** Accelerate, cruise, decelerate: a trapezoidal speed profile over a chained run of moves. */
function cruise(t: number, r = 0.22): number {
  const v = 1 / (1 - r);
  if (t < r) return (v * t * t) / (2 * r);
  if (t > 1 - r) return 1 - (v * (1 - t) * (1 - t)) / (2 * r);
  return v * (t - r / 2);
}

export interface Sample {
  pose: Pose;
  /** 0..1 muscle effort used for the glow. */
  effort: number;
  /** Which rep of the loop we are in. */
  rep: number;
  /** Label of the current phase. */
  phase: "hold" | "effort" | "return";
  /** Progress through the whole cycle, 0..1. */
  cycle: number;
}

/**
 * A barely-there breath (chest rise and fall) so the figure never freezes dead during a pause. It completes a
 * whole number of breaths per loop, so it can't add a seam where the animation restarts.
 */
function breathe(anim: AnimSpec, pose: Pose, local: number, total: number): Pose {
  const breaths = Math.max(1, Math.round(total / 3.4));
  const w = Math.sin((2 * Math.PI * breaths * local) / total);
  const side = (anim.view ?? "side") === "side";
  return { ...pose, curve: side ? (pose.curve ?? 0) + 1.1 * w : pose.curve, sh: (pose.sh ?? 0) + 0.35 * w };
}

/** Evaluate an animation at time t (seconds). */
export function sample(anim: AnimSpec, t: number): Sample {
  const s = sampleBase(anim, t);
  const total = cycleLength(anim.seq) || 1;
  return { ...s, pose: breathe(anim, s.pose, t - Math.floor(t / total) * total, total) };
}

function sampleBase(anim: AnimSpec, t: number): Sample {
  const { frames, plan } = prepare(anim);
  const total = cycleLength(anim.seq) || 1;
  const rep = Math.floor(t / total);
  const local = t - rep * total;
  const cycle = local / total;
  let effort = 0.35;
  for (let i = 0; i < plan.segments.length; i++) {
    const seg = plan.segments[i];
    if (local >= seg.start + seg.dur && i < plan.segments.length - 1) {
      if (!seg.hold) effort = seg.effort ? 1 : 0.55;
      continue;
    }
    if (seg.hold) return { pose: frames[seg.from].pose, effort, rep, phase: "hold", cycle };
    let active = seg;
    let u: number;
    if (seg.chain >= 0 && !plan.chains[seg.chain].cyclic) {
      const chain = plan.chains[seg.chain];
      const s = cruise(Math.min(1, Math.max(0, (local - chain.start) / chain.dur))) * chain.dur + chain.start;
      active = plan.segments[chain.segs.find((k) => s < plan.segments[k].start + plan.segments[k].dur) ?? chain.segs[chain.segs.length - 1]];
      u = Math.min(1, Math.max(0, (s - active.start) / active.dur));
    } else {
      u = EASES[seg.ease](Math.min(1, Math.max(0, (local - seg.start) / seg.dur)));
    }
    const pose = blendFrames(frames[active.from], frames[active.to], u, anim.view ?? "side");
    const e = active.effort ? lerp(0.45, 1, u) : lerp(Math.max(effort, 0.45), 0.55, u);
    return { pose, effort: e, rep, phase: active.effort ? "effort" : "return", cycle };
  }
  return { pose: frames[0].pose, effort, rep, phase: "hold", cycle };
}
