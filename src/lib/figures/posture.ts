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
  /** From the own shoulder, turned with the chest, by default. `level` is from the shoulder too, but upright. `knee` is from the own knee, upright, and `head` from the head's joint, turned with it. `place` is from the ground where the person is, in leg's lengths. */
  from?: "shoulder" | "level" | "knee" | "head" | "place";
  /** Which way the elbow points: outwards, up and ahead, upright. */
  elbow?: V3;
  /** Which way the palm faces, and which way the fingers point. As the arm has them by default. */
  palm?: V3;
  along?: V3;
  /** How closed the hand is, from 0, flat, to 1, a fist. */
  grip?: number;
  /** The left hand closes round the person's stick here too. The right hand with this closes round a shaft from its other side, as on the handle of a spade held upright. */
  round?: true;
}

/** Where a foot is. */
export interface Step {
  /** Outwards from under the hip joint, up from where the ankle stands, and ahead, in leg's lengths. */
  at: V3;
  /** How far the toes point down, and how far they turn out, in degrees. */
  down?: number;
  out?: number;
  /** How far the foot is rolled over outwards about its length, in degrees: lying on a side, a sole faces away from it. */
  roll?: number;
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
  /** Where the foot of the person's own stick is: to the left of their place, up and ahead, in leg's lengths. Their right hand closes round it. Left out, the stick is put away. */
  stick?: V3;
  /** Instead of `stick`: it is out of the hand, and stands or lies by itself. Where its foot is, in leg's lengths, and which way it goes from there, to the left, up and ahead. */
  laid?: { at: V3; along: V3 };
  /** How much of what hangs below the belt is gathered up, as a share of its length: a long robe held clear of the feet. */
  lifted?: number;
  /** The front of what hangs below the belt, taken up by its hem: how far each hand has it, from 0 to 1, and how far what was in its hollow is tipped out. */
  gathered?: { l: number; r: number; spilt?: number };
  /** How much there is of what lies on the tool in the hands, as coals on a shovel, from 0 to 1. */
  load?: number;
  /** A beard that trails on the ground: how far it is drawn out straight behind them, and how far it hangs from where it is caught above them, from 0 to 1. */
  beard?: { pull?: number; caught?: number };
  /** Both hands close round one shaft, from the left hand to the right, turned about its length by this much to the left, in degrees. */
  shaft?: number;
  /** How far round its brim to the front the left hand has the hat, from its left end, in degrees: the rest of the hat is as far behind it. Or how far a bowl is turned over, away from him. */
  brim?: number;
  /** How far what they bear before them in both hands (./borne.ts) is tipped over, its far side down, in degrees, as to pour it out. */
  tips?: number;
  /** Both hands close round the haft of what is swung, one below the other, whatever `l` and `r` say, so that it goes the way it is written and not the way the arms happen to lie. */
  haft?: Haft;
}

