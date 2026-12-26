// Posing figures that come without clips. Pure three.js, so it can be tested without a renderer.

import { Quaternion, Vector3, type Object3D } from "three";

const DOWN = new Vector3(0, -1, 0);

/**
 * Lowers a figure's arms from the T-pose its rig rests in, most of the way to its sides, so a
 * figure without clips stands rather than spreads its arms. Works in world space, so it doesn't
 * depend on each rig's bone axes. The glTF loader drops the dot from names such as UpperArm.L.
 */
export function relaxArms(model: Object3D, amount = 0.85): void {
  model.updateMatrixWorld(true);
  for (const side of ["L", "R"]) {
    const upper = model.getObjectByName(`UpperArm${side}`) ?? model.getObjectByName(`UpperArm.${side}`);
    const lower = model.getObjectByName(`LowerArm${side}`) ?? model.getObjectByName(`LowerArm.${side}`);
    if (!upper?.parent || !lower) continue;
    const dir = lower.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(new Vector3())).normalize();
    const turn = new Quaternion().slerp(new Quaternion().setFromUnitVectors(dir, DOWN), amount);
    const parent = upper.parent.getWorldQuaternion(new Quaternion()).invert();
    const world = upper.getWorldQuaternion(new Quaternion());
    upper.quaternion.copy(parent.multiply(turn.multiply(world)));
    model.updateMatrixWorld(true);
  }
}

/** The part of a skin-weight attribute this needs: four weights per vertex. */
interface Weights {
  count: number;
  getX(i: number): number;
  getY(i: number): number;
  getZ(i: number): number;
  getW(i: number): number;
  setXYZW(i: number, x: number, y: number, z: number, w: number): unknown;
  needsUpdate: boolean;
}

/**
 * Gives each vertex that has no skin weight at all a full weight on its first joint, and returns
 * how many it fixed. Some library figures, such as human_woman_adventurer, ship leg vertices with
 * all four weights at zero: drawn, they collapse to the origin, and measured, they turn the
 * figure's bounds into NaN.
 */
export function repairSkinWeights(weights: Weights): number {
  let fixed = 0;
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    if (sum > 0) continue;
    weights.setXYZW(i, 1, 0, 0, 0);
    fixed++;
  }
  if (fixed) weights.needsUpdate = true;
  return fixed;
}

const from = new Vector3();
const there = new Vector3();
const toward = new Vector3();
const turnQ = new Quaternion();
const parentQ = new Quaternion();
const worldQ = new Quaternion();

/**
 * Turns `upper` so that the line from it to `child` points along `target`, a direction in world
 * space, `amount` of the way: a stand-in pose for a limb, laid over a clip after the mixer has run.
 */
export function aimLimb(upper: Object3D, child: Object3D, target: Vector3, amount = 1): void {
  if (!upper.parent) return;
  upper.updateWorldMatrix(true, true);
  child.getWorldPosition(there);
  upper.getWorldPosition(from);
  const dir = there.sub(from).normalize();
  toward.copy(target).normalize();
  turnQ.setFromUnitVectors(dir, toward);
  turnQ.slerpQuaternions(worldQ.identity(), turnQ.clone(), amount);
  upper.getWorldQuaternion(worldQ);
  upper.parent.getWorldQuaternion(parentQ).invert();
  upper.quaternion.copy(parentQ.multiply(turnQ.multiply(worldQ)));
  upper.updateWorldMatrix(false, true);
}

const hip = new Vector3();
const knee = new Vector3();
const along = new Vector3();
const side = new Vector3();
const leanQ = new Quaternion();

/**
 * Bends a leg, thigh then calf, so its foot stays at `ankle`, a point in world space, with the knee
 * towards `forward`: a stand-in pose for a squat, laid over a clip once the hips are lowered. Bone
 * lengths are measured from the pose as it is. If the foot can't reach, the leg points straight at it.
 */
export function bendLeg(thigh: Object3D, calf: Object3D, foot: Object3D, ankle: Vector3, forward: Vector3): void {
  thigh.updateWorldMatrix(true, true);
  thigh.getWorldPosition(hip);
  calf.getWorldPosition(knee);
  foot.getWorldPosition(there);
  const upper = hip.distanceTo(knee);
  const lower = knee.distanceTo(there);
  along.copy(ankle).sub(hip);
  const reach = Math.min(along.length(), upper + lower - 1e-4);
  along.normalize();
  // Where the knee goes: along the line to the ankle, and out from it towards `forward`.
  const a = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, upper * upper - a * a));
  side.copy(forward).addScaledVector(along, -forward.dot(along)).normalize();
  knee.copy(hip).addScaledVector(along, a).addScaledVector(side, h);
  aimLimb(thigh, calf, toward.copy(knee).sub(hip));
  calf.getWorldPosition(knee);
  aimLimb(calf, foot, toward.copy(ankle).sub(knee));
}

const wide = new Vector3();
const turned = new Vector3();

/**
 * Lays a hand flat: from its wrist to `finger`, a knuckle, along `along`, and its knuckles, from the
 * first finger's to the little one's, as near to `outward` as that lets them be. Both are directions in
 * world space. With `outward` away from her middle and `along` ahead, its palm is down.
 */
export function layHand(hand: Object3D, finger: Object3D, first: Object3D, little: Object3D, along: Vector3, outward: Vector3): void {
  aimLimb(hand, finger, along);
  const axis = turned.copy(along).normalize();
  first.getWorldPosition(from);
  little.getWorldPosition(wide).sub(from);
  wide.addScaledVector(axis, -wide.dot(axis));
  const to = toward.copy(outward).addScaledVector(axis, -outward.dot(axis));
  if (wide.lengthSq() < 1e-10 || to.lengthSq() < 1e-10) return;
  leanBone(hand, axis, Math.atan2(from.crossVectors(wide, to).dot(axis), wide.dot(to)));
}

/** Turns `bone` by `angle` radians about `axis`, a direction in world space, as a lean. */
export function leanBone(bone: Object3D, axis: Vector3, angle: number): void {
  if (!bone.parent || angle === 0) return;
  bone.updateWorldMatrix(true, false);
  leanQ.setFromAxisAngle(toward.copy(axis).normalize(), angle);
  bone.getWorldQuaternion(worldQ);
  bone.parent.getWorldQuaternion(parentQ).invert();
  bone.quaternion.copy(parentQ.multiply(leanQ.multiply(worldQ)));
  bone.updateWorldMatrix(false, true);
}
