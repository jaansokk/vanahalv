// How Elli slides down a slope: on her feet, one before the other, crouched over them with her knees
// bent, one arm out ahead of her and the other hand by the ground behind. Laid over a clip after the
// mixer has run, a stand-in until a clip replaces it (../world/Elli.tsx). Pure three.js, so it can be
// tested on her body without a renderer.

import { Quaternion, Vector3, type Object3D } from "three";
import { bendLeg, layHand, leanBone } from "./pose";
import { body, sized } from "./traversal/body";
import type { Footing } from "./workPose";

/**
 * The slide's pose, as trial values: lengths are the grown Elli's, `sized` where they are used, and
 * angles are in radians. A place is `on` the slope's surface, down it from under her, `off` it, at
 * right angles, and `side`, to her left.
 */
export const SLIDE_POSE = {
  /** Her hips. */
  hips: { on: -0.15, off: 0.46 },
  /** Her ankles: her left foot goes first, and her right one, turned out, is under her. */
  feet: { l: { on: 0.44, off: 0.085, side: 0.06, out: 0.1 }, r: { on: -0.14, off: 0.085, side: -0.1, out: 0.55 } },
  /** How far her hips and her chest are opened to her right, how far her back leans down the slope from upright, and how far her right shoulder dips towards the hand by the ground. */
  open: { hips: 0.35, chest: 0.3 },
  lean: 0.12,
  dip: 0.34,
  /** Her left hand, from her shoulder, out ahead for balance, and her right wrist by the ground behind her. */
  ahead: { on: 0.42, up: 0.06, side: 0.3 },
  behind: { on: -0.5, off: 0.1, side: -0.3 },
  /** How far she rides up and down as she goes, how far her left arm does, and how often a second. */
  ride: { hips: 0.018, arm: 0.07, often: 2.3 },
  /** How fast she goes into it and comes out of it, each second. */
  ease: 11,
} as const;

type Bones = ReadonlyMap<string, Object3D>;

const UP = new Vector3(0, 1, 0);
const parentQ = new Quaternion();
const mostly = new Quaternion();
const spot = new Vector3();
const shoulder = new Vector3();
const elbow = new Vector3();
const knee = new Vector3();

/** Her joints the slide turns, for going part of the way into it. */
const JOINT = /^(pelvis|spine_0\d|neck_01|thigh_[lr]|calf_[lr]|foot_[lr]|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr])$/;

