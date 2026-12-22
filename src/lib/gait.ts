// A child's own way of standing and moving, as a trial of the character's design (./figure.ts).
// The clips are a grown hero's: the idle stands with feet wide and one ahead, turned at the hips,
// hunched, arms held out and fists clenched, the walk lifts its knees high, on short steps, with
// the arms held out from the body, the run is bent far forward behind clenched fists, on long
// strides, and the jumps throw the arms straight out over a folded back. On a child of six the first
// reads as a threat, the second as a march and the others as a grown athlete.
// Here they are changed as data when a reshaped child's clips are prepared: each is sampled on a
// spare copy of her body, posed again there, and written back as new tracks. Every clip of the
// grown Elli stays the kit's. A child's own mesh (./childMesh.ts) keeps the kit's clips too: it is
// loaded in another pose, which this would have to measure from. `?gait=kit` plays the kit's clips
// on a reshaped child, to compare. Pure three.js, so it can be tested without a renderer. The
// numbers are Claude's, for Jaan to judge.

import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type Bone, type KeyframeTrack, type Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { CLIPS } from "./locomotion";
import { aimLimb, bendLeg } from "./pose";
import { applyReshape, reshapeClips, type Reshape } from "./reshape";
import { bonesByName } from "./rig";

const DEGREES = Math.PI / 180;

/**
 * How children of five to seven walk when they walk freely, which a child's walk is tuned towards
 * and tested against: about 135 to 150 steps a minute at about 1.1 m/s, on a step of 40 to 43 per
 * cent of their height. A grown walker takes about 115 to 120 steps a minute.
 */
export const CHILD_CADENCE: readonly [number, number] = [135, 150];
export const CHILD_STEP: readonly [number, number] = [0.4, 0.43];
/** A walk's loop is one stride: a step of each foot. */
export const STEPS_IN_LOOP = 2;

/** How a child stands, as trial values. */
export const STANCE = {
  /** How far apart her ankles are, as a share of the distance between her hip joints: a little more than under them. */
  apart: 1.2,
  /** How far each foot points out from straight ahead, in radians. */
  toeOut: 7 * DEGREES,
  /** How far her legs reach when she stands at her tallest, as a share of their length: a little short of straight, so her knees are not locked. */
  reach: 0.999,
  /** How much of the kit's rise and fall of her hips she keeps as she breathes: on nearly straight legs all of it would pump her knees. */
  breath: 0.4,
  /** How much of the kit's bend forward at her chest she is lifted out of: the kit hunches, chin down. */
  upright: 0.85,
  /** How much of her neck's lean forward she is lifted out of, so her head stands over her shoulders. */
  neck: 0.5,
  /** How far down she looks, in radians: a little, as a child does who watches where she stands. */
  chin: 3 * DEGREES,
  /** How far her upper arms hang out from straight down, in radians, and how much of the way there they come from the kit's pose. */
  armOut: 9 * DEGREES,
  arms: 0.75,
  /** How much of the kit's bend her elbows keep. */
  elbows: 0.6,
};

/** How a child walks or runs, each a share of the kit's own. */
interface Going {
  /** Her step's length, and the share of what it gains that reaches ahead of her. */
  step: number;
  ahead: number;
  /** How high her foot lifts in its swing, and with it how far her knee bends. */
  lift: number;
  /** How far a leg may reach, as a share of its length, as in the kit's walk: her hips come down to keep a longer step within it. */
  reach: number;
  /** How much of the kit's pointing of her toes a foot in the air gives up, towards square to her shin. */
  ankle: number;
  /** How high the ball of a foot is, as a share of the foot's length, by the time the foot counts as in the air. */
  aloft: number;
  /** How much of the kit's bend forward at her chest, and then of her neck's, she is lifted out of. */
  upright: number;
  neck: number;
  /** How far down she looks, in radians. */
  chin: number;
  /** How much of the lean from side to side is taken out of her chest, her neck and her head. */
  level: number;
  /** How much of her chest's turn from side to side with each step is taken out of it. */
  twist: number;
  /** Her arms' swing at the shoulder, and how much of the kit's bend her elbows keep. */
  swing: number;
  elbows: number;
  /** How far her upper arms hang out from straight down, in radians, and how much of the way there they come from the kit's pose. */
  armOut: number;
  arms: number;
}

