// How somebody goes over ice: on short steps, their feet kept nearly under them, and how Elli glides, on
// both feet, one boot ahead of the other, her knees soft and her arms out for balance. Laid over a clip
// after the mixer has run, a stand-in until a clip replaces it. Pure three.js, so it can be tested on a
// body without a renderer. How she moves over it is ./traversal/ice.ts's.

import { Quaternion, Vector3, type Object3D } from "three";
import { bendLeg, leanBone } from "./pose";
import { sized } from "./traversal/body";
import type { Footing } from "./workPose";

/** The glide's pose, as trial values: lengths are the grown Elli's, `sized` where they are used, and angles are in radians. */
export const GLIDE_POSE = {
  /** How far her hips come down from where she stands. */
  sinks: 0.1,
  /** Her ankles: how far ahead of her, how high, to her left, and how far the foot is turned out. */
  feet: { l: { on: 0.27, up: 0.085, side: 0.05, out: 0.05 }, r: { on: -0.17, up: 0.09, side: -0.07, out: 0.5 } },
  /** How far her hips turn to the foot behind, and how far she leans back from the way she goes. */
  open: 0.22,
  lean: -0.07,
  /** Where her hands are from her shoulders: out to her sides, a little below them, the left one ahead and the right one behind, so that they are seen to be out in a side view too. */
  hands: { out: 0.4, up: -0.06, l: 0.3, r: -0.24 },
  /** How far she rocks from side to side to keep her balance, how far her hands go up and down with it, and how often a second. */
  rocks: { lean: 0.055, hands: 0.09, often: 1.15 },
  /** How fast she goes into it and comes out of it, each second. */
  ease: 10,
} as const;

type Bones = ReadonlyMap<string, Object3D>;

const UP = new Vector3(0, 1, 0);
const SIDES = ["l", "r"] as const;
const JOINT = /^(pelvis|spine_0\d|neck_01|thigh_[lr]|calf_[lr]|foot_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr])$/;
const hip = new Vector3();
const ankle = new Vector3();
const spot = new Vector3();
const knee = new Vector3();
const flat = new Quaternion();
const parentQ = new Quaternion();
const mostly = new Quaternion();

/** Turns `bone` to `world`, a turn in world space. */
function turnTo(bone: Object3D, world: Quaternion): void {
  if (!bone.parent) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(parentQ).invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

const legsOf = (bones: Bones) =>
  SIDES.flatMap((side) => {
    const [thigh, calf, foot] = [bones.get(`thigh_${side}`), bones.get(`calf_${side}`), bones.get(`foot_${side}`)];
    return thigh && calf && foot ? [{ side, thigh, calf, foot }] : [];
  });

/**
 * Draws the feet of whoever walks or runs in the way `ahead` in under their hips, so that each step is
 * `share` as long as the clip has it: their soles stay as high and as flat as they were, and their knees
 * bend the more.
 */
export function shortSteps(bones: Bones, ahead: Vector3, share: number): void {
  if (share >= 1) return;
  for (const { thigh, calf, foot } of legsOf(bones)) {
    thigh.getWorldPosition(hip);
    foot.getWorldPosition(ankle);
    foot.getWorldQuaternion(flat);
    const goes = spot.copy(ankle).sub(hip).dot(ahead);
    // Her knee stays on the side of her it is.
    knee.copy(ahead).addScaledVector(UP, 0.2);
    bendLeg(thigh, calf, foot, ankle.addScaledVector(ahead, goes * (share - 1)), knee);
    turnTo(foot, flat);
  }
}

/** Lays the glide on her, `weight` of the way from how she is. `time` is how long she has glided, in seconds, for how she keeps her balance. */
export function bodyGliding(model: Object3D, bones: Bones, { ahead, across, feet }: Footing, time: number, weight: number): void {
  const pelvis = bones.get("pelvis");
  if (weight <= 0 || !model.parent || !pelvis) return;
  model.updateWorldMatrix(true, true);
  const joints = [...bones].flatMap(([name, bone]) => (JOINT.test(name) ? [{ bone, was: bone.quaternion.clone() }] : []));
  const stood = model.position.clone();
  const legs = legsOf(bones).map((leg) => ({ ...leg, sole: leg.foot.getWorldQuaternion(new Quaternion()) }));
  const { rocks } = GLIDE_POSE;
  const beat = Math.sin(time * rocks.often * Math.PI * 2);
  model.getWorldPosition(spot).addScaledVector(UP, -sized(GLIDE_POSE.sinks));
  model.position.copy(model.parent.worldToLocal(spot));
  model.updateWorldMatrix(false, true);
  leanBone(pelvis, UP, -GLIDE_POSE.open);
  for (const { side, thigh, calf, foot, sole } of legs) {
    const { on, up, side: aside, out } = GLIDE_POSE.feet[side];
    const away = side === "l" ? 1 : -1;
    spot.set(feet.x, feet.y + sized(up), feet.z).addScaledVector(ahead, sized(on)).addScaledVector(across, sized(aside));
    knee.copy(ahead).addScaledVector(across, away * (0.15 + Math.tan(out) * 0.6));
    bendLeg(thigh, calf, foot, spot, knee);
    turnTo(foot, sole);
    leanBone(foot, UP, away * out);
  }
  const [low, high, neck] = [bones.get("spine_01"), bones.get("spine_03"), bones.get("neck_01")];
  if (low) leanBone(low, across, GLIDE_POSE.lean), leanBone(low, ahead, rocks.lean * beat);
  // Her chest and her face to where she goes.
  if (high) leanBone(high, UP, GLIDE_POSE.open * 0.8);
  if (neck) leanBone(neck, ahead, -rocks.lean * beat * 0.7);
  for (const side of SIDES) {
    const [upper, lower, hand] = [bones.get(`upperarm_${side}`), bones.get(`lowerarm_${side}`), bones.get(`hand_${side}`)];
    if (!upper || !lower || !hand) continue;
    const away = side === "l" ? 1 : -1;
    const { out, up } = GLIDE_POSE.hands;
    upper.getWorldPosition(hip).addScaledVector(across, away * sized(out)).addScaledVector(ahead, sized(GLIDE_POSE.hands[side])).addScaledVector(UP, sized(up + away * rocks.hands * beat));
    bendLeg(upper, lower, hand, ankle.copy(hip), knee.copy(UP).multiplyScalar(-0.7).addScaledVector(ahead, -0.5));
  }
  if (weight < 1) {
    for (const { bone, was } of joints) bone.quaternion.copy(mostly.slerpQuaternions(was, bone.quaternion, weight));
    model.position.lerpVectors(stood, model.position.clone(), weight);
  }
  model.updateWorldMatrix(false, true);
}
