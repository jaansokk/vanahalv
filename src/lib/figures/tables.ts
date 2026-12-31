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
import { momentOf, whole, type Gait, type Move } from "./moves";
import type { Stick } from "./held";
import { STOOP_BACK, STOOP_HEAD, STOOP_HIPS, curl, grasp, reachOf, settle, settleArms, settleAt, stoopBack, turnTo, type Posture } from "./posture";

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
  /** Goes with a shuffle, each foot set down nearly flat and moved forward low over the ground: how much of the feet's tipping is taken out of a step, as a share. */
  flat?: number;
  /** Bad on the left foot, from 0 to 1, with a stick in the right hand: on that foot they stand shorter and sink onto the stick, and the right foot only comes up beside it. */
  limp?: number;
  /** How many times as long as the shared walk's each step takes, where nothing else sets their pace. */
  slow?: number;
  /** How much further they are bent when they run, in degrees. Their arms hang from there, and swing low. */
  bent?: number;
}

/** Someone who walks as most do. */
export const PLAIN: Manner = { step: 1.2, lift: 0.4, swing: 0.75, armOut: 8, elbows: 0.45, sway: 0.012, roll: 2, apart: -0.01, toeOut: 7, lean: 2, chin: 4 };

/** How many numbers a pose has: a turn for each bone, the hips' place, where the foot of a stick is, how far a shaft is turned about its length or what is borne is tipped, how far the stick is out of the hand and which way it lies then, how far a robe is gathered up, how a long beard trails, how the hands have the front of a shirt, and how much lies on a tool. */
export const POSE = BONES.length * 4 + 18;
const HIPS = BONES.length * 4;
/** Where a pose has what is in the hands: the stick's foot, then the shaft's turn in radians, how much the stick lies by itself, from 0 to 1, and its way from its foot. */
export const HELD = HIPS + 3;
/** Where it has how much of the cloth below the belt is gathered up. */
export const LIFTED_CLOTH = HELD + 8;
/** Where it has how far a long beard is drawn out behind, and after that how far it hangs from above. */
export const TRAILING = LIFTED_CLOTH + 1;
/** Where it has how far the left hand and the right have the front of what hangs, and how far that is tipped out. */
export const GATHERED = TRAILING + 2;
/** Where it has how much lies on the tool. */
export const LOAD = GATHERED + 3;
const RATE = 30;

/** A movement as poses at even moments, `POSE` numbers each. A round one ends as it starts. */
export interface Table {
  seconds: number;
  loops: boolean;
  frames: number;
  poses: Float32Array;
  /** The person's own stick is in their hand. */
  stick: boolean;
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
  /** How they go while they do something that has a gait of its own: its table, and how far one round of it goes. Null for a movement that has none. */
  going(name: string): { table: Table; stride: number } | null;
  /** How far one round of the walk and of the run goes, in metres. */
  stride: { walk: number; run: number };
  /** Whether the person has a stick at all. */
  stick: boolean;
  /** How high the lowest of their knees and feet is in a pose, in metres. */
  lowest(pose: Float32Array): number;
  /** Lifts a pose by so many metres. */
  lift(pose: Float32Array, by: number): void;
}

/** The joints of the legs that can meet the ground. */
const ON_GROUND = ["calf", "foot", "ball", "ball_leaf"].flatMap((n) => [`${n}_l`, `${n}_r`]);

/** The shared clips' names, and whose each is here. */
const SHARED = { stand: CLIPS.idle, walk: CLIPS.walk, run: CLIPS.run, leap: CLIPS.jumpLoop } as const;

