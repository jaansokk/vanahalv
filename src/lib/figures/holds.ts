// A made person who has hold of something too heavy for one (../level/holding.ts), as a posture of their
// own (./posture.ts), worked out as it goes: unlike a movement, their hands stay on a thing that is moved, and
// their feet where they stand on the ground. Pure three.js, so it can be tested without a renderer.

import { Vector3 } from "three";
import type { Rig } from "../gait";
import { handOf, HOLDS, measuredIn, wristOf, type HoldNow } from "../level/holding";
import type { Vec3 } from "../traversal/body";
import type { Build, Side } from "./frame";
import { settleAt, type Hold, type Posture, type Reach, type Step } from "./posture";
import { POSE, between, pose, readPose } from "./tables";

const DEG = Math.PI / 180;
/** How much of their arms' length they use at most, how far their palm's middle is from the wrist, as a share of the hand, and how low their hips go at most, in leg's lengths. */
const [STRAIGHT, PALM, DEEP] = [0.96, 0.42, 0.5];
/** The part of a lean that is at the hips. The rest is in the back. */
const LEAN_HIPS = 0.5;

const at = new Vector3();
const held = new Float32Array(POSE);

/** The posture for `now`, their hips `low` in leg's lengths. */
function postureOf(rig: Rig, build: Build, { leg }: Reach, now: HoldNow, low: number): Posture {
  const [foot, thigh] = [rig.place.get("foot_l")!, rig.place.get("thigh_l")!];
  const hand = (s: Side, out: 1 | -1): Hold => {
    const { along, across, curl } = handOf(now, s);
    const wrist = wristOf(now, s, build.hand * PALM);
    // The palm faces to one side of the plane its way and its breadth lie in.
    const palm = { x: along.y * across.z - along.z * across.y, y: along.z * across.x - along.x * across.z, z: along.x * across.y - along.y * across.x };
    const outwards = (v: Vec3, k = 1): [number, number, number] => [out * v.x * k, v.y * k, v.z * k];
    return { at: outwards(wrist, 1 / leg), from: "place", elbow: [0.8, 0.1, -0.7], palm: outwards(palm, -out), along: outwards(along), grip: 0.25 + 0.6 * curl };
  };
  const step = (s: Side, out: 1 | -1): Step => {
    const { x, y, z, turn } = now.feet[s];
    return { at: [(out * x - foot.x) / leg, y / leg, (z - foot.z + thigh.z) / leg], down: 28 * Math.min(1, y / HOLDS.lifts), out: 8 + (out * turn) / DEG };
  };
  const [lean, aside, look] = [now.lean / DEG, now.aside / DEG, now.look / DEG];
  return {
    hips: [0, 1 - low, -now.back / leg],
    lean: [lean * LEAN_HIPS, aside * 0.4, 0],
    back: [lean * (1 - LEAN_HIPS), aside * 0.6, 0],
    head: [-lean * 0.45, 0, look],
    l: hand("l", 1),
    r: hand("r", -1),
    left: step("l", 1),
    right: step("r", -1),
  };
}

/** Lays what they `hold` on the rig, which has the pose `from` and is drawn `scale` times its size, `weight` of the way from that pose. */
export function layHeld(rig: Rig, build: Build, reach: Reach, hold: HoldNow, from: Float32Array, scale = 1): void {
  if (hold.weight <= 0) return;
  const now = scale === 1 ? hold : measuredIn(hold, scale);
  settleAt(rig, build, reach, postureOf(rig, build, reach, now, 0));
  // As low as their arms need, straight from their shoulders to what they hold.
  const long = reach.arm * STRAIGHT;
  const needs = (["l", "r"] as const).map((s) => {
    const wrist = wristOf(now, s, build.hand * PALM);
    rig.bones.get(`upperarm_${s}`)!.getWorldPosition(at);
    return at.y - wrist.y - Math.sqrt(Math.max(0, long * long - (at.x - wrist.x) ** 2 - (at.z - wrist.z) ** 2));
  });
  const low = Math.min(DEEP, Math.max(0, ...needs) / reach.leg + now.sinks / reach.leg);
  settleAt(rig, build, reach, postureOf(rig, build, reach, now, low));
  if (now.weight >= 1) return;
  readPose(rig, held);
  between(from, 0, held, 0, now.weight, held);
  pose(rig, held);
}