/** How a child walks, as trial values: a longer step than the kit's, so that her pace needs fewer, and a lower one. */
export const WALK: Going = {
  step: 1.18,
  ahead: 0.62,
  lift: 0.35,
  reach: 0.996,
  ankle: 0.5,
  aloft: 0.25,
  upright: 0.5,
  neck: 0.4,
  chin: 3 * DEGREES,
  level: 0,
  twist: 0,
  swing: 0.6,
  elbows: 0.55,
  armOut: 8 * DEGREES,
  arms: 0.7,
};

/**
 * How a child runs, as trial values: nearly upright, on shorter and quicker steps than the kit's
 * long stride, her heels not kicked up behind her, her arms loose and her hands open.
 */
export const RUN: Going = {
  step: 0.86,
  ahead: 0.5,
  lift: 0.62,
  reach: 0.996,
  ankle: 0.4,
  aloft: 0.25,
  upright: 0.66,
  neck: 0.5,
  chin: 4 * DEGREES,
  level: 0.75,
  twist: 0.4,
  swing: 0.6,
  elbows: 0.8,
  armOut: 14 * DEGREES,
  arms: 0.75,
};

/** How a child jumps and lands, as trial values: the kit's legs under a straighter back, her arms half way down from where it throws them. */
export const JUMP = {
  upright: 0.5,
  neck: 0.5,
  /** How far down she looks, in radians, and how much of the way there her head comes from the kit's. */
  chin: 8 * DEGREES,
  look: 0.75,
  /** How far her upper arms stand out from straight down, in radians, and how much of the way there they come. */
  armOut: 24 * DEGREES,
  arms: 0.55,
  elbows: 0.8,
};

/** How far her fingers open, from the kit's fist to the flat hand the body rests in: a hand at ease, in every clip. */
export const FINGERS_OPEN = 0.6;

/** How far behind her ankle her heel touches the ground, as a share of the length from her ankle to the ball of her foot. */
const HEEL_BACK = 0.35;

/** How many samples either side of a moment her hips' dip into a long step is spread over. */
const DIP = 3;

/** Samples of a clip in a second, as the kit's own clips are sampled. */
const RATE = 30;

const SIDES = ["l", "r"] as const;
const FINGERS = SIDES.flatMap((side) => ["index", "middle", "pinky", "ring", "thumb"].flatMap((finger) => ["01", "02", "03"].map((n) => `${finger}_${n}_${side}`)));
const LEGS = SIDES.flatMap((side) => ["thigh", "calf", "foot", "ball"].map((bone) => `${bone}_${side}`));
const ARMS = SIDES.flatMap((side) => ["upperarm", "lowerarm"].map((bone) => `${bone}_${side}`));

/** The bones her carriage is in: her chest, which her neck and her arms hang from, her neck, and her head. */
const CHEST = "spine_03";
const NECK = "neck_01";
const HEAD = "Head";

const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);
const ACROSS = new Vector3(1, 0, 0);

/** Whether the page's address asks for the kit's own clips on a child, `?gait=kit`, to compare her gait with. */
export function kitGait(search: string): boolean {
  return new URLSearchParams(search).get("gait") === "kit";
}

const KIT = typeof window !== "undefined" && kitGait(window.location.search);

/**
 * A figure's clips: the kit's with her hips at the height her legs reach from (./reshape.ts), and
 * for a reshaped child her own of each. `body` is the grown body as it loaded, which a copy
 * is taken from and reshaped by `plan` to measure her on. The grown Elli's clips are the kit's,
 * untouched, and so are a child's with `kit`.
 */
export function gaitClips(clips: readonly AnimationClip[], plan: Reshape, body: Object3D, kit = KIT): AnimationClip[] {
  const fitted = reshapeClips(clips, plan.hips);
  if (kit || plan.bones.size === 0) return fitted;
  const rig = rigOf(body, plan);
  return fitted.map((clip) => {
    switch (clip.name) {
      case CLIPS.idle:
        return calmIdle(clip, rig);
      case CLIPS.walk:
        return soften(clip, rig, WALK);
      case CLIPS.run:
        return soften(clip, rig, RUN);
      case CLIPS.jumpStart:
      case CLIPS.jumpLoop:
      case CLIPS.jumpLand:
        return easeJump(clip, rig);
      default:
        return clip;
    }
  });
}