export function tablesFor(build: Build, manner: Manner, moves: Readonly<Record<string, Move>>, clips: readonly AnimationClip[], source: Source, stick?: Stick): Tables {
  const rig = rigFor(build, source);
  const fitted = reshapeClips(clips, rig.place.get("pelvis")!.y / source.hips);
  const made = new Map<string, Table | null>();
  const gaits = new Map<string, { table: Table; stride: number } | null>();
  const going = (name: string) => {
    const hit = gaits.get(name);
    if (hit !== undefined) return hit;
    const move = moves[name];
    const clip = move?.goes && fitted.find((c) => c.name === SHARED[move.goes!.clip]);
    const table = clip ? loaded(clip, move!, move!.goes!, rig, build, manner) : null;
    const made = table && { table, stride: strideOf(table, rig) };
    gaits.set(name, made);
    return made;
  };
  const get = (name: string): Table | null => {
    const hit = made.get(name);
    if (hit !== undefined) return hit;
    let table: Table | null = null;
    if (name in SHARED) {
      // Who shuffles doesn't run, but walks in a hurry.
      const hurries = name === "run" && manner.flat !== undefined;
      const clip = fitted.find((c) => c.name === SHARED[hurries ? "walk" : (name as keyof typeof SHARED)]);
      if (clip) {
        table = hurries ? fromClip(clip, "walk", rig, build, { ...manner, step: manner.step * 1.15, swing: manner.swing + 0.25, lean: manner.lean + 7, roll: manner.roll + 1 }) : fromClip(clip, name as keyof typeof SHARED, rig, build, manner);
        if (hurries) table.seconds *= 0.55;
        if (stick) withStick(table, name as keyof typeof SHARED, rig, stick);
      }
    } else if (moves[name]?.goes?.always) table = going(name)?.table ?? null;
    else if (moves[name]) table = fromMove(moves[name]!, rig, build);
    made.set(name, table);
    return table;
  };
  const stride = { walk: strideOf(get("walk"), rig), run: strideOf(get("run"), rig) };
  const at = new Vector3();
  const lowest = (of: Float32Array) => {
    pose(rig, of);
    return ON_GROUND.reduce((low, n) => Math.min(low, rig.bones.get(n)!.getWorldPosition(at).y), Infinity);
  };
  // The hips are given in the root's space, which may be turned.
  const up = new Vector3(0, 1, 0).applyQuaternion(rig.world.get("root")!.clone().invert());
  const lift = (of: Float32Array, by: number) => up.toArray().forEach((k, i) => (of[HIPS + i]! += k * by));
  return { get, going, stride, stick: stick !== undefined, lowest, lift };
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
    const [a, b] = [keys[from]!.posture, keys[to]!.posture];
    const [p, q] = [a.stick ?? a.laid?.at, b.stick ?? b.laid?.at];
    const [v, w] = [a.laid?.along ?? b.laid?.along, b.laid?.along ?? a.laid?.along];
    for (const k of [0, 1, 2]) {
      poses[f * POSE + HELD + k] = mix(p?.[k] ?? 0, q?.[k] ?? 0, u) * reach.leg;
      poses[f * POSE + HELD + 5 + k] = mix(v?.[k] ?? 0, w?.[k] ?? 0, u);
    }
    poses[f * POSE + HELD + 3] = mix(a.shaft ?? a.brim ?? a.tips ?? 0, b.shaft ?? b.brim ?? b.tips ?? 0, u) * DEG;
    poses[f * POSE + HELD + 4] = mix(a.laid ? 1 : 0, b.laid ? 1 : 0, u);
    poses[f * POSE + LIFTED_CLOTH] = mix(a.lifted ?? 0, b.lifted ?? 0, u);
    taken(poses, f * POSE, a, b, u);
    poses[f * POSE + TRAILING] = mix(a.beard?.pull ?? 0, b.beard?.pull ?? 0, u);
    poses[f * POSE + TRAILING + 1] = mix(a.beard?.caught ?? 0, b.beard?.caught ?? 0, u);
  }
  return { seconds: move.seconds, loops: move.loops, frames, poses, stick: keys.every((k) => k.posture.stick ?? k.posture.laid) };
}

