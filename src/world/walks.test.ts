// The prints of Elli's own feet: her walk and her run posed on her own body, frame by frame as in the
// game, and gone over the snow at her pace.
import { readFileSync } from "node:fs";
import { Group, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHILD } from "../lib/figure";
import { gaitClips, poser, rigOf, type Rig } from "../lib/gait";
import { tread, type Print, type Tread } from "../lib/level/tracks";
import { CLIPS, SPEED, playbackRate } from "../lib/locomotion";
import { reshape, shapeOf } from "../lib/reshape";
import { clipGroundSpeed } from "../lib/rig";
import { body, paced } from "../lib/traversal/body";
import { feetOf } from "./walks";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);
function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let rig: Rig;
const gaits = new Map<string, { pose: (seconds: number) => void; lasts: number; rate: number }>();

beforeAll(async () => {
  const figure = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(figure) as Group, CHILD.height, shapeOf("child", "fuller"));
  rig = rigOf(figure, plan);
  rig.model.scale.setScalar(plan.scale);
  const all = gaitClips(clips, plan, figure, false);
  for (const [name, speed] of [[CLIPS.walk, paced(SPEED.walk)], [CLIPS.run, paced(SPEED.run)]] as const) {
    const clip = all.find((c) => c.name === name)!;
    gaits.set(name, { pose: poser(clip, rig), lasts: clip.duration, rate: playbackRate(name, speed, clipGroundSpeed(rig.model, clip) * plan.scale) });
  }
});

/** The prints of eight metres along x at `speed`, at `fps` frames a second. */
function trail(name: string, speed: number, fps: number): Print[] {
  const { pose, lasts, rate } = gaits.get(name)!;
  const prints: Print[] = [];
  let t: Tread | null = null;
  rig.model.rotation.set(0, Math.PI / 2, 0);
  for (let i = 0; (i * speed) / fps < 8; i++) {
    const x = (i * speed) / fps;
    pose(((i * rate) / fps) % lasts);
    rig.model.position.set(x, 0, 0);
    rig.model.updateMatrixWorld(true);
    const feet = feetOf(rig.bones, 0);
    t = tread(t, { at: { x, y: 0, z: 0 }, yaw: Math.PI / 2, height: body.height, walks: true, ground: true, glides: false, feet, paws: false }, 1 / fps, (p) => prints.push(p));
  }
  return prints;
}

describe.each([[CLIPS.walk, SPEED.walk], [CLIPS.run, SPEED.run]])("Elli's prints at her %s", (name, speed) => {
  it.each([60, 30, 15])("fall left and right in turn, evenly, at %i frames a second", (fps) => {
    const prints = trail(name, paced(speed), fps).slice(2);
    expect(prints.length).toBeGreaterThan(6);
    const same = prints.filter((p, i) => i > 0 && p.side === prints[i - 1]!.side).length;
    expect(same / prints.length).toBeLessThan(fps < 30 ? 0.2 : 0.08);
    // The left foot, going along x, is on the side of -z.
    for (const p of prints) expect(-p.z * p.side).toBeGreaterThan(-0.03);
    for (const p of prints) expect(Math.abs(p.yaw - Math.PI / 2)).toBeLessThan(0.6);
  });
});

it("lie further apart as she runs than as she walks", () => {
  const step = (name: string, speed: number) => {
    const xs = trail(name, paced(speed), 60).slice(2).map((p) => p.x);
    return (xs.at(-1)! - xs[0]!) / (xs.length - 1);
  };
  expect(step(CLIPS.run, SPEED.run)).toBeGreaterThan(step(CLIPS.walk, SPEED.walk) * 1.4);
});
