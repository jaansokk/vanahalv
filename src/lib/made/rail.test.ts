// The rail across a lane (./things/fences.ts): it lies in its forks, goes over their tips and not
// through them, and stops a man only while it is low.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { bodyIn, findThing, layersOf, poseOf, shownState, statesOf } from "./catalogue";
import type { PartPose } from "./contract";
import { placing } from "./moving";
import { FORKS } from "./railWay";

const rail = findThing("lane-rail")!;
const points = (surface: string, part: string) => layersOf(rail).filter((l) => l.surface === surface && l.part === part).flatMap((l) => {
  const p = l.geometry.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
});
/** The rail near the post with the forks, and those forks: what stands out from that post. */
const end = points("wood", "rail").filter((p) => p.x < -0.6);
const forks = points("woodGrey", "body").filter((p) => p.x < -0.9 && p.z > 0.1);
const moved = (pose: PartPose | null) => {
  const { at, turn } = placing(pose);
  return end.map((p) => p.clone().applyQuaternion(turn).add(at));
};
/** Its lowest and highest points right at the post, and how far out from it they are. */
const atPost = (pose: PartPose | null) => {
  const near = moved(pose).filter((p) => p.x < -0.95);
  return { low: Math.min(...near.map((p) => p.y)), high: Math.max(...near.map((p) => p.y)), z: near.reduce((n, p) => n + p.z, 0) / near.length };
};
const CHANGES = [["low", "out"], ["low-marked", "out"], ["out", "tried"], ["out", "high"], ["tried", "high"], ["high", "out"], ["high", "low-marked"], ["tried", "low-marked"], ["out", "low-marked"], ["low", "raised"], ["slipped", "raised"], ["high", "lowered"], ["raised", "lowered"], ["high", "slipped"], ["lowered", "out"]] as const;

describe("the rail across a lane", () => {
  it("lies in each fork, the high one far over the low one", () => {
    expect(atPost(poseOf(rail, "low", "rail")).low).toBeCloseTo(FORKS.low, 1);
    expect(atPost(poseOf(rail, "high", "rail")).low).toBeCloseTo(FORKS.high, 1);
    // As high as a child stretches from the ground, it is far short of it.
    expect(FORKS.high - atPost(poseOf(rail, "tried", "rail")).high).toBeGreaterThan(0.35);
  });

  it.each(CHANGES)("goes from %s to %s without a jump", (was, state) => {
    const goes = statesOf(rail)[state]!.goes?.rail;
    if (!goes || !goes(0, was)) return expect([was, state]).toEqual(["out", "tried"]);
    for (const [u, pose] of [[0, poseOf(rail, was, "rail")], [1, poseOf(rail, state, "rail")]] as const) {
      const [a, b] = [moved(goes(u, was)), moved(pose)];
      expect(Math.max(...a.map((p, i) => p.distanceTo(b[i]!)))).toBeLessThan(0.002);
    }
    let last = goes(0, was);
    for (let u = 0.01; u <= 1; u += 0.01) {
      const next = goes(u, was);
      expect(Math.max(...moved(next).map((p, i) => p.distanceTo(moved(last)[i]!)))).toBeLessThan(0.15);
      last = next;
    }
  });

  it.each(CHANGES)("goes past the forks' tips, not through them, from %s to %s", (was, state) => {
    const goes = statesOf(rail)[state]!.goes?.rail;
    for (let u = 0; goes && u <= 1; u += 0.02) {
      const pose = goes(u, was);
      if (!pose) return;
      const { low, high, z } = atPost(pose);
      // What of a fork is as high as the rail then is beside it, on one side or the other.
      for (const f of forks.filter((p) => p.y > low + 0.07 && p.y < high - 0.05)) expect(Math.abs(f.z - z), `${was} to ${state} at ${u.toFixed(2)}, ${f.y.toFixed(2)} up`).toBeGreaterThan(0.045);
    }
  });

  it("bars a man's way while it is low or tried, and in the high fork only by its pin, where he would hit his head", () => {
    const over = (state: string) => bodyIn(rail, shownState(rail, state)).filter((b) => Math.abs(b.at[0]) < 1);
    for (const state of ["low", "low-marked", "lowered", "slipped", "out", "tried"]) {
      for (const b of over(state)) expect(b.at[1] - b.size[1] / 2, state).toBeLessThan(1.6);
      expect(over(state).length, state).toBeGreaterThan(0);
    }
    for (const state of ["high", "raised"]) for (const b of over(state)) {
      // A child goes under it anywhere.
      expect(b.at[1] - b.size[1] / 2, state).toBeGreaterThan(1.3);
      expect(b.at[0] - b.size[0] / 2, state).toBeGreaterThan(0.4);
    }
    // He goes through upright within a step of the post.
    const wood = placing(poseOf(rail, "high", "rail"));
    const above = points("wood", "rail").map((p) => p.applyQuaternion(wood.turn).add(wood.at)).filter((p) => p.x < -0.45 && p.x > -0.95);
    expect(Math.min(...above.map((p) => p.y))).toBeGreaterThan(1.75);
  });
});
