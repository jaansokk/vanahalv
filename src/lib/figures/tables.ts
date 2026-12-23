// A person's movements as tables of poses: each the turn of every bone and the place of the hips, at
// even moments. The idle, the walk and the run are the shared clips, posed again for the person's own
// legs and manner (../gait.ts), so three people side by side don't walk alike. The rest are postures
// (./moves.ts) laid on the skeleton. All of it is worked out once a person, when first needed, so
// playing one (./performer.ts) is only reading from a table. Pure three.js, so it can be tested
// without a renderer.

import { Quaternion, Vector3, type AnimationClip } from "three";
import { STANCE, calmIdle, easeJump, poser, soften, type Going, type Rig } from "../gait";
import { CLIPS } from "../locomotion";
import { bendLeg, leanBone } from "../pose";
import { reshapeClips } from "../reshape";
import { BONES, rigFor, type Build, type Source } from "./frame";
import { momentOf, whole, type Move } from "./moves";
import { STOOP_HEAD, curl, reachOf, settle, settleAt, turnTo } from "./posture";

const DEG = Math.PI / 180;

/** How a person stands and goes, over the shared walk and run: what tells two people of one size apart from far off. */
export interface Manner {
  /** The step's length and how high the foot lifts, as shares of the shared walk's. */
  step: number;
  lift: number;
  /** How far the arms swing, as a share, how far out from the sides they hang, in degrees, and how much of the elbows' bend they keep. */
  swing: number;
  armOut: number;
  elbows: number;
  /** How far the body goes from side to side over each foot, in metres, and how far the hips drop on the other side, in degrees. */
  sway: number;
  roll: number;
  /** How far each foot lands out from under the hip, in metres, and how far the toes turn out, in degrees. */
  apart: number;
  toeOut: number;
  /** How far the body leans into its walk, in degrees, and how far down the person looks. */
  lean: number;
  chin: number;
}

/** Someone who walks as most do. */
export const PLAIN: Manner = { step: 1.2, lift: 0.4, swing: 0.75, armOut: 8, elbows: 0.45, sway: 0.012, roll: 2, apart: -0.01, toeOut: 7, lean: 2, chin: 4 };

/** How many numbers a pose has: a turn for each bone, and the hips' place. */
export const POSE = BONES.length * 4 + 3;
const HIPS = BONES.length * 4;
const RATE = 30;

/** A movement as poses at even moments, `POSE` numbers each. A round one ends as it starts. */
export interface Table {
  seconds: number;
  loops: boolean;
  frames: number;
  poses: Float32Array;
}

/** Writes down the pose a rig is in. */
export function readPose(rig: Rig, to: Float32Array, at = 0): void {
  BONES.forEach((name, i) => rig.bones.get(name)!.quaternion.toArray(to, at + i * 4));
  rig.bones.get("pelvis")!.position.toArray(to, at + HIPS);
}

/** Puts the pose `t` of the way through a table, from 0 to 1, in `to`. */
export function sample(table: Table, t: number, to: Float32Array): void {
  const at = Math.min(1, Math.max(0, t)) * (table.frames - 1);
  const k = Math.min(table.frames - 2, Math.floor(at));
  if (table.frames < 2) for (let i = 0; i < POSE; i++) to[i] = table.poses[i]!;
  else between(table.poses, k * POSE, table.poses, (k + 1) * POSE, at - k, to);
}

/** Puts the pose `u` of the way from one to another in `to`, which may be either of them. Each turn goes the short way round. */
export function between(a: Float32Array, i: number, b: Float32Array, j: number, u: number, to: Float32Array): void {
  for (let n = 0; n < HIPS; n += 4) {
    const [p, q] = [i + n, j + n];
    const same = a[p]! * b[q]! + a[p + 1]! * b[q + 1]! + a[p + 2]! * b[q + 2]! + a[p + 3]! * b[q + 3]! < 0 ? -u : u;
    const x = a[p]! * (1 - u) + b[q]! * same;
    const y = a[p + 1]! * (1 - u) + b[q + 1]! * same;
    const z = a[p + 2]! * (1 - u) + b[q + 2]! * same;
    const w = a[p + 3]! * (1 - u) + b[q + 3]! * same;
    const long = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    to[n] = x / long;
    to[n + 1] = y / long;
    to[n + 2] = z / long;
    to[n + 3] = w / long;
  }
  for (let n = HIPS; n < POSE; n++) to[n] = a[i + n]! * (1 - u) + b[j + n]! * u;
}