/** A spare copy of her body to pose and measure, with what it rests as. The model stands at the world's origin, unscaled, so its own frame is the world's. */
export interface Rig {
  model: Object3D;
  bones: Map<string, Bone>;
  /** Each bone's own turn at rest, and its turn in the model at rest. */
  local: Map<string, Quaternion>;
  world: Map<string, Quaternion>;
  /** Where each joint is at rest, in the model. */
  place: Map<string, Vector3>;
}

/** A copy of `body` reshaped by `plan`, at rest, to pose and measure. */
export function rigOf(body: Object3D, plan: Reshape): Rig {
  const model = clone(body);
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  model.scale.set(1, 1, 1);
  applyReshape(model, plan);
  model.updateMatrixWorld(true);
  const bones = bonesByName(model);
  const local = new Map<string, Quaternion>();
  const world = new Map<string, Quaternion>();
  const place = new Map<string, Vector3>();
  for (const [name, bone] of bones) {
    local.set(name, bone.quaternion.clone());
    world.set(name, bone.getWorldQuaternion(new Quaternion()));
    place.set(name, bone.getWorldPosition(new Vector3()));
  }
  return { model, bones, local, world, place };
}

/** What poses the rig as `clip` has it at a time: each track's own value there, laid on its bone. */
export function poser(clip: AnimationClip, rig: Rig): (time: number) => void {
  const parts = clip.tracks.flatMap((track) => {
    const [name, property] = track.name.split(".");
    const bone = name ? rig.bones.get(name) : undefined;
    if (!bone || (property !== "quaternion" && property !== "position")) return [];
    return [{ bone, property, at: track.createInterpolant() }];
  });
  return (time) => {
    for (const part of parts) {
      const value = part.at.evaluate(time) as ArrayLike<number>;
      if (part.property === "quaternion") part.bone.quaternion.fromArray(value);
      else part.bone.position.fromArray(value);
    }
    rig.model.updateMatrixWorld(true);
  };
}

/** The times a clip is sampled at: evenly, from its start to its end, where a loop meets itself. */
function sampleTimes(clip: AnimationClip): number[] {
  const count = Math.max(2, Math.round(clip.duration * RATE));
  return Array.from({ length: count + 1 }, (_, i) => (i === count ? clip.duration : (i / count) * clip.duration));
}

/**
 * A copy of `clip` with the tracks of the bones in `names`, and her hips' place, sampled anew: at
 * each time the rig is posed as the clip has it, `pose` changes that pose, and what the bones then
 * hold is written down. Every other track is the clip's own.
 */
function bake(clip: AnimationClip, rig: Rig, names: readonly string[], pose: (time: number, sample: number) => void): AnimationClip {
  const times = sampleTimes(clip);
  const asClip = poser(clip, rig);
  const turns = new Map(names.map((name) => [name, new Float32Array(times.length * 4)]));
  const hips = new Float32Array(times.length * 3);
  times.forEach((time, i) => {
    asClip(time);
    pose(time, i);
    for (const [name, values] of turns) rig.bones.get(name)?.quaternion.toArray(values, i * 4);
    rig.bones.get("pelvis")?.position.toArray(hips, i * 3);
  });
  const copy = clip.clone();
  const made = new Map<string, KeyframeTrack>([["pelvis.position", new VectorKeyframeTrack("pelvis.position", times, hips)]]);
  for (const [name, values] of turns) if (rig.bones.has(name)) made.set(`${name}.quaternion`, new QuaternionKeyframeTrack(`${name}.quaternion`, times, values));
  copy.tracks = copy.tracks.map((track) => {
    const mine = made.get(track.name);
    made.delete(track.name);
    return mine ?? track;
  });
  copy.tracks.push(...made.values());
  return copy;
}

const q = new Quaternion();
const parentQ = new Quaternion();
const v = new Vector3();
const from = new Vector3();
const to = new Vector3();
const axis = new Vector3();

