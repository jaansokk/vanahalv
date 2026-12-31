// How Elli goes over ice, laid on her own bones: gliding on both feet with her arms out, and walking on
// steps drawn in under her.
import { readFileSync } from "node:fs";
import { Group, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHILD } from "./figure";
import { gaitClips, poser, rigOf, type Rig } from "./gait";
import { GLIDE_POSE, bodyGliding, shortSteps } from "./icePose";
import { CLIPS } from "./locomotion";
import { reshape, shapeOf } from "./reshape";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);
function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let rig: Rig;
let stand: (seconds: number) => void;
let walk: (seconds: number) => void;
let lasts = 1;
const parent = new Group();
const AHEAD = new Vector3(0, 0, 1);
const FOOTING = { feet: { x: 0, y: 0, z: 0 }, ahead: AHEAD, across: new Vector3(1, 0, 0) };

beforeAll(async () => {
  const figure = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(figure) as Group, CHILD.height, shapeOf("child", "fuller"));
  rig = rigOf(figure, plan);
  rig.model.scale.setScalar(plan.scale);
  parent.add(rig.model);
  const all = gaitClips(clips, plan, figure, false);
  stand = poser(all.find((c) => c.name === CLIPS.idle)!, rig);
  const steps = all.find((c) => c.name === CLIPS.walk)!;
  lasts = steps.duration;
  walk = poser(steps, rig);
});

const at = (bone: string) => rig.bones.get(bone)!.getWorldPosition(new Vector3());
function still() {
  rig.model.position.set(0, 0, 0);
  stand(0);
  parent.updateMatrixWorld(true);
}
function glide(time = 0, weight = 1) {
  still();
  bodyGliding(rig.model, rig.bones, FOOTING, time, weight);
  parent.updateMatrixWorld(true);
}

describe("gliding over ice", () => {
  it("has one boot ahead of the other, both soles on the ice, at every moment", () => {
    for (let time = 0; time < 2; time += 0.13) {
      glide(time);
      expect(at("foot_l").z - at("foot_r").z).toBeGreaterThan(0.22);
      for (const side of ["l", "r"]) {
        expect(at(`ball_${side}`).y).toBeGreaterThan(-0.005);
        expect(at(`ball_${side}`).y).toBeLessThan(0.05);
        expect(at(`foot_${side}`).y).toBeLessThan(0.1);
      }
    }
  });

  it("has both her arms out at her sides, and her head over her feet", () => {
    for (let time = 0; time < 2; time += 0.13) {
      glide(time);
      expect(at("hand_l").x - at("upperarm_l").x).toBeGreaterThan(0.22);
      expect(at("upperarm_r").x - at("hand_r").x).toBeGreaterThan(0.22);
      expect(at("hand_l").y).toBeGreaterThan(at("pelvis").y);
      expect(at("Head").z).toBeGreaterThan(at("foot_r").z);
      expect(at("Head").z).toBeLessThan(at("foot_l").z);
    }
  });

  it("sinks a little at the knees, and rocks as she keeps her balance", () => {
    still();
    const stood = at("pelvis").y;
    glide();
    expect(stood - at("pelvis").y).toBeGreaterThan(0.04);
    glide(0.25 / GLIDE_POSE.rocks.often);
    const one = at("hand_l").y;
    glide(0.75 / GLIDE_POSE.rocks.often);
    expect(one - at("hand_l").y).toBeGreaterThan(0.05);
  });

  it("is gone into without a jump, and not at all with no weight", () => {
    still();
    const stood = at("hand_l");
    glide(0, 0);
    expect(at("hand_l").distanceTo(stood)).toBeLessThan(1e-6);
    let was = stood;
    for (let w = 0; w <= 1; w += 0.1) {
      glide(0, w);
      expect(at("hand_l").distanceTo(was)).toBeLessThan(0.12);
      was = at("hand_l");
    }
  });
});

describe("short steps", () => {
  /** How far apart her ankles get, along her way, and the lowest either comes, over a whole cycle. */
  const stride = (share: number) => {
    let [apart, low] = [0, Infinity];
    for (let i = 0; i < 24; i++) {
      rig.model.position.set(0, 0, 0);
      walk((i / 24) * lasts);
      parent.updateMatrixWorld(true);
      shortSteps(rig.bones, AHEAD, share);
      parent.updateMatrixWorld(true);
      apart = Math.max(apart, Math.abs(at("foot_l").z - at("foot_r").z));
      low = Math.min(low, at("foot_l").y, at("foot_r").y);
    }
    return { apart, low };
  };

  it("are as much shorter as they are asked to be, with her feet as high as before", () => {
    const [whole, short] = [stride(1), stride(0.7)];
    expect(short.apart / whole.apart).toBeCloseTo(0.7, 1);
    expect(short.low).toBeCloseTo(whole.low, 2);
  });
});
