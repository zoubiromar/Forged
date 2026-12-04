import { isIK, lerp, lerpV } from "./body";
import type { AnimSpec, Ease, Limb, Pose, Step } from "./types";

const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  inOut: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  snap: (t) => 1 - Math.pow(1 - t, 3),
  spring: (t) => 1 - Math.cos(t * Math.PI * 1.5) * Math.exp(-4.2 * t),
};

function lerpLimb(a: Limb, b: Limb, t: number): Limb {
  if (isIK(a) && isIK(b)) {
    return {
      ik: lerpV(a.ik, b.ik, t),
      pole: a.pole && b.pole ? lerpV(a.pole, b.pole, t) : (a.pole ?? b.pole),
      rel: a.rel,
      len: a.len || b.len ? [lerp(a.len?.[0] ?? 1, b.len?.[0] ?? 1, t), lerp(a.len?.[1] ?? 1, b.len?.[1] ?? 1, t)] : undefined,
    };
  }
  if (!isIK(a) && !isIK(b)) {
    return {
      fk: [lerp(a.fk[0], b.fk[0], t), lerp(a.fk[1], b.fk[1], t)],
      len: a.len || b.len ? [lerp(a.len?.[0] ?? 1, b.len?.[0] ?? 1, t), lerp(a.len?.[1] ?? 1, b.len?.[1] ?? 1, t)] : undefined,
    };
  }
  return t < 0.5 ? a : b;
}

const opt = (a: number | undefined, b: number | undefined, t: number): number | undefined =>
  a === undefined && b === undefined ? undefined : lerp(a ?? 0, b ?? 0, t);

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpV(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    curve: opt(a.curve, b.curve, t),
    head: opt(a.head, b.head, t),
    aN: lerpLimb(a.aN, b.aN, t),
    aF: lerpLimb(a.aF, b.aF, t),
    lN: lerpLimb(a.lN, b.lN, t),
    lF: lerpLimb(a.lF, b.lF, t),
    fN: a.fN === undefined || b.fN === undefined ? (t < 0.5 ? a.fN : b.fN) : lerp(a.fN, b.fN, t),
    fF: a.fF === undefined || b.fF === undefined ? (t < 0.5 ? a.fF : b.fF) : lerp(a.fF, b.fF, t),
  };
}

export function cycleLength(seq: Step[]): number {
  return seq.reduce((sum, s) => sum + ("hold" in s ? s.hold : s.dur), 0);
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

/** Evaluate an animation at time t (seconds). */
export function sample(anim: AnimSpec, t: number): Sample {
  const total = cycleLength(anim.seq) || 1;
  const rep = Math.floor(t / total);
  let local = t - rep * total;
  let from = 0;
  let effort = 0.35;
  for (const step of anim.seq) {
    if ("hold" in step) {
      if (local < step.hold) {
        return { pose: anim.frames[from], effort, rep, phase: "hold", cycle: (t - rep * total) / total };
      }
      local -= step.hold;
      continue;
    }
    if (local < step.dur) {
      const u = EASES[step.ease ?? "inOut"](local / step.dur);
      const pose = lerpPose(anim.frames[from], anim.frames[step.to], u);
      const e = step.effort ? lerp(0.45, 1, u) : lerp(Math.max(effort, 0.45), 0.55, u);
      return { pose, effort: e, rep, phase: step.effort ? "effort" : "return", cycle: (t - rep * total) / total };
    }
    local -= step.dur;
    effort = step.effort ? 1 : 0.55;
    from = step.to;
  }
  return { pose: anim.frames[from], effort, rep, phase: "hold", cycle: 1 };
}
