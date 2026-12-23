// A posture: how a person stands, sits, lies or acts at one moment, in a few numbers that fit a
// person of any size, and what lays it on the skeleton (./frame.ts). Hips, back and head are turned,
// and the hands and feet are put where they belong, the elbows and knees bending to suit
// (../pose.ts). Movements (./moves.ts) are postures one after another.

import { Quaternion, Vector3, type Bone, type Object3D } from "three";
import type { Rig } from "../gait";
import { aimLimb, bendLeg } from "../pose";
import type { V3 } from "../made/kit";
import type { Build, Side } from "./frame";

/** Where a hand is, and how it is held. Sideways is outwards for either hand, so a pose the same on both sides is written once. */
export interface Hold {
  /** Outwards, up and ahead, in arm's lengths, along the axes of what it is given from. */
  at: V3;
  /** From the own shoulder, turned with the chest, by default. `level` is from the shoulder too, but upright. `knee` is from the own knee, upright, and `head` from the head's joint, turned with it. */
  from?: "shoulder" | "level" | "knee" | "head";
  /** Which way the elbow points: outwards, up and ahead, upright. */
  elbow?: V3;
  /** Which way the palm faces, and which way the fingers point. As the arm has them by default. */
  palm?: V3;
  along?: V3;
  /** How closed the hand is, from 0, flat, to 1, a fist. */
  grip?: number;
}

/** Where a foot is. */
export interface Step {
  /** Outwards from under the hip joint, up from where the ankle stands, and ahead, in leg's lengths. */
  at: V3;
  /** How far the toes point down, and how far they turn out, in degrees. */
  down?: number;
  out?: number;
  /** Which way the knee points: outwards, up and ahead. */
  knee?: V3;
}

export interface Posture {
  /** Where the middle of the hips is: to the left, up from the ankles and ahead, in leg's lengths. 1 up is a straight leg. */
  hips: V3;
  /** Instead of how high the hips are: how high what they rest on is, in metres. On it they lie on their back or their front, or sit. */
  on?: number;
  /** How the hips are turned: tipped forward, leaned to the left, and turned to the left, in degrees. */
  lean: V3;
  /** How the back is bent above them, and the head above that: forward, to the left, and turned to the left. */
  back: V3;
  head: V3;
  l: Hold;
  r: Hold;
  left: Step;
  right: Step;
}

const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** A turn from three angles in degrees: turned about the upright, then leaned aside, then tipped forward. */
function turnOf(a: V3, share: number, out: Quaternion): Quaternion {
  out.setFromAxisAngle(Y, a[2] * share * DEG);
  out.multiply(part.setFromAxisAngle(Z, -a[1] * share * DEG));
  return out.multiply(part.setFromAxisAngle(X, a[0] * share * DEG));
}
const part = new Quaternion();
const parentQ = new Quaternion();
const q = new Quaternion();

/** Gives a bone a turn in the person's own space, over how it rests there. */
export function turnTo(rig: Rig, name: string, turn: Quaternion): void {
  const bone = rig.bones.get(name)!;
  bone.parent!.getWorldQuaternion(parentQ).invert();
  bone.quaternion.copy(parentQ.multiply(q.copy(turn).multiply(rig.world.get(name)!)));
  bone.updateWorldMatrix(false, true);
}

