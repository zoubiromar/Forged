import { angleOf, len, sub } from "./body";
import { solveAnim } from "./Figure";
import { cycleLength, sample } from "./timeline";
import type { AnimSpec, Skeleton, Vec } from "./types";

/** Signed bend of a two-bone limb: + when the middle joint sits counter-clockwise of the root→end line. */
export function bendSide(root: Vec, mid: Vec, end: Vec): { side: number; bend: number } {
  const u = sub(end, root);
  const m = sub(mid, root);
  const cross = u[0] * m[1] - u[1] * m[0];
  const a1 = angleOf(m);
  const a2 = angleOf(sub(end, mid));
  const bend = Math.abs(((a2 - a1 + 540) % 360) - 180);
  return { side: Math.sign(cross), bend };
}

const TRACKED = ["head", "neck", "elbowN", "elbowF", "gripN", "gripF", "kneeN", "kneeF", "ankleN", "ankleF", "toeN", "toeF", "hip"] as const;

export interface AnimIssues {
  /** Samples where a side-view knee bends backwards (hyperextension). */
  backwardKnee: number;
  /** Mid-move flips of an elbow or knee from one side to the other while clearly bent. */
  flips: number;
  /** Largest single-step joint jump relative to that joint's typical step. */
  spike: number;
  /** Fastest joint speed in cm/s. */
  maxSpeed: number;
  /** Distance between the last and first sample of the loop (cm). */
  seam: number;
  /** Lowest point of feet / hands / head (cm, negative = through the floor). */
  floor: number;
  /** Where the worst spike / lowest point happened, for debugging. */
  where: { spike: string; floor: string; flip: string };
}

const LIMBS = [
  ["shoulderN", "elbowN", "gripN"],
  ["shoulderF", "elbowF", "gripF"],
  ["hipN", "kneeN", "ankleN"],
  ["hipF", "kneeF", "ankleF"],
] as const;

export function auditAnim(anim: AnimSpec, samples = 480): AnimIssues {
  const total = cycleLength(anim.seq) || 1;
  const dt = total / samples;
  const sks: Skeleton[] = [];
  for (let i = 0; i <= samples; i++) sks.push(solveAnim(anim, sample(anim, Math.min(i * dt, total - 1e-6)).pose));
  const side = (anim.view ?? "side") === "side";
  let backwardKnee = 0;
  let flips = 0;
  let floor = Infinity;
  let floorAt = "";
  let flipAt = "";
  const steps: Record<string, number[]> = {};
  for (let i = 0; i < sks.length; i++) {
    const sk = sks[i];
    for (const [ri, mi, ei] of LIMBS) {
      const b = bendSide(sk[ri], sk[mi], sk[ei]);
      if (side && mi.startsWith("knee") && !anim.xf && b.bend > 8 && b.side < 0) backwardKnee++;
      if (i > 0) {
        const prev = bendSide(sks[i - 1][ri], sks[i - 1][mi], sks[i - 1][ei]);
        if (prev.bend > 12 && b.bend > 12 && prev.side !== b.side) {
          flips++;
          flipAt ||= `${mi}@${(i / samples).toFixed(3)} bend ${prev.bend.toFixed(0)}→${b.bend.toFixed(0)}`;
        }
      }
    }
    // Front-view feet point at the camera, so their toe/heel points are not floor contacts.
    const contacts = side
      ? (["toeN", "toeF", "heelN", "heelF", "gripN", "gripF", "head", "kneeN", "kneeF"] as const)
      : (["ankleN", "ankleF", "gripN", "gripF", "head", "kneeN", "kneeF"] as const);
    if (!anim.floorless && !anim.xf)
      for (const j of contacts) {
        const y = sk[j][1] - (j.startsWith("ankle") ? 5 : 0);
        if (y < floor) {
          floor = y;
          floorAt = `${j}@${(i / samples).toFixed(3)}`;
        }
      }
    if (i > 0) {
      for (const j of TRACKED) {
        (steps[j] ??= []).push(len(sub(sk[j], sks[i - 1][j])));
      }
    }
  }
  let spike = 0;
  let maxSpeed = 0;
  let spikeAt = "";
  for (const j of TRACKED) {
    const s = steps[j];
    const sorted = [...s].sort((a, b) => a - b);
    const typical = Math.max(0.15, sorted[Math.floor(sorted.length * 0.9)]);
    const top = sorted[sorted.length - 1];
    if (top / typical > spike) {
      spike = top / typical;
      spikeAt = `${j}@${(s.indexOf(top) / samples).toFixed(3)}`;
    }
    maxSpeed = Math.max(maxSpeed, top / dt);
  }
  const first = sks[0];
  const last = solveAnim(anim, sample(anim, total + 1e-6).pose);
  let seam = 0;
  for (const j of TRACKED) seam = Math.max(seam, len(sub(first[j], last[j])));
  return { backwardKnee, flips, spike, maxSpeed, seam, floor: floor === Infinity ? 0 : floor, where: { spike: spikeAt, floor: floorAt, flip: flipAt } };
}
