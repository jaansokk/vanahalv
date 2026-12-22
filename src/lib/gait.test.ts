// Checks a child's own idle and walk against the built body and clips in assets/elli/: the child
// of six, fuller, stands with her feet under her hips, flat on the ground and facing ahead, and
// walks at a child's cadence on a longer, lower step, with the grown Elli's clips left as they are.
import { readFileSync } from "node:fs";
import { AnimationClip, Group, Quaternion, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { FIGURES, figureOf, statureOf, type FigureId } from "./figure";
import { CHILD_CADENCE, CHILD_STEP, STANCE, STEPS_IN_LOOP, WALK, gaitClips, kitGait, poser, rigOf, type Rig } from "./gait";
import { CLIPS, SPEED, playbackRate } from "./locomotion";
import { applyReshape, reshape, reshapeClips, shapeOf, type Reshape } from "./reshape";
import { clipGroundSpeed } from "./rig";
import { paced, setBody } from "./traversal/body";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);

function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let body: Group;
let clips: AnimationClip[];
/** Every value of the kit's clips as they loaded, to see that nothing here changes them. */
let loaded: number[][][];

beforeAll(async () => {
  body = (await load("elli-body.glb")).scene;
  clips = (await load("elli-clips.glb")).animations;
  loaded = clips.map((clip) => clip.tracks.map((track) => Array.from(track.values)));
});

afterEach(() => setBody(1));

const SIX = "child-6";
const DEGREES = 180 / Math.PI;

/** A figure's plan and a spare body of hers to pose, with the kit's clips fitted to her and her own. */
function figure(id: FigureId, weight: "slight" | "fuller" = "fuller"): { plan: Reshape; rig: Rig; kit: AnimationClip[]; own: AnimationClip[] } {
  const plan = reshape(clone(body) as Group, figureOf(id).height, shapeOf(id, weight));
  return { plan, rig: rigOf(body, plan), kit: gaitClips(clips, plan, body, true), own: gaitClips(clips, plan, body, false) };
}

const named = (set: readonly AnimationClip[], name: string) => set.find((clip) => clip.name === name)!;

/** What a pose measures, in metres on the figure and in degrees. */
interface Pose {
  /** Her joints, by bone. */
  at(bone: string): Vector3;
  /** The lowest point of her body, skinned as the renderer would. */
  low(): number;
  /** How far a bone's turn is from the turn it rests in, about the upright axis and down from the level, as a point ahead of it goes. */
  yaw(bone: string): number;
  tip(bone: string): number;
  /** How far a bone is turned from how it rests in its parent. */
  bent(bone: string): number;
}

/** Each sample of a clip, posed on the rig and measured. */
function through<T>(rig: Rig, plan: Reshape, clip: AnimationClip, measure: (pose: Pose, time: number) => T, samples = 40): T[] {
  const pose = poser(clip, rig);
  let mesh!: SkinnedMesh;
  rig.model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  const v = new Vector3();
  const ahead = (bone: string) => new Vector3(0, 0, 1).applyQuaternion(rig.bones.get(bone)!.getWorldQuaternion(new Quaternion()).multiply(rig.world.get(bone)!.clone().invert()));
  const measures: Pose = {
    at: (bone) => rig.bones.get(bone)!.getWorldPosition(new Vector3()).multiplyScalar(plan.scale),
    low: () => {
      let low = Infinity;
      for (let i = 0; i < mesh.geometry.getAttribute("position").count; i++) low = Math.min(low, mesh.getVertexPosition(i, v).y);
      return low * plan.scale;
    },
    yaw: (bone) => Math.atan2(ahead(bone).x, ahead(bone).z) * DEGREES,
    tip: (bone) => -Math.asin(ahead(bone).y) * DEGREES,
    bent: (bone) => 2 * Math.acos(Math.min(1, Math.abs(rig.bones.get(bone)!.quaternion.dot(rig.local.get(bone)!)))) * DEGREES,
  };
  return Array.from({ length: samples }, (_, i) => {
    const time = (i / samples) * clip.duration;
    pose(time);
    return measure(measures, time);
  });
}