/** Where the haft of an axe is: its upper hand to the left of the person's place, up and ahead, in leg's lengths, which way it goes from there to its head, and how far below the other hand is, in metres. */
export interface Haft {
  at: V3;
  along: V3;
  apart: number;
  /** Which way the elbows point: outwards, up and ahead. Down and behind by default. */
  elbow?: V3;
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
  // Sitting they are half a thigh above it, lying half the seat's depth, or half its width on a side.
  const lying = Math.min(1, Math.abs(Math.sin(lean[0] * DEG)) ** 2);
  const side = Math.abs(Math.sin(lean[1] * DEG)) ** 2;
  return (b.thigh * 0.5 + 0.004) * (1 - lying) + mix(b.seat[1] * 0.52, b.seat[0] * 0.5, side) * lying;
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
export const STOOP_HEAD = 0.78;
/** How much of a stoop is in the hips, and how much there is up to each joint of the back: a curve, and more of it towards the shoulders. */
export const STOOP_HIPS = 0.25;
export const STOOP_BACK = [["spine_01", 0.42], ["spine_02", 0.68], ["spine_03", 1]] as const;
/** How far a neck that droops goes down past the back, for as much of the stoop as there is, in degrees. The head is lifted out of it again. */
export const droopOf = (b: Build, stoop: number): number => (b.droop && b.stoop ? (b.droop * stoop) / b.stoop : 0);
/** How far back a stooped person's hips are, so that they stand over their feet, in metres. */
export const stoopBack = (b: Build): number => ((b.stoop ?? 0) / 90) * 0.075 * b.height;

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
  const lean = mix3(from.lean, to.lean, u) as [number, number, number];
  const back = mix3(from.back, to.back, u) as [number, number, number];
  // Lying down, nobody stoops, and who bends down anyway is bent already.
  const upright = Math.max(0, Math.cos(lean[0] * DEG)) ** 2;
  const bends = Math.min(1, Math.max(0, (lean[0] + back[0] - 15) / 70));
  const stoop = (b.stoop ?? 0) * upright * (1 - 0.7 * bends);
  lean[0] += stoop * STOOP_HIPS;
  turnOf(lean, 1, hipTurn);
  const high = (p: Posture) => (p.on === undefined ? reach.ankle + p.hips[1] * reach.leg : p.on + above(b, p.lean));
  hipAt.set(mix(from.hips[0], to.hips[0], u) * reach.leg, mix(high(from), high(to), u), mix(from.hips[2], to.hips[2], u) * reach.leg);
  // Who stands on bent knees does so in all they do on their feet.
  const stands = mix(from.on === undefined ? 1 : 0, to.on === undefined ? 1 : 0, u) * upright * Math.min(1, Math.max(0, (hipAt.y / (reach.ankle + reach.leg) - 0.7) / 0.2));
  hipAt.y -= stands * (b.knees ?? 0) * reach.leg;
  hipAt.z -= stands * stoopBack(b) * (1 - bends);
  const middle = rig.place.get("thigh_l")!;
  const pelvis = rig.place.get("pelvis")!;
  dir.set(0, pelvis.y - middle.y, pelvis.z - middle.z).applyQuaternion(hipTurn).add(hipAt);
  // The skeleton's root is at the origin, but may be turned.
  bone("pelvis").position.copy(dir.applyQuaternion(q.copy(rig.world.get("root")!).invert()));
  rig.model.updateMatrixWorld(true);
  turnTo(rig, "pelvis", hipTurn);

  // The back, a third of its bend at each joint, over how the person always stoops, and the head.
  const tilt = (b.tilt ?? 0) * upright;
  STOOP_BACK.forEach(([name, bent], i) => {
    const share = [0.3, 0.65, 1][i]!;
    turnTo(rig, name, chestTurn.copy(hipTurn).multiply(turnOf([back[0] * share + stoop * (bent - STOOP_HIPS), (back[1] + tilt) * share, back[2] * share], 1, bend)));
  });
  const head = mix3(from.head, to.head, u) as [number, number, number];
  head[0] -= stoop * STOOP_HEAD;
  head[1] -= tilt;
  const droop = droopOf(b, stoop);
  turnTo(rig, "neck_01", headTurn.copy(chestTurn).multiply(droop ? turnOf([head[0] * 0.45 + droop, head[1] * 0.45, head[2] * 0.45], 1, bend) : turnOf(head, 0.45, bend)));
  turnTo(rig, "Head", headTurn.copy(chestTurn).multiply(turnOf(head, 1, bend)));

