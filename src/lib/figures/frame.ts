// The frame a made person stands on: the joints of the skeleton the cast shares with Elli, put
// where this person's own height, shoulders, hips, arms and legs have them. Elli's body is the grown
// body's mesh with its bones scaled (../reshape.ts). A made person has no mesh from the file at all:
// only the way its bones are turned at rest, so the shared clips fit, and everything that shows is
// built in code round these joints (./body.ts, ./clothes.ts). All lengths are metres, and the person
// stands at the origin on y 0, facing +z, left at +x. Pure three.js, so it can be tested without a
// renderer.

import { Bone, Matrix4, Object3D, Quaternion, Vector3 } from "three";
import type { Rig } from "../gait";
import { aimLimb } from "../pose";
import { bonesByName } from "../rig";

/** A person's own proportions, in metres unless they say otherwise. */
export interface Build {
  /** To the crown, without headgear. */
  height: number;
  /** How many heads tall: about 7.2 to 7.6 for a grown person. */
  heads: number;
  /** How high the hip joints are, as a share of the height: about 0.52. */
  legs: number;
  /** From one shoulder joint to the other, and from one hip joint to the other. */
  shoulders: number;
  hips: number;
  /** From the shoulder to the wrist, from the wrist to the fingertips, and from the heel to the toes. */
  arm: number;
  hand: number;
  foot: number;
  /** The trunk across and front to back, at the chest, the waist and the seat. */
  chest: readonly [number, number];
  waist: readonly [number, number];
  seat: readonly [number, number];
  /** How far a belly stands out in front of the waist, and a bust in front of the chest. */
  belly?: number;
  bust?: number;
  /** The neck across, and its length from the shoulders to the chin. */
  neck: number;
  neckLength: number;
  /** How thick the upper arm and the thigh are, across. */
  upperArm: number;
  thigh: number;
  /** How far they are bent as they always stand, from the hips up to the shoulders, in degrees. */
  stoop?: number;
  /** How much lower their hips are than on straight legs, as a share of the leg: 0.03 is knees a little bent. */
  knees?: number;
  /** How much higher the right shoulder is held than the left, as the chest leans, in degrees. */
  tilt?: number;
  /** How far the neck goes on down past the line of a bent back, in degrees, so that the head hangs before the shoulders and lower than them. It looks ahead all the same. */
  droop?: number;
  /** A hump on the back between the shoulder blades: how far it stands off the back, and how far to the left of the middle it is, in metres. Whatever is worn lies over it. */
  hump?: { high: number; aside?: number };
  /** How much longer than a common one the nose is, hooked and drooping, and how far the chin juts forward and up, in heads. The face is gaunt then. */
  nose?: number;
  chin?: number;
}

/** What a made person takes from the shared body file: how each bone is turned at rest, and how high the clips have its hips. */
export interface Source {
  turns: ReadonlyMap<string, Quaternion>;
  hips: number;
}

const SIDES = ["l", "r"] as const;
export type Side = (typeof SIDES)[number];

/** The skeleton: each bone and the one it hangs from. The shared one without its single fingers, which are gathered into three bones a hand. */
const PARENTS: readonly (readonly [string, string | null])[] = [
  ["root", null],
  ["pelvis", "root"],
  ["spine_01", "pelvis"],
  ["spine_02", "spine_01"],
  ["spine_03", "spine_02"],
  ["neck_01", "spine_03"],
  ["Head", "neck_01"],
  ...SIDES.flatMap((s): [string, string][] => [
    [`clavicle_${s}`, "spine_03"],
    [`upperarm_${s}`, `clavicle_${s}`],
    [`lowerarm_${s}`, `upperarm_${s}`],
    [`hand_${s}`, `lowerarm_${s}`],
    [`fingers_${s}`, `hand_${s}`],
    [`tips_${s}`, `fingers_${s}`],
    [`thumb_${s}`, `hand_${s}`],
    [`thigh_${s}`, "pelvis"],
    [`calf_${s}`, `thigh_${s}`],
    [`foot_${s}`, `calf_${s}`],
    [`ball_${s}`, `foot_${s}`],
    [`ball_leaf_${s}`, `ball_${s}`],
  ]),
];

/** The bones' names, in the order a person's skeleton has them. */
export const BONES: readonly string[] = PARENTS.map(([name]) => name);
const NUMBER = new Map(BONES.map((name, i) => [name, i]));
/** A bone's number in a person's skeleton. */
export function boneNumber(name: string): number {
  const i = NUMBER.get(name);
  if (i === undefined) throw new Error(`A made person has no bone "${name}"`);
  return i;
}

/** How high the shared body's own joints are, to place a person's between: its height, hips and neck. */
const SHARED = { height: 1.767, hip: 0.944, neck: 1.485 };

/** Reads the shared body as it rests. */
export function sourceOf(body: Object3D): Source {
  body.updateMatrixWorld(true);
  const turns = new Map<string, Quaternion>();
  for (const [name, bone] of bonesByName(body)) turns.set(name, bone.getWorldQuaternion(new Quaternion()));
  const pelvis = body.getObjectByName("pelvis");
  return { turns, hips: pelvis ? pelvis.getWorldPosition(new Vector3()).y : 0.932 };
}