const least = (values: readonly number[]) => Math.min(...values);
const most = (values: readonly number[]) => Math.max(...values);
const SIDES = ["l", "r"] as const;

/** A knee's bend, and how far it stands ahead of the line from hip to ankle: behind it, the knee bends backwards. */
function knee(pose: Pose, side: string): { bend: number; ahead: number; reach: number } {
  const [hip, at, ankle] = ["thigh", "calf", "foot"].map((bone) => pose.at(`${bone}_${side}`)) as [Vector3, Vector3, Vector3];
  const line = ankle.clone().sub(hip);
  const along = at.clone().sub(hip).dot(line) / line.lengthSq();
  return {
    bend: at.clone().sub(hip).angleTo(ankle.clone().sub(at)) * DEGREES,
    ahead: at.z - (hip.z + line.z * along),
    reach: line.length() / (hip.distanceTo(at) + at.distanceTo(ankle)),
  };
}

/** An upper arm's swing ahead of straight down and its stand out from her side, and its elbow's bend. */
function arm(pose: Pose, side: string): { swing: number; out: number; elbow: number } {
  const [shoulder, elbow, wrist] = ["upperarm", "lowerarm", "hand"].map((bone) => pose.at(`${bone}_${side}`)) as [Vector3, Vector3, Vector3];
  const upper = elbow.clone().sub(shoulder).normalize();
  return {
    swing: Math.atan2(upper.z, -upper.y) * DEGREES,
    out: Math.asin(side === "l" ? upper.x : -upper.x) * DEGREES,
    elbow: upper.angleTo(wrist.clone().sub(elbow)) * DEGREES,
  };
}

/** How a walk plays at her walking pace: the speed the clip covers ground at on her, its steps a minute and her step. */
function walking(id: FigureId, plan: Reshape, clip: AnimationClip): { ground: number; cadence: number; step: number } {
  const probe = clone(body) as Group;
  applyReshape(probe, plan);
  const ground = clipGroundSpeed(probe, clip) * plan.scale;
  setBody(statureOf(id));
  const speed = paced(SPEED.walk);
  const cadence = (STEPS_IN_LOOP / clip.duration) * playbackRate(CLIPS.walk, speed, ground) * 60;
  setBody(1);
  return { ground, cadence, step: speed / (cadence / 60) };
}

