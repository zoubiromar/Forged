import { BODY, add, dir, mul } from "./body";
import type { Limb, LimbIK, Pose, Vec } from "./types";

export const FK = (a: number, b: number, len?: readonly [number, number]): Limb => (len ? { fk: [a, b], len } : { fk: [a, b] });

export const IK = (x: number, y: number, pole?: Vec, len?: readonly [number, number]): LimbIK => {
  const l: LimbIK = { ik: [x, y] };
  if (pole) l.pole = pole;
  if (len) l.len = len;
  return l;
};

/** Hand target in the chest frame: forward / up from the base of the neck. */
export const CH = (fwd: number, up: number, pole?: Vec, len?: readonly [number, number]): LimbIK => {
  const l: LimbIK = { ik: [fwd, up], rel: "torso" };
  if (pole) l.pole = pole;
  if (len) l.len = len;
  return l;
};

export const HANG = FK(180, 180);

export const P = {
  up: [0, 1] as Vec,
  down: [0, -1] as Vec,
  fwd: [1, 0] as Vec,
  back: [-1, 0] as Vec,
  upFwd: [0.7, 0.7] as Vec,
  upBack: [-0.7, 0.7] as Vec,
  downFwd: [0.7, -0.7] as Vec,
  downBack: [-0.7, -0.7] as Vec,
};

export function pose(p: Partial<Pose> & { hip: Vec }): Pose {
  return {
    torso: 0,
    aN: HANG,
    aF: HANG,
    lN: IK(p.hip[0], 7),
    lF: IK(p.hip[0], 7),
    ...p,
  };
}

/** Upright standing pose. Feet default to directly under the hip. */
export function stand(over: Partial<Pose> = {}): Pose {
  return pose({ hip: [0, BODY.standHip], lN: IK(0, 7), lF: IK(0, 7), ...over });
}

/** Neck position for a hip/torso combo (handy for placing hands relative to the chest). */
export function neckOf(hip: Vec, torso: number, curve = 0): Vec {
  const mid = add(hip, mul(dir(torso), BODY.torso / 2));
  return add(mid, mul(dir(torso + curve), BODY.torso / 2));
}

export function shoulderOf(hip: Vec, torso: number, curve = 0): Vec {
  const n = neckOf(hip, torso, curve);
  return add(n, mul(dir(torso + curve), -BODY.shoulderDrop));
}

/**
 * Straight body line from the ankle (plank, push-up, inverted row).
 * `elev` is the line's elevation in degrees above horizontal, heading toward +x.
 */
export function bodyLine(ankle: Vec, elev: number, pike = 0): { hip: Vec; torso: number } {
  const legDir: Vec = [Math.cos((elev * Math.PI) / 180), Math.sin((elev * Math.PI) / 180)];
  const hip = add(ankle, mul(legDir, BODY.thigh + BODY.shin - 0.6));
  return { hip, torso: 90 - elev - pike };
}

/** Supine line pointing toward -x (head left), used for bench and floor work. */
export function supineLine(hip: Vec, tilt = 0): { hip: Vec; torso: number } {
  return { hip, torso: -90 + tilt };
}