/** Writes down how the hands have the front of a shirt between two postures, and what lies on the tool in them. */
function taken(to: Float32Array, at: number, a: Posture, b: Posture, u: number): void {
  to[at + GATHERED] = mix(a.gathered?.l ?? 0, b.gathered?.l ?? 0, u);
  to[at + GATHERED + 1] = mix(a.gathered?.r ?? 0, b.gathered?.r ?? 0, u);
  to[at + GATHERED + 2] = mix(a.gathered?.spilt ?? 0, b.gathered?.spilt ?? 0, u);
  to[at + LOAD] = mix(a.load ?? 0, b.load ?? 0, u);
}

/** The shared walk or run under a load: the person bent and stepping as it makes them, and their arms holding it. */
function loaded(clip: AnimationClip, move: Move, gait: Gait, rig: Rig, build: Build, manner: Manner): Table {
  const table = fromClip(clip, gait.clip, rig, { ...build, ...gait.build }, { ...manner, ...gait.manner });
  const { posture } = whole(move.keys)[0]!;
  const reach = reachOf(rig);
  for (let f = 0; f < table.frames; f++) {
    pose(rig, table.poses, f * POSE);
    settleArms(rig, reach, posture);
    readPose(rig, table.poses, f * POSE);
    table.poses[f * POSE + LIFTED_CLOTH] = posture.lifted ?? 0;
    taken(table.poses, f * POSE, posture, posture, 0);
  }
  return table;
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
    mannered(rig, build, m, over, time / clip.duration - phase / (2 * Math.PI), name === "run" ? 0.5 : 1, goes, name);
    for (const side of ["l", "r"] as const) curl(rig, side, name === "run" ? 0.6 : 0.3);
    readPose(rig, poses, f * POSE);
    poses[f * POSE + TRAILING] = name === "run" ? 1 : name === "walk" ? 0.6 : 0;
  });
  if (goes) poses.copyWithin((frames - 1) * POSE, 0, POSE);
  return { seconds: clip.duration * (goes ? (m.slow ?? 1) : 1), loops: true, frames, poses, stick: false };
}

/** How much of a round a stick stands on the ground, and how far its foot is lifted between, in metres. */
const PLANTED = 0.56;
const LIFTED = 0.075;

/**
 * Puts a person's stick in their right hand for a table made from a shared clip. Standing, it is
 * planted beside them. As they go it comes down with the left foot, stays where it stands while they
 * pass it, and swings forward to the next step but one, the hand at the height of the hips.
 */