describe("the child of six standing", () => {
  it("has her feet under her hips, side by side, where the kit sets them wide with one ahead", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const feet = (clip: AnimationClip) =>
      through(rig, plan, clip, (pose) => ({
        apart: pose.at("foot_l").x - pose.at("foot_r").x,
        hips: pose.at("thigh_l").x - pose.at("thigh_r").x,
        ahead: Math.abs(pose.at("foot_l").z - pose.at("foot_r").z),
      }));
    for (const stood of feet(named(kit, CLIPS.idle))) {
      expect(stood.apart / stood.hips).toBeGreaterThan(1.8);
      expect(stood.ahead).toBeGreaterThan(0.2);
    }
    for (const stood of feet(named(own, CLIPS.idle))) {
      expect(stood.apart / stood.hips).toBeGreaterThan(1);
      expect(stood.apart / stood.hips).toBeLessThan(1.25);
      expect(stood.apart / stood.hips).toBeCloseTo(STANCE.apart, 1);
      expect(stood.ahead).toBeLessThan(0.01);
    }
  });

  it("has her soles flat and her toes a little out", () => {
    const { plan, rig, own } = figure(SIX);
    for (const stood of through(rig, plan, named(own, CLIPS.idle), (pose) => ({ tips: SIDES.map((side) => pose.tip(`foot_${side}`)), out: [pose.yaw("foot_l"), -pose.yaw("foot_r")] }))) {
      for (const tip of stood.tips) expect(Math.abs(tip)).toBeLessThan(3);
      for (const out of stood.out) {
        expect(out).toBeGreaterThan(0);
        expect(out).toBeLessThan(12);
      }
    }
  });

  it("stands on the ground through the whole idle, where the kit sinks her toes", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const lows = through(rig, plan, named(own, CLIPS.idle), (pose) => pose.low());
    expect(Math.abs(least(lows))).toBeLessThan(0.01);
    expect(Math.abs(most(lows))).toBeLessThan(0.01);
    expect(least(through(rig, plan, named(kit, CLIPS.idle), (pose) => pose.low(), 8))).toBeLessThan(-0.02);
  });

  it("has knees a little bent, no nearer than her hips, and never bent backwards", () => {
    const { plan, rig, own } = figure(SIX);
    for (const stood of through(rig, plan, named(own, CLIPS.idle), (pose) => ({ knees: SIDES.map((side) => knee(pose, side)), apart: pose.at("calf_l").x - pose.at("calf_r").x, hips: pose.at("thigh_l").x - pose.at("thigh_r").x }))) {
      expect(stood.apart).toBeGreaterThanOrEqual(stood.hips);
      for (const k of stood.knees) {
        expect(k.bend).toBeGreaterThan(2);
        expect(k.bend).toBeLessThan(15);
        expect(k.ahead).toBeGreaterThan(0);
        expect(k.reach).toBeLessThan(1);
      }
    }
  });

  it("faces the way she stands, upright, with her head level, where the kit turns her hips and hunches", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const stance = (clip: AnimationClip) => through(rig, plan, clip, (pose) => ({ hips: pose.yaw("pelvis"), head: pose.yaw("Head"), chest: pose.tip("spine_03"), chin: pose.tip("Head") }), 12);
    for (const stood of stance(named(kit, CLIPS.idle))) {
      expect(Math.abs(stood.hips)).toBeGreaterThan(10);
      expect(stood.chest).toBeGreaterThan(20);
      expect(stood.chin).toBeGreaterThan(10);
    }
    for (const stood of stance(named(own, CLIPS.idle))) {
      expect(Math.abs(stood.hips)).toBeLessThan(1);
      expect(Math.abs(stood.head)).toBeLessThan(5);
      expect(stood.chest).toBeLessThan(13);
      expect(Math.abs(stood.chin)).toBeLessThan(6);
    }
  });

  it("has her arms nearer her sides, clear of her hips, and her hands open", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const arms = (clip: AnimationClip) =>
      through(
        rig,
        plan,
        clip,
        (pose) => ({
          arms: SIDES.map((side) => arm(pose, side)),
          clear: SIDES.map((side) => Math.abs(pose.at(`hand_${side}`).x - pose.at("pelvis").x) - Math.abs(pose.at(`thigh_${side}`).x - pose.at("pelvis").x)),
          fist: pose.bent("index_01_l"),
        }),
        12,
      );
    expect(most(arms(named(kit, CLIPS.idle)).map((stood) => stood.arms[0]!.out))).toBeGreaterThan(19);
    expect(least(arms(named(kit, CLIPS.idle)).map((stood) => stood.fist))).toBeGreaterThan(70);
    for (const stood of arms(named(own, CLIPS.idle))) {
      for (const a of stood.arms) {
        expect(a.out).toBeGreaterThan(5);
        expect(a.out).toBeLessThan(14);
        expect(a.elbow).toBeLessThan(30);
      }
      // Her wrists hang at least 5 cm outside her hip joints: clear of her hips and of a skirt on them.
      for (const clear of stood.clear) expect(clear).toBeGreaterThan(0.05);
      expect(stood.fist).toBeGreaterThan(20);
      expect(stood.fist).toBeLessThan(45);
    }
  });

  it("meets itself where the loop comes round", () => {
    const { own } = figure(SIX);
    for (const name of [CLIPS.idle, CLIPS.walk]) {
      for (const track of named(own, name).tracks) {
        const size = track.getValueSize();
        const first = Array.from(track.values.slice(0, size));
        const last = Array.from(track.values.slice(-size));
        // A turn and its negative are the same turn.
        const same = size === 4 && first[3]! * last[3]! < 0 ? last.map((value) => -value) : last;
        first.forEach((value, i) => expect(same[i]).toBeCloseTo(value, 2));
        expect(track.times[track.times.length - 1]).toBeCloseTo(named(own, name).duration, 5);
      }
    }
  });
});