/** Gives a bone a turn in the model, whatever its parent's. */
function turnTo(bone: Object3D, world: Quaternion): void {
  if (!bone.parent) return;
  bone.parent.getWorldQuaternion(parentQ).invert();
  bone.quaternion.copy(parentQ.multiply(world));
  bone.updateWorldMatrix(false, true);
}

/** 0 below `a`, 1 above `b`, and smoothly between. */
function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Raises her hips by `rise` in the model, whatever frame they are placed in. */
function raise(pelvis: Object3D, rise: number): void {
  if (!pelvis.parent || rise === 0) return;
  pelvis.position.add(v.set(0, rise, 0).applyQuaternion(pelvis.parent.getWorldQuaternion(parentQ).invert()));
  pelvis.updateWorldMatrix(false, true);
}

/** How far a hip joint is above where a leg of `reach` would hold it over `ankle`: more than nothing is out of reach. */
function over(hip: Vector3, ankle: Vector3, reach: number): number {
  return hip.y - ankle.y - Math.sqrt(Math.max(0, reach * reach - (hip.x - ankle.x) ** 2 - (hip.z - ankle.z) ** 2));
}

/** The part of a turn that goes about the upright axis: her facing, apart from any lean. */
function facing(turn: Quaternion, out = new Quaternion()): Quaternion {
  out.set(0, turn.y, 0, turn.w);
  return out.lengthSq() < 1e-12 ? out.identity() : out.normalize();
}

/**
 * Lifts a bone out of a share of its bend forward: `ease` of how far it tips down from how it
 * rests, with its facing and any lean to a side kept. What hangs from it comes up with it.
 */
function straighten(rig: Rig, name: string, ease: number): void {
  const bone = rig.bones.get(name);
  const rest = rig.world.get(name);
  if (!bone || !rest) return;
  const world = bone.getWorldQuaternion(new Quaternion());
  to.copy(AHEAD).applyQuaternion(q.copy(world).multiply(parentQ.copy(rest).invert()));
  const down = -Math.asin(Math.max(-1, Math.min(1, to.y)));
  if (down <= 0) return;
  turnTo(bone, q.setFromAxisAngle(axis.crossVectors(to, UP).normalize(), down * ease).multiply(world));
}

/** Tips a bone to look `down` from the level, in radians, `ease` of the way, with its facing kept: her head, however her back is bent under it. */
function gaze(rig: Rig, name: string, down: number, ease = 1): void {
  const bone = rig.bones.get(name);
  const rest = rig.world.get(name);
  if (!bone || !rest) return;
  const world = bone.getWorldQuaternion(new Quaternion());
  to.copy(AHEAD).applyQuaternion(q.copy(world).multiply(parentQ.copy(rest).invert()));
  const tipped = -Math.asin(Math.max(-1, Math.min(1, to.y)));
  turnTo(bone, q.setFromAxisAngle(axis.crossVectors(to, UP).normalize(), (tipped - down) * ease).multiply(world));
}

/** Takes `ease` of a bone's lean to one side out of it, with where it faces kept. */
function steady(rig: Rig, name: string, ease: number): void {
  const bone = rig.bones.get(name);
  const rest = rig.world.get(name);
  if (!bone || !rest || ease === 0) return;
  const world = bone.getWorldQuaternion(new Quaternion());
  const turned = q.copy(world).multiply(parentQ.copy(rest).invert());
  axis.copy(AHEAD).applyQuaternion(turned);
  const lean = Math.asin(Math.max(-1, Math.min(1, to.copy(ACROSS).applyQuaternion(turned).y)));
  turnTo(bone, q.setFromAxisAngle(axis, -lean * ease).multiply(world));
}

/** Turns a bone `ease` of the way from where it faces to straight ahead. */
function untwist(rig: Rig, name: string, ease: number): void {
  const bone = rig.bones.get(name);
  const rest = rig.world.get(name);
  if (!bone || !rest || ease === 0) return;
  const world = bone.getWorldQuaternion(new Quaternion());
  axis.copy(AHEAD).applyQuaternion(q.copy(world).multiply(parentQ.copy(rest).invert()));
  turnTo(bone, q.setFromAxisAngle(UP, -Math.atan2(axis.x, axis.z) * ease).multiply(world));
}