/** Where each joint of a person is as the skeleton rests: upright, the arms straight out to the sides, the palms down. */
export function jointsOf(b: Build): Map<string, Vector3> {
  const k = b.height / SHARED.height;
  const head = b.height / b.heads;
  const chin = b.height - head;
  const neck = chin - b.neckLength;
  const hip = b.legs * b.height;
  const trunk = neck - hip;
  /** A height on the shared body's trunk, on this one's. */
  const up = (y: number) => hip + ((y - SHARED.hip) / (SHARED.neck - SHARED.hip)) * trunk;
  const at = new Map<string, Vector3>([
    ["root", new Vector3()],
    ["pelvis", new Vector3(0, up(0.932), -0.046 * k)],
    ["spine_01", new Vector3(0, up(1.055), -0.015 * k)],
    ["spine_02", new Vector3(0, up(1.164), -0.002 * k)],
    ["spine_03", new Vector3(0, up(1.291), -0.002 * k)],
    ["neck_01", new Vector3(0, neck, -0.041 * k)],
    ["Head", new Vector3(0, chin + 0.065 * head, -0.011 * k)],
  ]);
  const ankle = 0.045 * b.height;
  for (const s of SIDES) {
    const out = s === "l" ? 1 : -1;
    const shoulder = new Vector3((out * b.shoulders) / 2, up(1.418), -0.04 * k);
    const along = (x: number, y = 0, z = 0) => shoulder.clone().add(new Vector3(out * x, y, z));
    const h = b.hand;
    at.set(`clavicle_${s}`, new Vector3(out * 0.029 * k, up(1.43), 0.005 * k));
    at.set(`upperarm_${s}`, shoulder);
    at.set(`lowerarm_${s}`, along(b.arm * 0.51));
    at.set(`hand_${s}`, along(b.arm));
    at.set(`fingers_${s}`, along(b.arm + 0.5 * h, -0.02 * h, -0.02 * h));
    at.set(`tips_${s}`, along(b.arm + 0.72 * h, -0.02 * h, -0.02 * h));
    at.set(`thumb_${s}`, along(b.arm + 0.12 * h, -0.05 * h, 0.17 * h));
    const x = (out * b.hips) / 2;
    const [thighZ, calfZ, footZ] = [-0.05 * k, -0.034 * k, -0.06 * k];
    at.set(`thigh_${s}`, new Vector3(x, hip, thighZ));
    at.set(`calf_${s}`, new Vector3(x, ankle + (hip - ankle) * 0.53, calfZ));
    at.set(`foot_${s}`, new Vector3(x, ankle, footZ));
    at.set(`ball_${s}`, new Vector3(x, 0.012 * b.height, footZ + 0.47 * b.foot));
    at.set(`ball_leaf_${s}`, new Vector3(x, 0.012 * b.height, footZ + 0.68 * b.foot));
  }
  return at;
}

/**
 * A person's skeleton at rest, on its own: it is in no scene, so its bones' places in the world are
 * their places in the person's own space, wherever the person stands. It is a rig as Elli's gait
 * takes one (../gait.ts), so her clips can be posed again on it.
 */
export function rigFor(b: Build, source: Source): Rig {
  const joints = jointsOf(b);
  const model = new Object3D();
  const bones = new Map<string, Bone>();
  const local = new Map<string, Quaternion>();
  const world = new Map<string, Quaternion>();
  for (const [name, parent] of PARENTS) {
    const bone = new Bone();
    bone.name = name;
    // The gathered fingers aren't in the shared body: they rest turned as the world is.
    const turn = source.turns.get(name)?.clone() ?? new Quaternion();
    const [up, from] = parent ? [world.get(parent)!.clone().invert(), joints.get(parent)!] : [new Quaternion(), new Vector3()];
    bone.position.copy(joints.get(name)!).sub(from).applyQuaternion(up);
    bone.quaternion.copy(up.multiply(turn));
    (parent ? bones.get(parent)! : model).add(bone);
    bones.set(name, bone);
    local.set(name, bone.quaternion.clone());
    world.set(name, turn);
  }
  model.updateMatrixWorld(true);
  return { model, bones, local, world, place: joints };
}

/** How far out from straight down the arms are as the clothes are cut, in radians: between hanging and raised, so a sleeve is good at both. */
export const CUT_ARMS = 0.6;

/** The pose the body and the clothes are built round: the skeleton at rest, with its arms let down most of the way. */
export interface Frame {
  build: Build;
  /** How tall the head is, chin to crown. */
  head: number;
  /** Where a joint is. */
  at(bone: string): Vector3;
  /** Where a point given from a bone's joint, along the axes of the skeleton at rest, comes to. */
  from(bone: string, x: number, y: number, z: number): Vector3;
  /** What takes a point from this pose to a bone's own space, for each bone in order. */
  inverses: Matrix4[];
}

export function frameFor(b: Build, source: Source): Frame {
  const rig = rigFor(b, source);
  for (const [s, out] of [["l", 1], ["r", -1]] as const) {
    const [upper, lower, hand] = ["upperarm", "lowerarm", "hand"].map((n) => rig.bones.get(`${n}_${s}`)!) as [Bone, Bone, Bone];
    aimLimb(upper, lower, new Vector3(Math.sin(CUT_ARMS) * out, -Math.cos(CUT_ARMS), 0));
    aimLimb(lower, hand, new Vector3(Math.sin(CUT_ARMS) * out, -Math.cos(CUT_ARMS), 0.12));
  }
  rig.model.updateMatrixWorld(true);
  const at = new Map<string, Vector3>();
  const turned = new Map<string, Quaternion>();
  for (const [name, bone] of rig.bones) {
    at.set(name, bone.getWorldPosition(new Vector3()));
    turned.set(name, bone.getWorldQuaternion(new Quaternion()).multiply(rig.world.get(name)!.clone().invert()));
  }
  return {
    build: b,
    head: b.height / b.heads,
    at: (bone) => at.get(bone)!.clone(),
    from: (bone, x, y, z) => new Vector3(x, y, z).applyQuaternion(turned.get(bone)!).add(at.get(bone)!),
    inverses: BONES.map((name) => rig.bones.get(name)!.matrixWorld.clone().invert()),
  };
}
