// Draws the basket on Elli's arm where it hangs (../lib/level/onArm.ts): from the crook of her elbow as
// she is posed in the same frame, clear of the gown as that is hung, and of the ground.

import { Matrix4, Quaternion, Vector3, type BufferAttribute, type Group, type Mesh, type Object3D } from "three";
import { heldFrom, heldOff, hungAt, intoGown, stepHanging, type Hanging, type Hoop } from "../lib/level/onArm";
import { sized, type Vec3 } from "../lib/traversal/body";
import { PALM } from "../lib/level/work";
import type { Footing } from "../lib/workPose";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** The basket: what it is, what draws it, how high the ground is under her, and how far she lifts it as she hesitates over it, from 0 to 1. */
export interface Basket {
  hoop: Hoop;
  drawn: Group;
  floor: number;
  lift?: number;
  /** While she sets it down or takes it up (../lib/level/setDown.ts): how far its hoop has slid from her elbow to her hand, how far it rests where it stands, and where that is and how it is turned, in radians. */
  handed?: { slid: number; rests: number; at: Vec3; yaw: number } | null;
}

const ONE = new Vector3(1, 1, 1);
const elbow = new Vector3();
const wrist = new Vector3();
const place = new Vector3();
const point = new Vector3();
const world = new Matrix4();
const knuckle = new Vector3();
const stood = new Quaternion();
const UP = new Vector3(0, 1, 0);
let points = new Float32Array(0);

/** The gown's points in the world. */
function clothOf(gown: Mesh): Float32Array {
  const at = gown.geometry.getAttribute("position") as BufferAttribute;
  if (points.length !== at.count * 3) points = new Float32Array(at.count * 3);
  gown.updateWorldMatrix(true, false);
  for (let i = 0; i < at.count; i++) point.fromBufferAttribute(at, i).applyMatrix4(gown.matrixWorld).toArray(points, i * 3);
  return points;
}

/** Lays it there `dt` seconds after it hung as in `was`, null as it is first drawn, and gives how it hangs now. */
export function hangOnArm(was: Hanging | null, { hoop, drawn, floor, handed }: Basket, bones: ReadonlyMap<string, Object3D>, gown: Mesh | null, { feet, ahead, across }: Footing, dt: number): Hanging | null {
  const [lower, hand, middle] = [bones.get("lowerarm_l"), bones.get("hand_l"), bones.get("middle_01_l")];
  if (!lower || !hand || !drawn.parent) return null;
  lower.getWorldPosition(elbow);
  hand.getWorldPosition(wrist);
  let from = heldFrom(elbow, wrist);
  if (handed && middle) {
    const palm = middle.getWorldPosition(knuckle).sub(wrist).setLength(sized(PALM.out)).add(wrist);
    const { slid } = handed;
    from = { x: from.x + (palm.x - from.x) * slid, y: from.y + (palm.y - from.y) * slid, z: from.z + (palm.z - from.z) * slid };
  }
  // Along her forearm, and as she faces where that hangs straight down.
  const long = elbow.distanceTo(wrist);
  const [x, z] = [wrist.x - elbow.x + ahead.x * long * 0.25, wrist.z - elbow.z + ahead.z * long * 0.25];
  let yaw = Math.atan2(-z, x);
  if (handed) yaw += Math.atan2(Math.sin(handed.yaw - yaw), Math.cos(handed.yaw - yaw)) * handed.slid;
  let now = stepHanging(was, from, yaw, dt, prefersReducedMotion());
  // Off her body: from her middle to where it hangs, more to her side than ahead of her.
  const [side, before] = [Math.max(0.05, (from.x - feet.x) * across.x + (from.z - feet.z) * across.z), Math.max(0, (from.x - feet.x) * ahead.x + (from.z - feet.z) * ahead.z) * 0.5];
  const far = Math.hypot(side, before);
  const out = { x: (across.x * side + ahead.x * before) / far, z: (across.z * side + ahead.z * before) / far };
  if (gown) {
    const cloth = clothOf(gown);
    let further = intoGown(hungAt({ ...now, held: 0 }, hoop, out), from, hoop, cloth, out);
    // Leaning turns it too, which may bring another part of it into the cloth.
    if (further > 0) further += intoGown(hungAt({ ...now, held: further }, hoop, out), from, hoop, cloth, out);
    now = was ? heldOff(now, further, dt) : { ...now, held: further };
  }
  const { at, turn } = hungAt(now, hoop, out, floor);
  place.set(at.x, at.y, at.z);
  if (handed) {
    place.lerp(point.set(handed.at.x, handed.at.y, handed.at.z), handed.rests);
    turn.slerp(stood.setFromAxisAngle(UP, handed.yaw), handed.rests);
  }
  layAt(drawn, place, turn);
  return now;
}

/** Lays `drawn` there in the world, wherever what it hangs from is. */
function layAt(drawn: Object3D, at: Vector3, turn: Quaternion): void {
  drawn.parent!.updateWorldMatrix(true, false);
  drawn.matrixAutoUpdate = false;
  drawn.matrix.copy(drawn.parent!.matrixWorld).invert().multiply(world.compose(at, turn, ONE));
  drawn.matrixWorldNeedsUpdate = true;
}

/** Lays the basket where it stands, turned by `yaw`, in radians, until her arm has it. */
export const restAt = (drawn: Object3D, at: Vec3, yaw: number): void => layAt(drawn, place.set(at.x, at.y, at.z), stood.setFromAxisAngle(UP, yaw));