/** A person's tables, each worked out when it is first asked for. */
export interface Tables {
  /** A movement by name: `stand`, `walk`, `run`, `leap`, or one of the person's own. Null for one they haven't. */
  get(name: string): Table | null;
  /** How far one round of the walk and of the run goes, in metres. */
  stride: { walk: number; run: number };
}

/** The shared clips' names, and whose each is here. */
const SHARED = { stand: CLIPS.idle, walk: CLIPS.walk, run: CLIPS.run, leap: CLIPS.jumpLoop } as const;

export function tablesFor(build: Build, manner: Manner, moves: Readonly<Record<string, Move>>, clips: readonly AnimationClip[], source: Source): Tables {
  const rig = rigFor(build, source);
  const fitted = reshapeClips(clips, rig.place.get("pelvis")!.y / source.hips);
  const made = new Map<string, Table | null>();
  const get = (name: string): Table | null => {
    const hit = made.get(name);
    if (hit !== undefined) return hit;
    let table: Table | null = null;
    if (name in SHARED) {
      const clip = fitted.find((c) => c.name === SHARED[name as keyof typeof SHARED]);
      if (clip) table = fromClip(clip, name as keyof typeof SHARED, rig, build, manner);
    } else if (moves[name]) table = fromMove(moves[name]!, rig, build);
    made.set(name, table);
    return table;
  };
  const stride = { walk: strideOf(get("walk"), rig), run: strideOf(get("run"), rig) };
  return { get, stride };
}

/** Lays a pose of a table on a rig. */
export function pose(rig: Rig, from: Float32Array, at = 0): void {
  for (let i = 0; i < BONES.length; i++) rig.bones.get(BONES[i]!)!.quaternion.fromArray(from, at + i * 4);
  rig.bones.get("pelvis")!.position.fromArray(from, at + HIPS);
  rig.model.updateMatrixWorld(true);
}

function fromMove(move: Move, rig: Rig, build: Build): Table {
  const keys = whole(move.keys);
  const reach = reachOf(rig);
  const frames = Math.round(move.seconds * RATE) + 1;
  const poses = new Float32Array(frames * POSE);
  const turns = keys.map((k) => settleAt(rig, build, reach, k.posture));
  for (let f = 0; f < frames; f++) {
    const { from, to, u } = momentOf(keys, f / (frames - 1));
    settle(rig, build, reach, keys[from]!.posture, keys[to]!.posture, u, [turns[from]!, turns[to]!]);
    readPose(rig, poses, f * POSE);
  }
  return { seconds: move.seconds, loops: move.loops, frames, poses };
}

/** The shared clip as this person does it. */
function fromClip(clip: AnimationClip, name: keyof typeof SHARED, rig: Rig, build: Build, m: Manner): Table {
  const own = clipFor(clip, name, rig, m);
  const frames = name === "leap" ? 1 : Math.round(clip.duration * RATE) + 1;
  const poses = new Float32Array(frames * POSE);
  const at = poser(own, rig);
  const times = Array.from({ length: frames }, (_, f) => (f / Math.max(1, frames - 1)) * clip.duration);
  // Which foot bears the weight, as one wave a round: its phase, from how much higher the right foot is.
  let [c, s] = [0, 0];
  const v = new Vector3();
  const goes = name === "walk" || name === "run";
  if (goes) {
    for (const time of times.slice(1)) {
      at(time);
      const up = rig.bones.get("foot_r")!.getWorldPosition(v).y - rig.bones.get("foot_l")!.getWorldPosition(v).y;
      c += up * Math.cos((2 * Math.PI * time) / clip.duration);
      s += up * Math.sin((2 * Math.PI * time) / clip.duration);
    }
  }
  const phase = Math.atan2(s, c);
  times.forEach((time, f) => {
    at(time);
    // From -1, all on the right foot, to 1, all on the left.
    const over = goes ? Math.cos((2 * Math.PI * time) / clip.duration - phase) : 0;
    mannered(rig, build, m, over, name === "run" ? 0.5 : 1, goes, name);
    for (const side of ["l", "r"] as const) curl(rig, side, name === "run" ? 0.6 : 0.3);
    readPose(rig, poses, f * POSE);
  });
  if (goes) poses.copyWithin((frames - 1) * POSE, 0, POSE);
  return { seconds: clip.duration, loops: true, frames, poses };
}