/** What a carriage is made of, as shares and angles. */
interface Carriage {
  upright: number;
  neck: number;
  chin: number;
  look?: number;
  level?: number;
  twist?: number;
}

/**
 * How she carries herself: her chest lifted out of the kit's hunch, her neck brought back over it,
 * and her head looking ahead. Taking the bend out of a twisted back leaves the twist as a lean to
 * one side, so `level` of that comes out too, and `twist` of her chest's turn from side to side.
 */
function carry(rig: Rig, how: Carriage): void {
  straighten(rig, CHEST, how.upright);
  untwist(rig, CHEST, how.twist ?? 0);
  steady(rig, CHEST, how.level ?? 0);
  straighten(rig, NECK, how.neck);
  steady(rig, NECK, how.level ?? 0);
  gaze(rig, HEAD, how.chin, how.look);
  steady(rig, HEAD, how.level ?? 0);
}

/** The direction from one joint to the next, in the model. */
function along(a: Object3D, b: Object3D, out: Vector3): Vector3 {
  return out.copy(b.getWorldPosition(v)).sub(a.getWorldPosition(from)).normalize();
}

/** Brings an upper arm `amount` of the way to hanging `out` from straight down at her side. */
function lowerArm(rig: Rig, side: string, out: number, amount: number): void {
  const [upper, lower] = [rig.bones.get(`upperarm_${side}`), rig.bones.get(`lowerarm_${side}`)];
  if (!upper || !lower) return;
  const kit = along(upper, lower, new Vector3());
  const hang = armDirection(0, out, side, new Vector3());
  const angle = kit.angleTo(hang);
  if (angle > 1e-4) aimLimb(upper, lower, kit.applyAxisAngle(axis.crossVectors(kit, hang).normalize(), angle * amount));
}

/** Opens her fingers part of the way from the pose they are in to the flat hand they rest as. */
function openFingers(rig: Rig, amount: number): void {
  for (const name of FINGERS) {
    const rest = rig.local.get(name);
    if (rest) rig.bones.get(name)?.quaternion.slerp(rest, amount);
  }
}

/**
 * Brings an elbow part of the way to straight: the forearm keeps `keep` of its angle to the upper
 * arm, bent the same way.
 */
function easeElbow(rig: Rig, side: string, keep: number): void {
  const [upper, lower, hand] = ["upperarm", "lowerarm", "hand"].map((bone) => rig.bones.get(`${bone}_${side}`));
  if (!upper || !lower || !hand) return;
  const arm = along(upper, lower, new Vector3());
  const fore = along(lower, hand, to);
  const bend = arm.angleTo(fore);
  if (bend < 1e-4) return;
  axis.crossVectors(arm, fore).normalize();
  aimLimb(lower, hand, arm.applyAxisAngle(axis, bend * keep));
}

/**
 * Where an upper arm points, as two angles: how far it swings ahead of straight down, and how far
 * it stands out from her side. And the direction two such angles give, for her left or right arm.
 */
function armAngles(dir: Vector3, side: string): { swing: number; out: number } {
  const outward = side === "l" ? dir.x : -dir.x;
  return { swing: Math.atan2(dir.z, -dir.y), out: Math.asin(Math.max(-1, Math.min(1, outward))) };
}
function armDirection(swing: number, out: number, side: string, to: Vector3): Vector3 {
  const outward = Math.sin(out);
  return to.set(side === "l" ? outward : -outward, -Math.cos(out) * Math.cos(swing), Math.cos(out) * Math.sin(swing));
}

/**
 * A child's idle from the kit's. She faces the way she stands, without the turn at the hips that
 * set one foot ahead, and her head looks where it did. Her feet stand side by side a little wider
 * than her hip joints, flat, toes a little out, and her hips rise to where nearly straight legs hold
 * them, the kit's small sway and breath kept. Her chest and her head come up out of most of the
 * kit's hunch. Her arms hang nearer her sides with easier elbows, and her fists open.
 */