/** How a person's hips rest on what they sit or lie on: how far above it their joints are. */
function above(b: Build, lean: V3): number {
  // Sitting they are half a thigh above it, lying half the seat's depth.
  const lying = Math.min(1, Math.abs(Math.sin(lean[0] * DEG)) ** 2);
  return (b.thigh * 0.5 + 0.004) * (1 - lying) + b.seat[1] * 0.52 * lying;
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mix3 = (a: V3, b: V3, u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];

const [hipAt, target, pole, dir, across, normal] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const [hipTurn, chestTurn, headTurn, bend, foot] = Array.from({ length: 5 }, () => new Quaternion()) as [Quaternion, Quaternion, Quaternion, Quaternion, Quaternion];

/** How long a person's legs and arms are, to size a posture by. */
export interface Reach {
  leg: number;
  arm: number;
  /** How high the ankles are as the person stands. */
  ankle: number;
}
export function reachOf(rig: Rig): Reach {
  const p = (n: string) => rig.place.get(n)!;
  const long = (a: string, b: string, c: string) => p(a).distanceTo(p(b)) + p(b).distanceTo(p(c));
  return { leg: long("thigh_l", "calf_l", "foot_l"), arm: long("upperarm_l", "lowerarm_l", "hand_l"), ankle: p("foot_l").y };
}

/** How much of a stoop the head is lifted out of, to look ahead. */
export const STOOP_HEAD = 0.75;

const HANGS: V3 = [0.35, -0.2, -1];

/** How far each forearm is turned about its length for its palm to face as a posture says, and the hand beyond it, in radians. */
export type Turns = Readonly<Record<Side, readonly [number, number]>>;

/** Lays a posture on the rig, and gives how its forearms are turned. */
export const settleAt = (rig: Rig, b: Build, reach: Reach, at: Posture): Turns => settle(rig, b, reach, at, at, 0, null);

/**
 * Lays the posture `u` of the way from `from` to `to` on the rig. The whole skeleton is set, whatever
 * it held. `turns` are the forearms' turns in both postures, and without them they are worked out
 * for the first: halfway a palm may face along its own arm, where no turn can be told.
 */
export function settle(rig: Rig, b: Build, reach: Reach, from: Posture, to: Posture, u: number, turns: readonly [Turns, Turns] | null): Turns {
  const bone = (n: string) => rig.bones.get(n)!;
  for (const [name, turn] of rig.local) bone(name).quaternion.copy(turn);

  // The hips, turned about the middle of their joints.
  const lean = mix3(from.lean, to.lean, u);
  turnOf(lean, 1, hipTurn);
  const high = (p: Posture) => (p.on === undefined ? reach.ankle + p.hips[1] * reach.leg : p.on + above(b, p.lean));
  hipAt.set(mix(from.hips[0], to.hips[0], u) * reach.leg, mix(high(from), high(to), u), mix(from.hips[2], to.hips[2], u) * reach.leg);
  const middle = rig.place.get("thigh_l")!;
  const pelvis = rig.place.get("pelvis")!;
  dir.set(0, pelvis.y - middle.y, pelvis.z - middle.z).applyQuaternion(hipTurn).add(hipAt);
  // The skeleton's root is at the origin, but may be turned.
  bone("pelvis").position.copy(dir.applyQuaternion(q.copy(rig.world.get("root")!).invert()));
  rig.model.updateMatrixWorld(true);
  turnTo(rig, "pelvis", hipTurn);

  // The back, a third of its bend at each joint, over how the person always stoops, and the head.
  const back = mix3(from.back, to.back, u) as [number, number, number];
  // Lying down, nobody stoops.
  const stoop = (b.stoop ?? 0) * Math.max(0, Math.cos(lean[0] * DEG)) ** 2;
  back[0] += stoop;
  for (const [name, share] of [["spine_01", 0.3], ["spine_02", 0.65], ["spine_03", 1]] as const) turnTo(rig, name, chestTurn.copy(hipTurn).multiply(turnOf(back, share, bend)));
  const head = mix3(from.head, to.head, u) as [number, number, number];
  head[0] -= stoop * STOOP_HEAD;
  turnTo(rig, "neck_01", headTurn.copy(chestTurn).multiply(turnOf(head, 0.45, bend)));
  turnTo(rig, "Head", headTurn.copy(chestTurn).multiply(turnOf(head, 1, bend)));

  leg(rig, reach, "l", 1, from.left, to.left, u);
  leg(rig, reach, "r", -1, from.right, to.right, u);
  const turned = { l: arm(rig, reach, "l", 1, from.l, to.l, u, turns), r: arm(rig, reach, "r", -1, from.r, to.r, u, turns) };
  rig.model.updateMatrixWorld(true);
  return turned;
}

function leg(rig: Rig, reach: Reach, s: Side, out: number, a: Step, b: Step, u: number): void {
  const [thigh, calf, ankle] = [rig.bones.get(`thigh_${s}`)!, rig.bones.get(`calf_${s}`)!, rig.bones.get(`foot_${s}`)!];
  const at = mix3(a.at, b.at, u);
  const rest = rig.place.get(`foot_${s}`)!;
  target.set(rest.x + out * at[0] * reach.leg, reach.ankle + at[1] * reach.leg, at[2] * reach.leg + rest.z - rig.place.get(`thigh_${s}`)!.z);
  const turned = mix(a.out ?? 8, b.out ?? 8, u);
  const knee = mix3(a.knee ?? [Math.sin((a.out ?? 8) * DEG), 0, 1], b.knee ?? [Math.sin((b.out ?? 8) * DEG), 0, 1], u);
  bendLeg(thigh, calf, ankle, target, pole.set(out * knee[0], knee[1], knee[2]));
  foot.setFromAxisAngle(Y, out * turned * DEG).multiply(part.setFromAxisAngle(X, mix(a.down ?? 0, b.down ?? 0, u) * DEG));
  turnTo(rig, `foot_${s}`, foot);
}

/** Where a hand goes, by how it is held. */
function handAt(rig: Rig, reach: Reach, s: Side, out: number, h: Hold, to: Vector3): Vector3 {
  to.set(out * h.at[0], h.at[1], h.at[2]).multiplyScalar(reach.arm);
  const from = h.from ?? "shoulder";
  if (from === "shoulder") to.applyQuaternion(chestTurn);
  if (from === "head") to.applyQuaternion(headTurn);
  const joint: Bone = rig.bones.get(from === "head" ? "Head" : from === "knee" ? `calf_${s}` : `upperarm_${s}`)!;
  return to.add(joint.getWorldPosition(dir));
}

const second = new Vector3();
function arm(rig: Rig, reach: Reach, s: Side, out: number, a: Hold, b: Hold, u: number, turns: readonly [Turns, Turns] | null): readonly [number, number] {
  const [upper, lower, hand] = [rig.bones.get(`upperarm_${s}`)!, rig.bones.get(`lowerarm_${s}`)!, rig.bones.get(`hand_${s}`)!];
  handAt(rig, reach, s, out, a, target);
  handAt(rig, reach, s, out, b, second);
  // It goes in an arc round the shoulder, not straight through the chest.
  upper.getWorldPosition(dir);
  const far = mix(target.distanceTo(dir), second.distanceTo(dir), u);
  target.lerp(second, u).sub(dir);
  const near = target.length();
  if (near > reach.arm * 0.15) target.setLength(mix(near, Math.max(near, far), 0.85));
  target.add(dir);
  // No hand goes into the ground.
  target.y = Math.max(target.y, 0.045);
  // The shoulder goes up and forward with an arm that does.
  upper.getWorldPosition(dir);
  const up = Math.min(1, Math.max(0, (target.y - dir.y) / reach.arm + 0.15));
  const ahead = Math.min(1, Math.max(0, across.copy(target).sub(dir).applyQuaternion(q.copy(chestTurn).invert()).z / reach.arm - 0.4));
  if (up > 0 || ahead > 0) turnTo(rig, `clavicle_${s}`, bend.copy(chestTurn).multiply(foot.setFromAxisAngle(Z, out * up * 22 * DEG)).multiply(part.setFromAxisAngle(Y, -out * ahead * 14 * DEG)));
  const elbow = mix3(a.elbow ?? HANGS, b.elbow ?? HANGS, u);
  bendLeg(upper, lower, hand, target, pole.set(out * elbow[0], elbow[1], elbow[2]));

  // The hand: where its fingers point and its palm faces, as far as a wrist turns.
  const along = a.along && b.along ? mix3(a.along, b.along, u) : (a.along ?? b.along);
  const share = (a.along ? 1 - u : 0) + (b.along ? u : 0);
  const finger = rig.bones.get(`fingers_${s}`)!;
  if (along && share > 0) {
    hand.getWorldPosition(dir);
    lower.getWorldPosition(across);
    normal.copy(dir).sub(across).normalize();
    pole.set(out * along[0], along[1], along[2]).normalize();
    // No wrist bends further than this.
    const angle = normal.angleTo(pole);
    const most = 65 * DEG;
    if (angle > most) pole.lerpVectors(normal, pole, most / angle).normalize();
    aimLimb(hand, finger, pole, share);
  }
  curl(rig, s, mix(a.grip ?? 0.25, b.grip ?? 0.25, u));
  if (turns) {
    const [first, then] = [turns[0][s], turns[1][s]];
    const by = [mix(first[0], then[0], u), mix(first[1], then[1], u)] as const;
    about(lower, hand, by[0]);
    about(hand, finger, by[1]);
    return by;
  }
  if (!a.palm) return [0, 0];
  // The forearm takes half of the turn, as it does, always the way round that an arm can go.
  const half = palmTurn(rig, s, out, hand, finger, a.palm, -out * MIDDLE) / 2;
  about(lower, hand, half);
  const rest = palmTurn(rig, s, out, hand, finger, a.palm, half);
  about(hand, finger, rest);
  return [half, rest];
}

/** The middle of what a forearm can turn, from the palm down with the arm ahead: more outwards, to the palm up, than inwards. */
const MIDDLE = 60 * DEG;
const nearest = (angle: number, to: number) => angle - Math.PI * 2 * Math.round((angle - to) / (Math.PI * 2));

/** How far a hand has to turn about its own length for its palm to face `palm` as nearly as it can, on the side nearest to `near`. */
function palmTurn(rig: Rig, s: Side, out: number, hand: Object3D, finger: Object3D, palm: V3, near: number): number {
  finger.getWorldPosition(dir).sub(hand.getWorldPosition(across)).normalize();
  // The palm faces down as the skeleton rests.
  hand.getWorldQuaternion(q).multiply(part.copy(rig.world.get(`hand_${s}`)!).invert());
  normal.set(0, -1, 0).applyQuaternion(q);
  normal.addScaledVector(dir, -normal.dot(dir)).normalize();
  across.set(out * palm[0], palm[1], palm[2]);
  across.addScaledVector(dir, -across.dot(dir));
  if (across.lengthSq() < 1e-4) return near;
  across.normalize();
  return nearest(Math.atan2(target.crossVectors(normal, across).dot(dir), normal.dot(across)), near);
}

/** Turns a bone about its own length, towards the joint at its end. */
function about(bone: Object3D, end: Object3D, by: number): void {
  end.getWorldPosition(dir).sub(bone.getWorldPosition(across)).normalize();
  bone.getWorldQuaternion(q).premultiply(part.setFromAxisAngle(dir, by));
  bone.parent!.getWorldQuaternion(parentQ).invert();
  bone.quaternion.copy(parentQ.multiply(q));
  bone.updateWorldMatrix(false, true);
}

/** Closes a hand: its fingers at two joints, and its thumb across them. */
export function curl(rig: Rig, s: Side, grip: number): void {
  const out = s === "l" ? 1 : -1;
  for (const [name, most] of [["fingers", 78], ["tips", 95], ["thumb", 30]] as const) {
    const bone = rig.bones.get(`${name}_${s}`)!;
    // At rest these bones are turned as the world is, the fingers out to the side and the palm down.
    bone.quaternion.copy(rig.local.get(`${name}_${s}`)!).multiply(name === "thumb" ? part.setFromAxisAngle(Y, out * grip * most * DEG) : part.setFromAxisAngle(Z, -out * grip * most * DEG));
  }
}