/** Turns `bone` to `world`, a turn in world space. */
function turnTo(bone: Object3D, world: Quaternion): void {
  if (!bone.parent) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(parentQ).invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

/**
 * Lays the slide on her, `weight` of the way from how she is, on a slope of `angle` radians that
 * falls the way she faces. `time` is how long she has slid, in seconds, for how she rides over it.
 */
export function bodyOnSlide(model: Object3D, bones: Bones, at: Footing, angle: number, time: number, weight: number): void {
  const { ahead, across, feet } = at;
  const pelvis = bones.get("pelvis");
  if (weight <= 0 || !model.parent || !pelvis) return;
  model.updateWorldMatrix(true, true);
  const joints = [...bones].flatMap(([name, bone]) => (JOINT.test(name) ? [{ bone, was: bone.quaternion.clone() }] : []));
  const stood = model.position.clone();
  // Down the slope, and out of it.
  const down = ahead.clone().multiplyScalar(Math.cos(angle)).addScaledVector(UP, -Math.sin(angle));
  const out = ahead.clone().multiplyScalar(Math.sin(angle)).addScaledVector(UP, Math.cos(angle));
  // Her body is round at the bottom in the rules, so on a slope they have her feet a little above it.
  const ground = feet.y - body.radius * (1 / Math.cos(angle) - 1);
  const place = (p: { on: number; off: number; side?: number }) =>
    new Vector3(feet.x, ground, feet.z).addScaledVector(down, sized(p.on)).addScaledVector(out, sized(p.off)).addScaledVector(across, sized(p.side ?? 0));
  const legs = (["l", "r"] as const).flatMap((side) => {
    const [thigh, calf, foot] = ["thigh", "calf", "foot"].map((b) => bones.get(`${b}_${side}`));
    return thigh && calf && foot ? [{ side, thigh, calf, foot, flat: foot.getWorldQuaternion(new Quaternion()) }] : [];
  });

  const beat = Math.sin(time * SLIDE_POSE.ride.often * Math.PI * 2);
  // Her hips: where they go, turned to her right.
  const hips = place(SLIDE_POSE.hips).addScaledVector(UP, sized(SLIDE_POSE.ride.hips) * beat);
  model.getWorldPosition(spot).add(hips).sub(pelvis.getWorldPosition(shoulder));
  model.position.copy(model.parent.worldToLocal(spot));
  model.updateWorldMatrix(false, true);
  leanBone(pelvis, UP, -SLIDE_POSE.open.hips);
  leanBone(pelvis, across, SLIDE_POSE.lean * 0.4);

  for (const leg of legs) {
    const to = SLIDE_POSE.feet[leg.side];
    // Her knees out over her toes.
    knee.copy(ahead).addScaledVector(across, (leg.side === "l" ? 1 : -1) * Math.tan(to.out)).addScaledVector(UP, 0.35);
    bendLeg(leg.thigh, leg.calf, leg.foot, place(to), knee);
    // Her soles on the slope.
    turnTo(leg.foot, leg.flat);
    leanBone(leg.foot, UP, (leg.side === "l" ? 1 : -1) * to.out);
    leanBone(leg.foot, across, angle);
  }

  const [low, high, neck] = [bones.get("spine_01"), bones.get("spine_03"), bones.get("neck_01")];
  if (low) leanBone(low, across, SLIDE_POSE.lean * 0.6);
  if (low) leanBone(low, ahead, SLIDE_POSE.dip * 0.5);
  if (high) {
    leanBone(high, UP, -SLIDE_POSE.open.chest);
    leanBone(high, ahead, SLIDE_POSE.dip * 0.5);
  }
  // Her face to where she goes, and her head level.
  if (neck) {
    leanBone(neck, UP, (SLIDE_POSE.open.hips + SLIDE_POSE.open.chest) * 0.8);
    leanBone(neck, ahead, -SLIDE_POSE.dip * 0.8);
  }

  const arm = (side: "l" | "r", to: Vector3, bend: Vector3) => {
    const [upper, lower, hand, middle, first, little] = ["upperarm", "lowerarm", "hand", "middle_01", "index_01", "pinky_01"].map((b) => bones.get(`${b}_${side}`));
    if (!upper || !lower || !hand) return;
    bendLeg(upper, lower, hand, to, bend);
    if (!middle || !first || !little) return;
    // Palms down: her left hand flat on the air, her right one by the ground, its fingers up the slope.
    if (side === "l") layHand(hand, middle, first, little, spot.copy(ahead).addScaledVector(across, 0.7).addScaledVector(UP, 0.15), across);
    else layHand(hand, middle, first, little, spot.copy(down).negate().addScaledVector(across, -0.5), across);
  };
  const upper = bones.get("upperarm_l");
  if (upper) {
    const { on, up, side } = SLIDE_POSE.ahead;
    upper.getWorldPosition(shoulder).addScaledVector(ahead, sized(on)).addScaledVector(UP, sized(up + SLIDE_POSE.ride.arm * beat)).addScaledVector(across, sized(side));
    arm("l", shoulder.clone(), elbow.copy(across).addScaledVector(UP, -0.5).addScaledVector(ahead, -0.3));
  }
  arm("r", place(SLIDE_POSE.behind), elbow.copy(across).multiplyScalar(-1).addScaledVector(UP, 0.6).addScaledVector(ahead, -0.4));

  if (weight < 1) {
    for (const { bone, was } of joints) bone.quaternion.copy(mostly.slerpQuaternions(was, bone.quaternion, weight));
    model.position.lerpVectors(stood, model.position.clone(), weight);
  }
  model.updateWorldMatrix(false, true);
}