describe("the child of six walking", () => {
  it("steps at a child's cadence on a longer step, where the kit's walk needs more steps", () => {
    const { plan, kit, own } = figure(SIX);
    const was = walking(SIX, plan, named(kit, CLIPS.walk));
    const now = walking(SIX, plan, named(own, CLIPS.walk));
    expect(was.cadence).toBeGreaterThan(155);
    expect(now.cadence).toBeGreaterThanOrEqual(CHILD_CADENCE[0]);
    expect(now.cadence).toBeLessThanOrEqual(CHILD_CADENCE[1]);
    const height = figureOf(SIX).height;
    expect(was.step / height).toBeLessThan(0.36);
    expect(now.step / height).toBeGreaterThanOrEqual(CHILD_STEP[0]);
    expect(now.step / height).toBeLessThanOrEqual(CHILD_STEP[1]);
  });

  it("covers ground faster in the clip by about her longer step, as the playback's probe measures it", () => {
    const { plan, kit, own } = figure(SIX);
    const was = walking(SIX, plan, named(kit, CLIPS.walk)).ground;
    const now = walking(SIX, plan, named(own, CLIPS.walk)).ground;
    expect(was).toBeGreaterThan(0.55);
    expect(now / was).toBeGreaterThan(1.08);
    expect(now / was).toBeLessThanOrEqual(WALK.step + 0.01);
  });

  it("swings her arms less, nearer her sides, with elbows a little bent and her hands open", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const arms = (clip: AnimationClip) => through(rig, plan, clip, (pose) => ({ arm: arm(pose, "l"), fist: pose.bent("index_01_r") }));
    const swing = (clip: AnimationClip) => most(arms(clip).map((a) => a.arm.swing)) - least(arms(clip).map((a) => a.arm.swing));
    expect(swing(named(kit, CLIPS.walk))).toBeGreaterThan(30);
    expect(swing(named(own, CLIPS.walk))).toBeGreaterThan(14);
    expect(swing(named(own, CLIPS.walk))).toBeLessThan(24);
    expect(most(arms(named(kit, CLIPS.walk)).map((a) => a.arm.out))).toBeGreaterThan(20);
    for (const { arm: a, fist } of arms(named(own, CLIPS.walk))) {
      expect(a.out).toBeLessThan(14);
      expect(a.elbow).toBeGreaterThan(10);
      expect(a.elbow).toBeLessThan(30);
      expect(fist).toBeLessThan(45);
    }
  });

  it("lifts her knees less, and never bends one backwards", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const knees = (clip: AnimationClip) => through(rig, plan, clip, (pose) => SIDES.map((side) => ({ ...knee(pose, side), ankle: pose.at(`foot_${side}`).y }))).flat();
    const was = knees(named(kit, CLIPS.walk));
    const now = knees(named(own, CLIPS.walk));
    expect(most(was.map((k) => k.bend))).toBeGreaterThan(85);
    expect(most(now.map((k) => k.bend))).toBeLessThan(70);
    expect(most(now.map((k) => k.bend))).toBeGreaterThan(50);
    // Her ankle rises about half as far in its swing.
    const rise = (all: typeof now) => most(all.map((k) => k.ankle)) - least(all.map((k) => k.ankle));
    expect(rise(now)).toBeLessThan(rise(was) * 0.65);
    for (const k of now) {
      expect(k.ahead).toBeGreaterThan(0);
      expect(k.reach).toBeLessThanOrEqual(WALK.reach + 1e-3);
    }
  });

  it("puts no foot further below the ground than the kit's walk does", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const was = least(through(rig, plan, named(kit, CLIPS.walk), (pose) => pose.low()));
    const now = least(through(rig, plan, named(own, CLIPS.walk), (pose) => pose.low()));
    expect(was).toBeLessThan(-0.02);
    // To within two millimetres, at her toes as they leave the ground.
    expect(now).toBeGreaterThan(was - 0.002);
  });

  it("dips her hips into her longer step, smoothly and by under 5 cm in all", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const hips = (clip: AnimationClip) => through(rig, plan, clip, (pose) => pose.at("pelvis").y);
    const now = hips(named(own, CLIPS.walk));
    expect(most(now) - least(now)).toBeLessThan(0.05);
    expect(most(now) - least(now)).toBeGreaterThanOrEqual(most(hips(named(kit, CLIPS.walk))) - least(hips(named(kit, CLIPS.walk))));
    // No sample of forty is more than 8 mm from the one before it.
    now.forEach((height, i) => expect(Math.abs(height - now[(i + 1) % now.length]!)).toBeLessThan(0.008));
  });

  it("walks more upright than the kit, looking ahead", () => {
    const { plan, rig, kit, own } = figure(SIX);
    const chest = (clip: AnimationClip) => through(rig, plan, clip, (pose) => pose.tip("spine_03"), 12);
    expect(least(chest(named(kit, CLIPS.walk)))).toBeGreaterThan(24);
    expect(most(chest(named(own, CLIPS.walk)))).toBeLessThan(17);
  });
});