export function calmIdle(clip: AnimationClip, rig: Rig): AnimationClip {
  const bone = (name: string) => rig.bones.get(name);
  const [pelvis, head] = [bone("pelvis"), bone("Head")];
  const legs = SIDES.flatMap((side) => {
    const [thigh, calf, foot, ball] = ["thigh", "calf", "foot", "ball"].map((part) => bone(`${part}_${side}`));
    const [hipAt, ankleAt] = [rig.place.get(`thigh_${side}`), rig.place.get(`foot_${side}`)];
    const flat = rig.world.get(`foot_${side}`);
    return thigh && calf && foot && ball && hipAt && ankleAt && flat ? [{ side, thigh, calf, foot, ball, hipAt, ankleAt, flat }] : [];
  });
  if (!pelvis || !head || legs.length !== 2 || !pelvis.parent) return clip;
  const [left, right] = [legs[0]!, legs[1]!];
  const hipsApart = Math.abs(left.hipAt.x - right.hipAt.x);
  const length = (leg: (typeof legs)[number]) => leg.hipAt.distanceTo(rig.place.get(`calf_${leg.side}`)!) + rig.place.get(`calf_${leg.side}`)!.distanceTo(leg.ankleAt);
  const headWas = new Quaternion();
  const rest = rig.world.get("pelvis")!;

  // Faces her the way she stands, with her head left looking where it did, stills most of her
  // hips' rise and fall about `level`, and lifts her chest, and her head with it.
  let level: number | null = null;
  const stand = () => {
    head.getWorldQuaternion(headWas);
    pelvis.getWorldQuaternion(q);
    const turned = facing(q.clone().multiply(rest.clone().invert()));
    turnTo(pelvis, turned.invert().multiply(q));
    if (level !== null) raise(pelvis, (level - pelvis.getWorldPosition(v).y) * (1 - STANCE.breath));
    turnTo(head, headWas);
    carry(rig, STANCE);
  };

  // First through the clip as she will stand: where her hips are on the whole.
  const times = sampleTimes(clip);
  const asClip = poser(clip, rig);
  const middle = new Vector3();
  const hip = new Vector3();
  let height = 0;
  for (const time of times) {
    asClip(time);
    stand();
    height += pelvis.getWorldPosition(v).y / times.length;
    for (const leg of legs) middle.addScaledVector(leg.thigh.getWorldPosition(hip), 1 / (legs.length * times.length));
  }
  level = height;
  // Each ankle: to its side of her middle, as far behind her hip joint as it rests, on the ground.
  const ankle = (leg: (typeof legs)[number]) => new Vector3(middle.x + (leg.side === "l" ? 0.5 : -0.5) * hipsApart * STANCE.apart, leg.ankleAt.y, middle.z + leg.ankleAt.z - leg.hipAt.z);
  // Then how far her hips can rise before a leg is at its reach.
  let rise = Infinity;
  for (const time of times) {
    asClip(time);
    stand();
    for (const leg of legs) rise = Math.min(rise, -over(leg.thigh.getWorldPosition(hip), ankle(leg), length(leg) * STANCE.reach));
  }

  return bake(clip, rig, ["pelvis", CHEST, NECK, HEAD, ...LEGS, ...ARMS, ...FINGERS], () => {
    stand();
    raise(pelvis, rise);
    for (const leg of legs) {
      bendLeg(leg.thigh, leg.calf, leg.foot, ankle(leg), AHEAD);
      const out = q.setFromAxisAngle(UP, leg.side === "l" ? STANCE.toeOut : -STANCE.toeOut);
      turnTo(leg.foot, out.multiply(leg.flat));
      leg.ball.quaternion.copy(rig.local.get(`ball_${leg.side}`)!);
    }
    for (const side of SIDES) {
      lowerArm(rig, side, STANCE.armOut, STANCE.arms);
      easeElbow(rig, side, STANCE.elbows);
    }
    openFingers(rig, FINGERS_OPEN);
  });
}

