// Lays the work Elli does with her whole body (./level/work.ts) on her bones: her hips lowered and
// drawn back with her feet kept where they stand, her back leant and turned, and both hands on what
// they hold. Her sitting (./level/sitting.ts) goes the same way, with her feet off the ground. Laid
// over a clip after the mixer has run, a stand-in until clips replace it. Pure three.js, so it can
// be tested on her body without a renderer.

import { Quaternion, Vector3, type Object3D } from "three";
import type { Gather } from "./drape";
import { basketHand, heldFrom, type Bearing } from "./level/onArm";
import { LEAN_HIPS, PALM, type WorkHand, type WorkPose } from "./level/work";
import { aimLimb, bendLeg, layHand, leanBone } from "./pose";
import { sized, type Vec3 } from "./traversal/body";

type Bones = ReadonlyMap<string, Object3D>;

/** Where she stands and the way she faces, a unit direction on the ground, with her left beside it. */
export interface Footing {
  feet: Vec3;
  ahead: Vector3;
  across: Vector3;
}

const SIDES = ["l", "r"] as const;
const UP = new Vector3(0, 1, 0);
const scaleNow = new Vector3();
const place = new Vector3();
const spot = new Vector3();
const rolled = new Vector3();
const turn = new Quaternion();
const parentQ = new Quaternion();

/** A direction of her own space, in the world, and a place in it. */
const inWorld = (v: Vec3, { ahead, across }: Footing, into: Vector3) => into.set(0, v.y, 0).addScaledVector(across, v.x).addScaledVector(ahead, v.z);
const standing = (v: Vec3, at: Footing, into: Vector3) => {
  inWorld(v, at, into);
  return into.set(into.x + at.feet.x, into.y + at.feet.y, into.z + at.feet.z);
};

