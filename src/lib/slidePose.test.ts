// How Elli slides, laid on her own bones: one foot before the other with their soles on the slope,
// her knees bent, her arms out, a hand by the ground and nothing of her in it.
import { readFileSync } from "node:fs";
import { Group, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHILD } from "./figure";
import { gaitClips, poser, rigOf, type Rig } from "./gait";
import { CLIPS } from "./locomotion";
import { reshape, shapeOf } from "./reshape";
import { bodyOnSlide } from "./slidePose";
import { body as inPlay } from "./traversal/body";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);
function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let rig: Rig;
let stand: (seconds: number) => void;
const parent = new Group();
const FOOTING = { feet: { x: 0, y: 0, z: 0 }, ahead: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0) };

beforeAll(async () => {
  const figure = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(figure) as Group, CHILD.height, shapeOf("child", "fuller"));
  rig = rigOf(figure, plan);
  rig.model.scale.setScalar(plan.scale);
  parent.add(rig.model);
  stand = poser(gaitClips(clips, plan, figure, false).find((c) => c.name === CLIPS.idle)!, rig);
});

const at = (bone: string) => rig.bones.get(bone)!.getWorldPosition(new Vector3());
function pose(degrees: number, time = 0, weight = 1): number {
  rig.model.position.set(0, 0, 0);
  stand(0);
  parent.updateMatrixWorld(true);
  const angle = (degrees * Math.PI) / 180;
  bodyOnSlide(rig.model, rig.bones, FOOTING, angle, time, weight);
  parent.updateMatrixWorld(true);
  return angle;
}
/** How far `p` is off a slope of `angle`, at right angles to it. */
const off = (p: Vector3, angle: number) => p.z * Math.sin(angle) + (p.y + inPlay.radius * (1 / Math.cos(angle) - 1)) * Math.cos(angle);
const bend = (side: "l" | "r") => {
  const [hip, knee, ankle] = [at(`thigh_${side}`), at(`calf_${side}`), at(`foot_${side}`)];
  return (hip.sub(knee).angleTo(ankle.sub(knee)) * 180) / Math.PI;
};

describe.each([25, 37, 50])("sliding down %i degrees", (degrees) => {
  it("has one foot well before the other, both soles on the slope", () => {
    const angle = pose(degrees);
    const [front, back] = [at("foot_l"), at("foot_r")];
    expect(front.z - back.z).toBeGreaterThan(0.25);
    for (const side of ["l", "r"] as const) {
      const [ankle, ball] = [off(at(`foot_${side}`), angle), off(at(`ball_${side}`), angle)];
      expect(ankle).toBeGreaterThan(0.03);
      expect(ankle).toBeLessThan(0.09);
      expect(ball).toBeGreaterThan(0);
      expect(ball).toBeLessThan(0.05);
    }
  });

  it("has both her knees bent, the one behind further", () => {
    pose(degrees);
    expect(bend("l")).toBeLessThan(165);
    expect(bend("r")).toBeLessThan(115);
    expect(bend("r")).toBeGreaterThan(50);
  });

  it("has one arm out ahead of her and the other hand by the ground behind, and nothing of her in it", () => {
    for (let time = 0; time < 0.5; time += 0.05) {
      const angle = pose(degrees, time);
      const [neck, hips] = [at("neck_01"), at("pelvis")];
      expect(at("hand_l").z).toBeGreaterThan(neck.z + 0.15);
      expect(Math.abs(at("hand_l").y - neck.y)).toBeLessThan(0.25);
      expect(at("hand_r").z).toBeLessThan(hips.z - 0.15);
      expect(off(at("hand_r"), angle)).toBeLessThan(0.28);
      // The root is where she stands, level, and nothing of her hangs on it.
      for (const [name, bone] of rig.bones) if (name !== "root") expect(off(bone.getWorldPosition(new Vector3()), angle), name).toBeGreaterThan(-0.005);
      // Her head is over her hips, and neither behind her feet nor before them.
      expect(neck.y - hips.y).toBeGreaterThan(0.2);
      expect(hips.z).toBeGreaterThan(at("foot_r").z - 0.15);
      expect(at("Head").z).toBeLessThan(at("foot_l").z + 0.1);
    }
  });
});

it("goes into the slide from how she stands without a jump, and not at all with no weight", () => {
  pose(37, 0, 0);
  const stood = at("pelvis");
  let was = stood;
  for (let w = 0; w <= 1; w += 0.1) {
    pose(37, 0, w);
    expect(at("pelvis").distanceTo(was)).toBeLessThan(0.06);
    was = at("pelvis");
  }
  expect(was.y).toBeLessThan(stood.y - 0.1);
});