  // Who comes up out of the ground has their hands in it too.
  ground = Math.min(0, 0.05 + Math.min(mix(from.left.at[1], to.left.at[1], u), mix(from.right.at[1], to.right.at[1], u)) * reach.leg);
  leg(rig, reach, "l", 1, from.left, to.left, u);
  leg(rig, reach, "r", -1, from.right, to.right, u);
  const turned = { l: arm(rig, reach, "l", 1, from.l, to.l, u, turns), r: arm(rig, reach, "r", -1, from.r, to.r, u, turns) };
  const [foot0, foot1] = [from.stick ?? from.laid?.at, to.stick ?? to.laid?.at];
  if (foot0 && foot1 && (from.stick || to.stick)) {
    rig.bones.get("hand_r")!.getWorldPosition(held);
    shaft.set(...mix3(foot0, foot1, u)).multiplyScalar(-reach.leg).add(held).normalize();
    // The hand lets go of a stick that is laid down, and closes on one taken up.
    const holds = mix(from.stick ? 1 : 0, to.stick ? 1 : 0, u);
    if (holds < 1) RIGHT_ARM.forEach((n, i) => before[i]!.copy(rig.bones.get(n)!.quaternion));
    grasp(rig, "r", held, shaft);
    if (holds < 1) RIGHT_ARM.forEach((n, i) => {
      const { quaternion } = rig.bones.get(n)!;
      quaternion.copy(before[i]!.slerp(quaternion, holds));
    });
    const closes = (from.l.round ? 1 - u : 0) + (to.l.round ? u : 0);
    if (closes > 0) {
      // On the stick's own line, wherever the posture has the hand beside it.
      rig.bones.get("hand_l")!.getWorldPosition(fore).sub(held);
      LEFT_ARM.forEach((n, i) => before[i]!.copy(rig.bones.get(n)!.quaternion));
      grasp(rig, "l", held.addScaledVector(shaft, fore.dot(shaft)), shaft);
      LEFT_ARM.forEach((n, i) => {
        const { quaternion } = rig.bones.get(n)!;
        quaternion.copy(before[i]!.slerp(quaternion, closes));
      });
    }
  }
  if (from.shaft !== undefined && to.shaft !== undefined) {
    // The hand behind goes over the shaft and the one before it under, and both turn some of the way with it.
    rig.bones.get("hand_r")!.getWorldPosition(held);
    rig.bones.get("hand_l")!.getWorldPosition(fore);
    shaft.copy(held).sub(fore).normalize();
    const roll = mix(from.shaft, to.shaft, u) * DEG * 0.4;
    bend.setFromAxisAngle(shaft, roll);
    across.set(-shaft.z, 0, shaft.x).normalize();
    across.addScaledVector(shaft, -across.dot(shaft));
    way.copy(across).applyQuaternion(bend);
    grasp(rig, "l", fore, normalFore.copy(shaft).negate(), away.copy(way).negate());
    grasp(rig, "r", held, shaft, from.r.round && to.r.round ? way.negate() : way);
  }
  if (from.haft && to.haft) {
    held.set(...mix3(from.haft.at, to.haft.at, u)).multiplyScalar(reach.leg);
    shaft.set(...mix3(from.haft.along, to.haft.along, u)).normalize();
    // The fingers go round it from the side its edge is on, which is the way it is swung.
    way.crossVectors(X, shaft).normalize();
    const elbow = mix3(from.haft.elbow ?? ELBOW, to.haft.elbow ?? ELBOW, u);
    grasp(rig, "r", held, shaft, way, elbow);
    grasp(rig, "l", fore.copy(held).addScaledVector(shaft, -mix(from.haft.apart, to.haft.apart, u)), shaft, way, elbow);
  }
  rig.model.updateMatrixWorld(true);
  return turned;
}

const [ofChest, ofHead] = [new Quaternion(), new Quaternion()];
/** Lays only a posture's arms on a rig that is in some pose already, as over the shared walk. */
export function settleArms(rig: Rig, reach: Reach, at: Posture): void {
  const turned = (n: string, to: Quaternion) => rig.bones.get(n)!.getWorldQuaternion(to).multiply(part.copy(rig.world.get(n)!).invert());
  ground = 0;
  chestTurn.copy(turned("spine_03", ofChest));
  headTurn.copy(turned("Head", ofHead));
  for (const s of ["l", "r"] as const) {
    for (const n of ["clavicle", "upperarm", "lowerarm", "hand"]) rig.bones.get(`${n}_${s}`)!.quaternion.copy(rig.local.get(`${n}_${s}`)!);
    rig.bones.get(`clavicle_${s}`)!.updateWorldMatrix(false, true);
    arm(rig, reach, s, s === "l" ? 1 : -1, at[s], at[s], 0, null);
  }
  rig.model.updateMatrixWorld(true);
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
  if (a.roll || b.roll) foot.multiply(part.setFromAxisAngle(Z, -out * mix(a.roll ?? 0, b.roll ?? 0, u) * DEG));
  turnTo(rig, `foot_${s}`, foot);
}

/** Where a hand goes, by how it is held. */
function handAt(rig: Rig, reach: Reach, s: Side, out: number, h: Hold, to: Vector3): Vector3 {
  const from = h.from ?? "shoulder";
  if (from === "place") return to.set(out * h.at[0], h.at[1], h.at[2]).multiplyScalar(reach.leg);
  to.set(out * h.at[0], h.at[1], h.at[2]).multiplyScalar(reach.arm);
  if (from === "shoulder") to.applyQuaternion(chestTurn);
  if (from === "head") to.applyQuaternion(headTurn);
  const joint: Bone = rig.bones.get(from === "head" ? "Head" : from === "knee" ? `calf_${s}` : `upperarm_${s}`)!;
  return to.add(joint.getWorldPosition(dir));
}