/** Turns `bone` to `world`, a turn in world space. */
function turnTo(bone: Object3D, world: Quaternion): void {
  if (!bone.parent) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(parentQ).invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

/** How a nod is shared between her neck and her head. */
const NOD = [
  ["neck_01", 0.4],
  ["Head", 0.6],
] as const;
/** Between her lips, in her head's own space: x to her left, y up and z the way her face looks. Measured from the model. */
export const MOUTH = { x: 0, y: 0.039, z: 0.099 } as const;
/** How far ahead and up a hand keeps halfway to her mouth, so that it comes round her chin: the grown Elli's, `sized`. */
const ROUND_CHIN = { x: 0, y: 0.025, z: 0.045 } as const;

/** Her hips, legs and back as `pose` has them, `pose.weight` of the way from how they are. */
export function bodyAtWork(model: Object3D, bones: Bones, pose: WorkPose, at: Footing): void {
  const { ahead, across } = at;
  const w = pose.weight;
  if (w <= 0 || !model.parent) return;
  model.updateWorldMatrix(true, true);
  const legs = SIDES.flatMap((side) => {
    const [thigh, calf, foot, ball] = ["thigh", "calf", "foot", "ball"].map((b) => bones.get(`${b}_${side}`));
    return thigh && calf && foot && ball ? [{ side, thigh, calf, foot, ankle: foot.getWorldPosition(new Vector3()), ball: ball.getWorldPosition(new Vector3()), flat: foot.getWorldQuaternion(new Quaternion()) }] : [];
  });
  const pelvis = bones.get("pelvis");
  if (pelvis) leanBone(pelvis, across, pose.lean * LEAN_HIPS * w);
  const heels = pose.heels * w;
  model.parent.getWorldScale(scaleNow);
  model.getWorldPosition(place).addScaledVector(ahead, -pose.back * w).addScaledVector(UP, heels - pose.down * w);
  model.position.copy(model.parent.worldToLocal(place));
  model.updateWorldMatrix(false, true);
  for (const leg of legs) {
    const goes = pose.feet?.[leg.side];
    if (goes) leg.ankle.lerp(standing(goes.at, at, spot), w);
    const long = Math.hypot(leg.ball.x - leg.ankle.x, leg.ball.z - leg.ankle.z);
    const up = heels > 0 && long > 1e-4 ? Math.asin(Math.min(0.9, heels / long)) : 0;
    // Up over the ball of her foot, which stays where it is.
    if (up > 0) leg.ankle.addScaledVector(ahead, spot.copy(leg.ball).sub(leg.ankle).dot(ahead) - rolled.copy(spot).applyAxisAngle(across, up).dot(ahead));
    leg.ankle.y += heels;
    bendLeg(leg.thigh, leg.calf, leg.foot, leg.ankle, ahead);
    // Her feet stay flat, or turned down about the balls of them as her heels come up.
    turnTo(leg.foot, leg.flat);
    if (goes) leanBone(leg.foot, across, goes.toes * w);
    if (goes?.turn) leanBone(leg.foot, UP, goes.turn * w);
    if (up > 0) leanBone(leg.foot, across, up);
  }
  const [low, high] = [bones.get("spine_01"), bones.get("spine_03")];
  if (low) leanBone(low, across, pose.lean * (1 - LEAN_HIPS) * w);
  if (high) leanBone(high, ahead, pose.roll * w);
  if (pose.nod)
    for (const [name, part] of NOD) {
      const bone = bones.get(name);
      if (bone) leanBone(bone, across, pose.nod * part * w);
    }
  if (pose.shrug > 0)
    for (const side of SIDES) {
      const [collar, arm] = [bones.get(`clavicle_${side}`), bones.get(`upperarm_${side}`)];
      if (!collar || !arm) continue;
      const long = collar.getWorldPosition(place).distanceTo(arm.getWorldPosition(spot));
      leanBone(collar, ahead, (side === "l" ? 1 : -1) * Math.asin(Math.min(0.6, (pose.shrug * w) / Math.max(long, 1e-3))));
    }
  model.updateWorldMatrix(false, true);
}

/** How much higher a hand goes halfway to the basket on her other arm, to come in over its rim: the grown Elli's, `sized`. */
const OVER_RIM = 0.05;
/** Where a basket on her left arm hangs from it, as her bones have that arm now, in the world. Null where the rig lacks a joint of it. */
export function hoopHeld(bones: Bones): Vec3 | null {
  const [lower, hand] = [bones.get("lowerarm_l"), bones.get("hand_l")];
  return lower && hand ? heldFrom(lower.getWorldPosition(new Vector3()), hand.getWorldPosition(new Vector3())) : null;
}

const FINGERS = ["index", "middle", "ring", "pinky"] as const;
/** How far each joint of a finger is bent from the way her hand goes, round what she grips, in radians. */
const CURL = [0.95, 2.1, 3.0] as const;
const along = new Vector3();
const little = new Vector3();
const palm = new Vector3();
const way = new Vector3();
const elbow = new Vector3();
const shoulder = new Vector3();
const lips = new Vector3();
const face = new Quaternion();
const turned = new Vector3();

function grip(bones: Bones, side: "l" | "r", to: WorkHand, at: Footing): void {
  const bone = (name: string) => bones.get(`${name}_${side}`);
  const [upper, lower, hand] = [bone("upperarm"), bone("lowerarm"), bone("hand")];
  if (!upper || !lower || !hand) return;
  const out = side === "l" ? 1 : -1;
  standing(to.wrist, at, spot);
  // Her elbows out and back with her hands low, and out and ahead with them over her head.
  const over = Math.min(1, Math.max(0, (spot.y - upper.getWorldPosition(shoulder).y) / shoulder.distanceTo(lower.getWorldPosition(way))));
  if (to.elbow) inWorld(to.elbow, at, elbow);
  else elbow.copy(at.across).multiplyScalar(out).addScaledVector(at.ahead, -0.6 + 1.3 * over).addScaledVector(UP, -0.7 * (1 - over));
  inWorld(to.along, at, along).normalize();
  inWorld(to.across, at, little).normalize();
  // On its way to her mouth, wherever that is now, and turned with her face.
  const head = to.mouth && to.mouth.by > 0 ? bones.get("Head") : undefined;
  if (head && to.mouth) {
    const { by, ...there } = to.mouth;
    head.localToWorld(lips.copy(MOUTH));
    head.getWorldQuaternion(face);
    const faced = (v: Vec3) => turned.set(v.x, v.y, v.z).applyQuaternion(face);
    spot.lerp(faced(there.wrist).add(lips), by).addScaledVector(inWorld(ROUND_CHIN, at, turned), sized(4 * by * (1 - by)));
    elbow.normalize().lerp(faced(there.elbow).normalize(), by);
    along.lerp(faced(there.along).normalize(), by).normalize();
    little.lerp(faced(there.across).normalize(), by).normalize();
  }
  // Or to over the basket on her other arm, wherever that has it.
  const held = to.basket && to.basket.by > 0 ? hoopHeld(bones) : null;
  if (held && to.basket) {
    const { by, ...there } = to.basket;
    spot.lerp(inWorld(there.wrist, at, turned).add(place.set(held.x, held.y, held.z)), by).addScaledVector(UP, sized(OVER_RIM * 4 * by * (1 - by)));
    along.lerp(inWorld(there.along, at, turned).normalize(), by).normalize();
    little.lerp(inWorld(there.across, at, turned).normalize(), by).normalize();
  }
  bendLeg(upper, lower, hand, spot, elbow);
  const [middle, first, last] = [bone("middle_01"), bone("index_01"), bone("pinky_01")];
  if (!middle || !first || !last) return;
  layHand(hand, middle, first, last, along, little);
  // Her palm faces what she grips, and her fingers close round it.
  palm.crossVectors(along, little).multiplyScalar(-out).normalize();
  const curl = to.curl ?? 1;
  const bent = (by: number) => way.copy(along).multiplyScalar(Math.cos(by * curl)).addScaledVector(palm, Math.sin(by * curl));
  for (const finger of FINGERS)
    for (let i = 1; i <= 3; i++) {
      const [joint, next] = [bone(`${finger}_0${i}`), bone(i < 3 ? `${finger}_0${i + 1}` : `${finger}_04_leaf`)];
      if (joint && next) aimLimb(joint, next, bent(CURL[i - 1]!));
    }
  // Her thumb goes round the other way, over her fingers.
  for (let i = 1; i <= 3; i++) {
    const [joint, next] = [bone(`thumb_0${i}`), bone(i < 3 ? `thumb_0${i + 1}` : "thumb_04_leaf")];
    if (joint && next) aimLimb(joint, next, bent([0.7, 1.1, 1.5][i - 1]!).addScaledVector(little, [-0.5, -0.1, 0.3][i - 1]!));
  }
}

/** Her right hand closed round a handle, as `to` has it, she standing at `at`: a tool she carries by her side (./level/oneHand.ts). */
export function handRound(bones: Bones, to: WorkHand, at: Footing): void {
  grip(bones, "r", to, at);
}

/**
 * Her right hand as her bones have it now, in the world: a tool lies in it (./level/oneHand.ts
 * `inHand`) however her arm and her back have moved it. Null where the rig lacks a joint of it.
 */
export function handNow(bones: Bones): WorkHand | null {
  const [hand, middle, first, last] = ["hand_r", "middle_01_r", "index_01_r", "pinky_01_r"].map((b) => bones.get(b));
  if (!hand || !middle || !first || !last) return null;
  const wrist = hand.getWorldPosition(new Vector3());
  const out = middle.getWorldPosition(new Vector3()).sub(wrist).normalize();
  const knuckles = last.getWorldPosition(new Vector3()).sub(first.getWorldPosition(place));
  const across = knuckles.addScaledVector(out, -knuckles.dot(out)).normalize();
  return { wrist, along: out, across };
}

const HEM = { l: new Vector3(), r: new Vector3() };
/** The front of her gown in both her hands by its hem, as her bones have them now, `by` of the way there (./drape.ts). Null where the rig lacks a joint of them. */
export function hemInHands(bones: Bones, by: number): Gather | null {
  for (const side of SIDES) {
    const [hand, middle] = [bones.get(`hand_${side}`), bones.get(`middle_01_${side}`)];
    if (!hand || !middle) return null;
    hand.getWorldPosition(place);
    HEM[side].copy(middle.getWorldPosition(way)).sub(place).setLength(sized(PALM.out)).add(place);
  }
  return { ...HEM, by };
}

/** Her left arm with a basket on it, as she bears it, her shoulder where her bones have it now. */
function bearing(bones: Bones, how: Bearing, at: Footing, swing = 0): WorkHand | null {
  const upper = bones.get("upperarm_l");
  if (!upper) return null;
  upper.getWorldPosition(shoulder).sub(place.set(at.feet.x, at.feet.y, at.feet.z));
  return basketHand({ x: shoulder.dot(at.across), y: shoulder.y, z: shoulder.dot(at.ahead) }, how, swing);
}

/** The joints of her left arm and hand. */
export const LEFT_ARM = /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_l$/;
/**
 * Her left arm raised for the basket that hangs from it, `weight` of the way from how the clip has it, she
 * standing at `at`, and with it as much of her other arm's `swing` as she lets it (./level/onArm.ts). As she
 * hesitates over it she lifts it before her, `lift` of the way.
 */
export function armWithBasket(bones: Bones, weight: number, swing: number, at: Footing, lift = 0): void {
  const to = weight > 0 && bearing(bones, { lifts: lift }, at, swing);
  if (!to) return;
  const arm = armsNow(bones, LEFT_ARM);
  grip(bones, "l", to, at);
  if (weight < 1) for (const { bone, was } of arm) bone.quaternion.copy(turn.slerpQuaternions(was, bone.quaternion, weight));
  bones.get("upperarm_l")?.updateWorldMatrix(false, true);
}

const ARM = /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_[lr]$/;

/** Each joint of her arms and her hands, or of `those` of them, as it is turned now. */
export function armsNow(bones: Bones, those = ARM): { bone: Object3D; was: Quaternion }[] {
  return [...bones].flatMap(([name, bone]) => (those.test(name) ? [{ bone, was: bone.quaternion.clone() }] : []));
}

/** Both her hands where `pose` has them, `pose.weight` of the way from how they are, she standing at `at`. */
export function handsAtWork(bones: Bones, pose: WorkPose, at: Footing): void {
  if (pose.weight <= 0) return;
  const arms = armsNow(bones);
  // A basket on her left arm first: her other hand may be over it.
  for (const side of SIDES) grip(bones, side, (side === "l" && pose.bears && bearing(bones, pose.bears, at)) || pose.hands[side], at);
  if (pose.weight < 1) for (const { bone, was } of arms) bone.quaternion.copy(turn.slerpQuaternions(was, bone.quaternion, pose.weight));
  for (const side of SIDES) bones.get(`upperarm_${side}`)?.updateWorldMatrix(false, true);
}
