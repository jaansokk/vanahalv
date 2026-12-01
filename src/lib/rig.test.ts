// Checks the built models in assets/elli/ against each other: one skeleton, clips that bind to it,
// and walks whose feet can be kept from sliding.
import { readFileSync } from "node:fs";
import { AnimationClip, Box3, Group, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CLIPS } from "./locomotion";
import { LOOK } from "./look";
import { bonesByName, clipGroundSpeed } from "./rig";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);

function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

/** The joint names of a GLB's first skin, read from its JSON chunk without loading textures. */
function jointNames(name: string): string[] {
  const data = readFileSync(asset(name));
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString("utf8")) as {
    nodes: { name: string }[];
    skins: { joints: number[] }[];
  };
  return json.skins[0]!.joints.map((j) => json.nodes[j]!.name);
}

let body: Group;
let clips: AnimationClip[];

beforeAll(async () => {
  body = (await load("elli-body.glb")).scene;
  clips = (await load("elli-clips.glb")).animations;
});

describe("the body", () => {
  it("is one skinned mesh on the shared rig", () => {
    const meshes: SkinnedMesh[] = [];
    body.traverse((o) => (o as SkinnedMesh).isSkinnedMesh && meshes.push(o as SkinnedMesh));
    expect(meshes).toHaveLength(1);
    const bones = bonesByName(body);
    for (const name of ["root", "pelvis", "spine_03", "neck_01", "Head", "thigh_l", "ball_r"]) expect(bones.has(name)).toBe(true);
  });

  it("stands on the ground, about 1.77 m tall, facing +z", () => {
    const box = new Box3().setFromObject(body, true);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.max.y).toBeGreaterThan(1.7);
    expect(box.max.y).toBeLessThan(1.85);
    const head = bonesByName(body).get("Head")!.getWorldPosition(box.min);
    expect(Math.abs(head.x)).toBeLessThan(0.01);
  });

  it("has every bone the look chain turns", () => {
    const bones = bonesByName(body);
    for (const [name] of LOOK.chain) expect(bones.has(name)).toBe(true);
  });
});

describe("the hair", () => {
  it("binds to the body's bones", () => {
    const bones = bonesByName(body);
    expect(jointNames("elli-hair-buns.glb").filter((j) => !bones.has(j))).toEqual([]);
  });
});

describe("the clips", () => {
  it("include every clip the state machine plays", () => {
    const names = clips.map((c) => c.name);
    for (const clip of Object.values(CLIPS)) expect(names).toContain(clip);
  });

  it("bind every track to a bone of the body, rotating only, but for the pelvis", () => {
    const bones = bonesByName(body);
    for (const clip of clips) {
      for (const track of clip.tracks) {
        const [bone, property] = track.name.split(".");
        expect(bones.has(bone!), `${clip.name}: ${track.name}`).toBe(true);
        if (property !== "quaternion") expect(`${bone}.${property}`).toBe("pelvis.position");
      }
    }
  });

  it("walk and run at plausible ground speeds", () => {
    const speed = (name: string) => clipGroundSpeed(body, clips.find((c) => c.name === name)!);
    const walk = speed(CLIPS.walk);
    const run = speed(CLIPS.run);
    expect(walk).toBeGreaterThan(0.7);
    expect(walk).toBeLessThan(2.2);
    expect(run).toBeGreaterThan(walk);
    expect(run).toBeLessThan(6);
  });
});