const [second, away] = [new Vector3(), new Vector3()];
/** How high the ground is for the hands: lower only for who stands under it. */
let ground = 0;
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
  target.y = Math.max(target.y, ground + 0.045);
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

const [held, fore, shaft, way, normalFore, fingers, faces, thumbs] = Array.from({ length: 8 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const LEFT_ARM = ["upperarm_l", "lowerarm_l", "hand_l", "fingers_l", "tips_l", "thumb_l"] as const;
const RIGHT_ARM = ["upperarm_r", "lowerarm_r", "hand_r", "fingers_r", "tips_r", "thumb_r"] as const;
const before = LEFT_ARM.map(() => new Quaternion());
const AHEAD_IN: V3 = [-0.4, 0, 1];
/** Which way the elbow points as a hand closes round something: outwards, down and behind. */
const ELBOW: V3 = [0.55, -0.35, -1];

/** How far from the wrist, in shares of the way to the knuckles, and how far off the palm, what a closed hand holds goes through it. */
export const IN_HAND = [0.85, 0.034] as const;

/** How far a wrist bends towards its thumb, and how far askew a stick can lie across the palm. */
const [TO_THUMB, ASKEW] = [14 * DEG, 32 * DEG];
const [level, reaches] = [new Vector3(), new Vector3()];

/**
 * Closes a hand round a stick or a shaft at `at`, its thumb pointing along `thumb`. The fingers go
 * round it from the outside, or the way `round` points. The arm bends to suit, whatever it held.
 * A wrist hardly bends towards its thumb, so when the arm comes down steeply to a stick the hand
 * goes some of the way on with it, and the stick lies askew across the palm.
 */
export function grasp(rig: Rig, s: Side, at: Vector3, thumb: Vector3, round?: Vector3, elbow: V3 = ELBOW): void {
  const out = s === "l" ? 1 : -1;
  const [upper, lower, hand, finger] = (["upperarm", "lowerarm", "hand", "fingers"] as const).map((n) => rig.bones.get(`${n}_${s}`)!) as [Bone, Bone, Bone, Bone];
  thumbs.copy(thumb).normalize();
  if (round) level.copy(round);
  else level.set(out * AHEAD_IN[0], AHEAD_IN[1], AHEAD_IN[2]);
  level.addScaledVector(thumbs, -level.dot(thumbs)).normalize();
  faces.crossVectors(level, thumbs).multiplyScalar(out);
  const long = rig.place.get(`hand_${s}`)!.distanceTo(rig.place.get(`fingers_${s}`)!);
  // Where the wrist is depends on how the hand lies, and how it lies on where the arm comes from.
  for (let pass = 0, askew = 0; pass < (round ? 1 : 4); pass++) {
    fingers.copy(level).multiplyScalar(Math.cos(askew)).addScaledVector(thumbs, -Math.sin(askew));
    target.copy(at).addScaledVector(fingers, -long * IN_HAND[0]).addScaledVector(faces, -IN_HAND[1]);
    for (const n of ["lowerarm", "hand"]) rig.bones.get(`${n}_${s}`)!.quaternion.copy(rig.local.get(`${n}_${s}`)!);
    bendLeg(upper, lower, hand, target, pole.set(out * elbow[0], elbow[1], elbow[2]));
    hand.getWorldPosition(reaches).sub(lower.getWorldPosition(across));
    askew = Math.min(ASKEW, Math.max(0, Math.atan2(-reaches.dot(thumbs), reaches.dot(level)) - TO_THUMB));
  }
  aimLimb(hand, finger, fingers);
  const palm: V3 = [out * faces.x, faces.y, faces.z];
  about(lower, hand, palmTurn(rig, s, out, hand, finger, palm, -out * MIDDLE) / 2);
  aimLimb(hand, finger, fingers);
  about(hand, finger, palmTurn(rig, s, out, hand, finger, palm, 0));
  curl(rig, s, 0.82);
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