describe("the clips a figure plays", () => {
  it("are the kit's own for the grown Elli, value for value, and nothing here changes the kit's", () => {
    const grown = reshape(clone(body) as Group, figureOf("adult").height, null);
    const played = gaitClips(clips, grown, body, false);
    played.forEach((clip, i) => expect(clip).toBe(clips[i]));
    for (const child of FIGURES.filter((f) => f.age !== null)) figure(child.id);
    expect(clips.map((clip) => clip.tracks.map((track) => Array.from(track.values)))).toEqual(loaded);
  });

  it("are the kit's for a child too with ?gait=kit, and always for her run and her jumps", () => {
    expect(kitGait("?level=figure-yard&gait=kit")).toBe(true);
    expect(kitGait("?level=figure-yard")).toBe(false);
    expect(kitGait("?gait=child")).toBe(false);
    const { plan, kit, own } = figure(SIX);
    const fitted = reshapeClips(clips, plan.hips);
    const values = (clip: AnimationClip) => clip.tracks.map((track) => [track.name, Array.from(track.values)]);
    for (const clip of fitted) {
      expect(values(named(kit, clip.name))).toEqual(values(clip));
      if (clip.name === CLIPS.idle || clip.name === CLIPS.walk) expect(values(named(own, clip.name))).not.toEqual(values(clip));
      else expect(values(named(own, clip.name))).toEqual(values(clip));
    }
  });

  it("keep every track of the kit's, by name, with nothing that is not a number", () => {
    const { own } = figure(SIX);
    for (const name of [CLIPS.idle, CLIPS.walk]) {
      const clip = named(own, name);
      expect(clip.tracks.map((track) => track.name).sort()).toEqual(named(clips, name).tracks.map((track) => track.name).sort());
      expect(clip.duration).toBe(named(clips, name).duration);
      for (const track of clip.tracks) expect(Array.from(track.values).every(Number.isFinite)).toBe(true);
    }
  });

  it("stand and walk the children of eight and ten and the slight six on the ground too", () => {
    for (const [id, weight] of [
      ["child-8", "fuller"],
      ["child-10", "fuller"],
      [SIX, "slight"],
    ] as const) {
      const { plan, rig, own } = figure(id, weight);
      expect(Math.abs(least(through(rig, plan, named(own, CLIPS.idle), (pose) => pose.low(), 6)))).toBeLessThan(0.01);
      expect(Math.abs(least(through(rig, plan, named(own, CLIPS.walk), (pose) => pose.low(), 20)))).toBeLessThan(0.05);
      const ground = walking(id, plan, named(own, CLIPS.walk)).ground;
      expect(ground).toBeGreaterThan(0.6);
      expect(ground).toBeLessThan(1);
    }
  });
});