function clipFor(clip: AnimationClip, name: keyof typeof SHARED, rig: Rig, m: Manner): AnimationClip {
  const grown = { reach: 0.996, ankle: 0.5, aloft: 0.25, level: 0.6, chin: m.chin * DEG };
  switch (name) {
    case "stand":
      return calmIdle(clip, rig, { ...STANCE, apart: 1.05 + Math.max(0, m.apart) * 8, toeOut: m.toeOut * DEG, chin: m.chin * DEG, armOut: m.armOut * DEG, arms: 0.9, elbows: 0.35, upright: 0.95, neck: 0.7, breath: 0.5 });
    case "walk":
      return soften(clip, rig, { ...grown, step: m.step, ahead: 0.6, lift: m.lift, upright: 0.9, neck: 0.6, twist: 0.6, swing: m.swing, elbows: m.elbows, armOut: m.armOut * DEG, arms: 0.85 } satisfies Going);
    case "run":
      return soften(clip, rig, { ...grown, step: 0.7 * m.step, ahead: 0.5, lift: Math.min(0.9, 1.55 * m.lift), ankle: 0.4, upright: 0.75, neck: 0.5, twist: 0.5, swing: 0.6 * Math.min(1.1, m.swing + 0.3), elbows: 0.85, armOut: (m.armOut + 5) * DEG, arms: 0.75 } satisfies Going);
    default:
      return easeJump(clip, rig);
  }
}

const [ankle, turn, flat, was, lean] = [new Vector3(), new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
const AHEAD = new Vector3(0, 0, 1);
const LEFT = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);

/** Lays a person's manner over a pose of the shared clip: how they carry their back, sway over their feet and place them. */
function mannered(rig: Rig, build: Build, m: Manner, over: number, much: number, goes: boolean, name: string): void {
  const bone = (n: string) => rig.bones.get(n)!;
  const feet = (["l", "r"] as const).map((s) => ({ s, at: bone(`foot_${s}`).getWorldPosition(new Vector3()), turn: bone(`foot_${s}`).getWorldQuaternion(new Quaternion()), arm: bone(`upperarm_${s}`).getWorldQuaternion(new Quaternion()) }));
  const pelvis = bone("pelvis");
  if (goes) {
    // Over the foot that bears the weight, the hips lower on the other side, and the chest held level above them.
    pelvis.position.add(ankle.set(over * m.sway * much, 0, 0).applyQuaternion(turn.copy(rig.world.get("root")!).invert()));
    pelvis.updateWorldMatrix(false, true);
    leanBone(pelvis, AHEAD, over * m.roll * much * DEG);
    leanBone(bone("spine_01"), AHEAD, -over * m.roll * much * DEG);
    leanBone(bone("spine_01"), LEFT, m.lean * DEG);
  }
  const stoop = (build.stoop ?? 0) * DEG;
  if (stoop) {
    for (const n of ["spine_01", "spine_02", "spine_03"]) leanBone(bone(n), LEFT, stoop / 3);
    leanBone(bone("neck_01"), LEFT, (-stoop * STOOP_HEAD) / 2);
    leanBone(bone("Head"), LEFT, (-stoop * STOOP_HEAD) / 2);
  }
  // A leaning back takes the shoulders along, but the arms hang and swing as they did.
  if (goes || stoop) {
    for (const f of feet) turnTo(rig, `upperarm_${f.s}`, lean.copy(f.arm).multiply(was.copy(rig.world.get(`upperarm_${f.s}`)!).invert()));
  }
  if (name === "leap") return;
  for (const f of feet) {
    const out = f.s === "l" ? 1 : -1;
    if (goes) f.at.x += out * m.apart;
    bendLeg(bone(`thigh_${f.s}`), bone(`calf_${f.s}`), bone(`foot_${f.s}`), f.at, ankle.set(Math.sin(m.toeOut * DEG) * out * 0.8, 0, 1));
    if (goes) f.turn.premultiply(turn.setFromAxisAngle(UP, out * m.toeOut * DEG));
    turnTo(rig, `foot_${f.s}`, flat.copy(f.turn).multiply(was.copy(rig.world.get(`foot_${f.s}`)!).invert()));
  }
  rig.model.updateMatrixWorld(true);
}

/** How far a person goes in one round of a table: how far back the foot on the ground is carried under them. */
export function strideOf(table: Table | null, rig: Rig): number {
  if (!table) return 1;
  const now = [new Vector3(), new Vector3()];
  const before = [new Vector3(), new Vector3()];
  let far = 0;
  for (let f = 0; f < table.frames; f++) {
    pose(rig, table.poses, f * POSE);
    now.forEach((v, i) => rig.bones.get(i ? "ball_r" : "ball_l")!.getWorldPosition(v));
    const planted = now[0]!.y < now[1]!.y ? 0 : 1;
    if (f > 0) far += Math.abs(now[planted]!.z - before[planted]!.z);
    now.forEach((v, i) => before[i]!.copy(v));
  }
  return far;
}