function withStick(table: Table, name: keyof typeof SHARED, rig: Rig, s: Stick): void {
  const [at, foot, axis] = [new Vector3(), new Vector3(), new Vector3()];
  // The hand is a little further in than the foot, and at rest behind it.
  const [aside, behind] = [0.03, 0.05];
  const goes = name === "walk" || name === "run";
  const stride = goes ? strideOf(table, rig) : 0;
  const long = Math.hypot(s.hand, aside, behind);
  let phase = 0;
  if (goes) {
    // The middle of the left foot's time on the ground, as a share of the round.
    let [c, sn] = [0, 0];
    for (let f = 1; f < table.frames; f++) {
      pose(rig, table.poses, f * POSE);
      const up = rig.bones.get("foot_r")!.getWorldPosition(at).y - rig.bones.get("foot_l")!.getWorldPosition(foot).y;
      const a = (2 * Math.PI * f) / (table.frames - 1);
      c += up * Math.cos(a);
      sn += up * Math.sin(a);
    }
    phase = Math.atan2(sn, c) / (2 * Math.PI);
  }
  // Where the hand and the stick's foot are, ahead of the person, `u` of a round from that middle.
  const hand = (u: number) => s.ahead - behind + 0.13 * stride * Math.cos(2 * Math.PI * (u + 0.25));
  const planted = (u: number) => s.ahead - u * stride;
  const half = PLANTED / 2;
  for (let f = 0; f < table.frames; f++) {
    pose(rig, table.poses, f * POSE);
    let [z, y] = [s.ahead, 0];
    let ahead = s.ahead - behind;
    if (goes) {
      const u = f / Math.max(1, table.frames - 1) - phase;
      const w = u - Math.round(u);
      ahead = hand(w);
      if (Math.abs(w) <= half) z = planted(w);
      else {
        const t = (w < 0 ? w + 1 - half : w - half) / (1 - PLANTED);
        z = ahead + mix(planted(half) - hand(half), planted(-half) - hand(-half), t * t * (3 - 2 * t));
        y = LIFTED * Math.sin(Math.PI * t);
      }
    } else if (name === "leap") y = 0.12;
    foot.set(-s.out, y, z);
    const slant = ahead - z;
    at.set(-(s.out - aside), y + Math.sqrt(long * long - aside * aside - slant * slant), ahead);
    grasp(rig, "r", at, axis.copy(at).sub(foot));
    rig.model.updateMatrixWorld(true);
    readPose(rig, table.poses, f * POSE);
    foot.toArray(table.poses, f * POSE + HELD);
  }
  table.stick = true;
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u;

function clipFor(clip: AnimationClip, name: keyof typeof SHARED, rig: Rig, m: Manner): AnimationClip {
  const grown = { reach: 0.996, ankle: 0.5, aloft: 0.25, level: 0.6, chin: m.chin * DEG };
  switch (name) {
    case "stand":
      return calmIdle(clip, rig, { ...STANCE, apart: 1.05 + Math.max(0, m.apart) * 8, toeOut: m.toeOut * DEG, chin: m.chin * DEG, armOut: m.armOut * DEG, arms: 0.9, elbows: 0.35, upright: 0.95, neck: 0.7, breath: 0.5 });
    case "walk":
      return soften(clip, rig, { ...grown, step: m.step, ahead: 0.6, lift: m.lift, upright: 0.9, neck: 0.6, twist: 0.6, swing: m.swing, elbows: m.elbows, armOut: m.armOut * DEG, arms: 0.85 } satisfies Going);
    case "run":
      return soften(clip, rig, { ...grown, step: 0.7 * m.step, ahead: 0.5, lift: Math.min(0.9, 1.55 * m.lift), ankle: 0.4, upright: 0.75, neck: 0.5, twist: 0.5, swing: 0.6 * Math.min(1.1, m.swing + 0.3), elbows: m.bent ? m.elbows : 0.85, armOut: (m.armOut + 5) * DEG, arms: 0.75 } satisfies Going);
    default:
      return easeJump(clip, rig);
  }
}

const [ankle, turn, flat, was, lean] = [new Vector3(), new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
const AHEAD = new Vector3(0, 0, 1);
const LEFT = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);

/** Lays a person's manner over a pose of the shared clip, `round` of the way round from when the left foot bears the weight: how they carry their back, sway over their feet and place them. */
function mannered(rig: Rig, build: Build, m: Manner, over: number, round: number, much: number, goes: boolean, name: string): void {
  const bone = (n: string) => rig.bones.get(n)!;
  if (name === "run" && m.bent) build = { ...build, stoop: (build.stoop ?? 0) + m.bent };
  const feet = (["l", "r"] as const).map((s) => ({ s, at: bone(`foot_${s}`).getWorldPosition(new Vector3()), turn: bone(`foot_${s}`).getWorldQuaternion(new Quaternion()), arm: bone(`upperarm_${s}`).getWorldQuaternion(new Quaternion()) }));
  const pelvis = bone("pelvis");
  if (goes) {
    // Over the foot that bears the weight, the hips lower on the other side, and the chest held level above them.
    pelvis.position.add(ankle.set(over * m.sway * much, 0, 0).applyQuaternion(turn.copy(rig.world.get("root")!).invert()));
    pelvis.updateWorldMatrix(false, true);
    leanBone(pelvis, AHEAD, over * m.roll * much * DEG);
    leanBone(bone("spine_01"), AHEAD, -over * m.roll * much * DEG);
    leanBone(bone("spine_01"), LEFT, m.lean * DEG);
    if (m.limp) {
      // Down and over to the stick on the bad foot, and heaved up again on the good one.
      const bad = m.limp * (0.5 + 0.5 * over) ** 1.5;
      pelvis.position.add(ankle.set(0, -0.034 * bad, 0).applyQuaternion(turn.copy(rig.world.get("root")!).invert()));
      pelvis.updateWorldMatrix(false, true);
      leanBone(bone("spine_01"), AHEAD, 5 * bad * DEG);
      leanBone(bone("spine_01"), LEFT, 5 * bad * DEG);
    }
  }
  const [stoop, tilt] = [(build.stoop ?? 0) * DEG, (build.tilt ?? 0) * DEG];
  if (stoop || build.knees) {
    const leg = rig.place.get("thigh_l")!.y - rig.place.get("foot_l")!.y;
    pelvis.position.add(ankle.set(0, -(build.knees ?? 0) * leg, -stoopBack(build)).applyQuaternion(turn.copy(rig.world.get("root")!).invert()));
    leanBone(pelvis, LEFT, stoop * STOOP_HIPS);
    let bent = STOOP_HIPS;
    for (const [n, to] of STOOP_BACK) {
      leanBone(bone(n), LEFT, stoop * (to - bent));
      bent = to;
    }
    const droop = (build.droop ?? 0) * DEG;
    leanBone(bone("neck_01"), LEFT, (-stoop * STOOP_HEAD) / 2 + droop);
    leanBone(bone("Head"), LEFT, (-stoop * STOOP_HEAD) / 2 - droop);
  }
  if (tilt) {
    for (const [n, share] of [["spine_02", 0.5], ["spine_03", 0.5], ["neck_01", -0.5], ["Head", -0.5]] as const) leanBone(bone(n), AHEAD, -tilt * share);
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
    if (goes && m.flat) {
      // Its ball stands still on the ground while the foot is down, and comes forward low over it.
      const [ball, rests] = [`ball_${f.s}`, rig.place.get(`ball_${f.s}`)!];
      const w = round - (out < 0 ? 0.5 : 0);
      const limp = m.limp ?? 0;
      const [u, half] = [w - Math.round(w), 0.31 - out * 0.05 * limp];
      const leg = rig.place.get("thigh_l")!.y - rig.place.get("foot_l")!.y;
      const stride = m.step * leg * 1.4;
      const t = u < 0 ? u + 1 - half : u - half;
      const s = Math.max(0, t / (1 - 2 * half));
      const down = Math.abs(u) <= half;
      ankle.set(rests.x + out * m.apart, rests.y + (down ? 0 : 0.034 * Math.sin(Math.PI * s)), rests.z + (out * 0.07 * limp - (down ? u : half * (1 - 2 * s * s * (3 - 2 * s)))) * stride);
      f.turn.slerp(rig.world.get(`foot_${f.s}`)!, m.flat);
      bone(ball).quaternion.slerp(rig.local.get(ball)!, m.flat);
      f.turn.premultiply(turn.setFromAxisAngle(UP, out * m.toeOut * DEG));
      f.at.copy(rests).sub(rig.place.get(`foot_${f.s}`)!).applyQuaternion(turn.copy(f.turn).multiply(was.copy(rig.world.get(`foot_${f.s}`)!).invert())).negate().add(ankle);
      bendLeg(bone(`thigh_${f.s}`), bone(`calf_${f.s}`), bone(`foot_${f.s}`), f.at, ankle.set(Math.sin(m.toeOut * DEG) * out * 0.8, 0, 1));
      turnTo(rig, `foot_${f.s}`, flat.copy(f.turn).multiply(was.copy(rig.world.get(`foot_${f.s}`)!).invert()));
      continue;
    }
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
