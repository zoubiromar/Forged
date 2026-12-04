import { describe, expect, it } from "vitest";
import { EXERCISES } from "../data/exercises";
import { auditAnim } from "./audit";

/**
 * Every animation is sampled 480 times per loop and checked for the things that read as glitches: knees bending
 * backwards, elbows/knees popping to the other side mid-move, sudden joint jumps, feet or hands through the floor,
 * and a jump where the loop restarts.
 */
describe("animation quality", () => {
  it.each(EXERCISES.map((e) => [e.id, e] as const))("%s moves fluidly", (_, e) => {
    const r = auditAnim(e.anim);
    const profile = (e.anim.view ?? "side") === "side";
    expect(r.backwardKnee, `knee bends backwards (${r.where.floor})`).toBe(0);
    if (profile) expect(r.flips, `joint pops to the other side at ${r.where.flip}`).toBe(0);
    expect(r.spike, `sudden jump at ${r.where.spike}`).toBeLessThan(8);
    expect(r.seam, "jump where the loop restarts").toBeLessThan(0.5);
    expect(r.floor, `through the floor at ${r.where.floor}`).toBeGreaterThan(-2);
  });
});