/**
 * A child's walk or run from the kit's, by the shares in `how`. Each foot keeps its path under her
 * hips but reaches further or less far, so her pace needs fewer steps or more, and lifts less once
 * it has left the ground, so her knees bend less. While a foot is on the ground it keeps the turn
 * the kit gives it, flat or rolling onto its toes; in the air it hangs from her shin instead, its
 * toes pointed less than the kit points them, and no part of it goes lower than the kit puts it. Her
 * hips come down by what keeps a longer step within her legs' reach. Her chest and her neck come up
 * out of the kit's hunch, her head looks ahead, her arms swing less, nearer her sides, with easier
 * elbows, and her fists open.
 */
export function soften(clip: AnimationClip, rig: Rig, how: Going): AnimationClip {
  const bone = (name: string) => rig.bones.get(name);
  const legs = SIDES.flatMap((side) => {
    const [thigh, calf, foot, ball, toe] = ["thigh", "calf", "foot", "ball", "ball_leaf"].map((part) => bone(`${part}_${side}`));
    const [hipAt, kneeAt, ankleAt, ballAt] = ["thigh", "calf", "foot", "ball"].map((part) => rig.place.get(`${part}_${side}`));
    if (!thigh || !calf || !foot || !ball || !toe || !hipAt || !kneeAt || !ankleAt || !ballAt) return [];
    const length = hipAt.distanceTo(kneeAt) + kneeAt.distanceTo(ankleAt);
    const sole = ankleAt.distanceTo(ballAt);
    // Her heel has no bone: a point of her foot, on the ground behind her ankle as she rests.
    const flat = rig.world.get(`foot_${side}`)!;
    const heel = new Vector3(0, ballAt.y - ankleAt.y, -HEEL_BACK * sole).applyQuaternion(flat.clone().invert());
    return [{ side, thigh, calf, foot, ball, toe, flat, length, sole, heel, low: Infinity, heelLow: Infinity, toeLow: Infinity, back: Infinity, ahead: -Infinity, to: new Vector3(), was: 0, aloft: 0 }];
  });
  const arms = SIDES.flatMap((side) => {
    const [upper, lower] = [bone(`upperarm_${side}`), bone(`lowerarm_${side}`)];
    return upper && lower ? [{ side, upper, lower, swing: 0, out: 0 }] : [];
  });

  /** How high her heel is, as the foot is posed. */
  const heelHeight = (leg: (typeof legs)[number]) => leg.foot.getWorldPosition(at).y + v.copy(leg.heel).applyQuaternion(leg.foot.getWorldQuaternion(q)).y;

  // First through the kit's clip: how low the heel, the ball and the toes of each foot go and how far each ankle, and where each arm hangs on the whole.
  const times = sampleTimes(clip);
  const asClip = poser(clip, rig);
  const at = new Vector3();
  const dir = new Vector3();
  for (const time of times.slice(1)) {
    asClip(time);
    carry(rig, how);
    for (const leg of legs) {
      leg.low = Math.min(leg.low, leg.ball.getWorldPosition(at).y);
      leg.heelLow = Math.min(leg.heelLow, heelHeight(leg));
      leg.toeLow = Math.min(leg.toeLow, leg.toe.getWorldPosition(at).y);
      leg.foot.getWorldPosition(at);
      leg.back = Math.min(leg.back, at.z);
      leg.ahead = Math.max(leg.ahead, at.z);
    }
    for (const arm of arms) {
      const angles = armAngles(along(arm.upper, arm.lower, dir), arm.side);
      arm.swing += angles.swing / (times.length - 1);
      arm.out += angles.out / (times.length - 1);
    }
  }
  // A longer step reaches further ahead of her more than behind her: the kit trails its
  // legs, each foot landing nearly under her. Both feet step about the one place, so each steps as far.
  const about = legs.reduce((sum, leg) => sum + leg.back + (leg.ahead - leg.back) * (1 - how.ahead), 0) / Math.max(1, legs.length);

  const pelvis = bone("pelvis");
  const footWas = new Quaternion();
  const tipped = new Quaternion();
  const hung = new Quaternion();
  const hip = new Vector3();
  /**
   * Where each ankle goes, from the kit's pose: lower by a share of how high its foot is off the
   * ground, by its heel or the ball of it, whichever is lower, and further from under her. Gives how
   * far her hips would have to come down to keep the ankle of a foot on the ground within reach.
   */
  const aim = (): number => {
    let down = 0;
    for (const leg of legs) {
      const lifted = Math.max(0, Math.min(leg.ball.getWorldPosition(at).y - leg.low, heelHeight(leg) - leg.heelLow));
      leg.aloft = smooth(0, leg.sole * how.aloft, lifted);
      leg.foot.getWorldPosition(at);
      leg.was = at.y;
      leg.to.set(at.x, at.y - lifted * (1 - how.lift), about + (at.z - about) * how.step);
      // Only a foot on the ground asks her hips down: one in the air is drawn in to within reach instead.
      down = Math.max(down, over(leg.thigh.getWorldPosition(hip), leg.to, leg.length * how.reach) * (1 - leg.aloft));
    }
    return down;
  };

  // Then through it as she will go: how far her hips must come down at each moment. Each is
  // spread over the moments around it, so her hips dip into a long step and out of it, not all at once.
  const needs = times.slice(1).map((time) => {
    asClip(time);
    carry(rig, how);
    return aim();
  });
  const around = (values: readonly number[], i: number) => Array.from({ length: 2 * DIP + 1 }, (_, k) => values[(i + k - DIP + values.length * DIP) % values.length]!);
  const most = needs.map((_, i) => Math.max(...around(needs, i)));
  const dips = most.map((_, i) => around(most, i).reduce((sum, dip) => sum + dip, 0) / (2 * DIP + 1));

  return bake(clip, rig, [CHEST, NECK, HEAD, ...LEGS, ...ARMS, ...FINGERS], (_, sample) => {
    carry(rig, how);
    aim();
    // The clip's first sample is its last: the loop meets itself there.
    if (pelvis) raise(pelvis, -dips[(sample + dips.length - 1) % dips.length]!);
    for (const leg of legs) {
      // Her foot's turn on the ground, the kit's, and in the air, where it hangs from her shin with its toes pointed less.
      leg.foot.getWorldQuaternion(footWas);
      hung.copy(leg.foot.quaternion).slerp(rig.local.get(`foot_${leg.side}`)!, how.ankle);
      // An ankle still out of reach, as a foot in the air can be, comes up towards where the kit has it, and then in.
      leg.to.y = Math.max(leg.to.y, Math.min(leg.was, leg.to.y + over(leg.thigh.getWorldPosition(hip), leg.to, leg.length * how.reach)));
      const far = leg.to.sub(hip).length() / (leg.length * how.reach);
      leg.to.divideScalar(Math.max(1, far)).add(hip);
      const place = () => {
        bendLeg(leg.thigh, leg.calf, leg.foot, leg.to, AHEAD);
        turnTo(leg.foot, tipped.copy(footWas).slerp(leg.calf.getWorldQuaternion(q).multiply(hung), leg.aloft));
      };
      place();
      // No part of her foot goes lower than the kit ever puts it: her ankle comes up by what one would.
      const under = Math.max(leg.toeLow - leg.toe.getWorldPosition(at).y, leg.low - leg.ball.getWorldPosition(at).y, leg.heelLow - heelHeight(leg));
      if (under > 0) {
        leg.to.y += under;
        place();
      }
    }
    for (const arm of arms) {
      const kit = armAngles(along(arm.upper, arm.lower, dir), arm.side);
      const swing = arm.swing * (1 - how.arms) + (kit.swing - arm.swing) * how.swing;
      const out = how.armOut + (kit.out - how.armOut) * (1 - how.arms);
      aimLimb(arm.upper, arm.lower, armDirection(swing, out, arm.side, to));
      easeElbow(rig, arm.side, how.elbows);
    }
    openFingers(rig, FINGERS_OPEN);
  });
}

/** A child's jump from the kit's: its legs and its timing, under a straighter back, with her head up, her arms lower and her fists open. */
export function easeJump(clip: AnimationClip, rig: Rig): AnimationClip {
  return bake(clip, rig, [CHEST, NECK, HEAD, ...ARMS, ...FINGERS], () => {
    carry(rig, JUMP);
    for (const side of SIDES) {
      lowerArm(rig, side, JUMP.armOut, JUMP.arms);
      easeElbow(rig, side, JUMP.elbows);
    }
    openFingers(rig, FINGERS_OPEN);
  });
}
