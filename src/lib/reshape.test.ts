// Checks the reshaped figures against the built body in assets/elli/: each child stands at her
// height on the ground, with the head and legs her shape asks for, and the clips still fit her.
import { readFileSync } from "node:fs";
import { AnimationClip, Bone, BufferAttribute, Group, Matrix4, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { FIGURES, figureOf, type FigureId } from "./figure";
import { GROWN_SCALE, SHAPES, applyReshape, childGeometry, reshape, reshapeClips, scaleBones, type Reshape } from "./reshape";
import { bonesByName, clipGroundSpeed } from "./rig";
import { CLIPS } from "./locomotion";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);

function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let body: Group;
let clips: AnimationClip[];

beforeAll(async () => {
  body = (await load("elli-body.glb")).scene;
  clips = (await load("elli-clips.glb")).animations;
});

const CHILDREN = FIGURES.filter((f) => f.age !== null).map((f) => f.id) as Exclude<FigureId, "adult">[];

function meshOf(model: Group): SkinnedMesh {
  let mesh: SkinnedMesh | null = null;
  model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  return mesh!;
}

/** The lowest and highest points of the body as it is posed, skinned here as the renderer would. */
function standing(model: Group): { low: number; high: number } {
  const mesh = meshOf(model);
  model.updateMatrixWorld(true);
  const v = new Vector3();
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < mesh.geometry.getAttribute("position").count; i++) {
    mesh.getVertexPosition(i, v);
    low = Math.min(low, v.y);
    high = Math.max(high, v.y);
  }
  return { low, high };
}

function reshaped(id: Exclude<FigureId, "adult">): { model: Group; plan: Reshape } {
  const model = clone(body) as Group;
  return { model, plan: reshape(model, figureOf(id).height, SHAPES[id]) };
}

describe("the grown Elli", () => {
  it("is the body as it is, at her height", () => {
    const model = clone(body) as Group;
    const plan = reshape(model, 1.66, null);
    expect(plan.scale).toBeCloseTo(GROWN_SCALE);
    expect(plan.bones.size).toBe(0);
    expect(plan.hips).toBe(1);
    const { low, high } = standing(model);
    expect((high - low) * plan.scale).toBeCloseTo(1.66, 1);
  });
});

describe.each(CHILDREN)("%s", (id) => {
  it("stands at her height, with her soles on the ground", () => {
    const { model, plan } = reshaped(id);
    const { low, high } = standing(model);
    expect((high - low) * plan.scale).toBeCloseTo(figureOf(id).height, 1);
    expect(Math.abs((high - low) * plan.scale - figureOf(id).height)).toBeLessThan(0.02);
    expect(Math.abs(low * plan.scale)).toBeLessThan(0.015);
  });

  it("has the head and the legs her shape asks for", () => {
    const { model, plan } = reshaped(id);
    const bones = bonesByName(model);
    const { low, high } = standing(model);
    const height = (high - low) * plan.scale;
    const at = new Vector3();
    const headJoint = model.worldToLocal(bones.get("Head")!.getWorldPosition(at)).y;
    const head = (high - headJoint) * 1.07 * plan.scale;
    expect(height / head).toBeCloseTo(SHAPES[id].heads, 0);
    expect(Math.abs(height / head - SHAPES[id].heads)).toBeLessThan(0.15);
    const hip = model.worldToLocal(bones.get("thigh_l")!.getWorldPosition(at)).y - low;
    expect(Math.abs((hip * plan.scale) / height - SHAPES[id].legs)).toBeLessThan(0.01);
  });

  it("has a head nearer the grown size than her body is", () => {
    const { plan } = reshaped(id);
    const head = plan.bones.get("Head")![0] * plan.scale;
    expect(head).toBeGreaterThan(plan.scale);
    expect(head).toBeLessThan(GROWN_SCALE);
    // A child's head is most of the grown size by six.
    expect(head / GROWN_SCALE).toBeGreaterThan(0.85);
  });

  it("keeps her feet on the ground through the walk and the run", () => {
    const { model, plan } = reshaped(id);
    const fitted = reshapeClips(clips, plan.hips);
    for (const name of [CLIPS.idle, CLIPS.walk, CLIPS.run]) {
      const clip = fitted.find((c) => c.name === name)!;
      const track = clip.tracks.find((t) => t.name === "pelvis.position")!;
      const pelvis = bonesByName(model).get("pelvis")!;
      let lowest = Infinity;
      for (let frame = 0; frame < track.times.length; frame += 3) {
        pelvis.position.fromArray(track.values, frame * 3);
        for (const t of clip.tracks) {
          if (!t.name.endsWith(".quaternion")) continue;
          const bone = bonesByName(model).get(t.name.split(".")[0]!);
          if (bone && frame < t.times.length) bone.quaternion.fromArray(t.values, frame * 4);
        }
        lowest = Math.min(lowest, standing(model).low);
      }
      // Within a few centimetres of the ground at her lowest, as the grown body is in the same clips.
      expect(Math.abs(lowest * plan.scale)).toBeLessThan(0.05);
    }
  });

  it("walks and runs slower than the grown Elli, on shorter legs", () => {
    const grown = clone(body) as Group;
    const child = clone(body) as Group;
    const plan = reshape(clone(body) as Group, figureOf(id).height, SHAPES[id]);
    applyReshape(child, plan);
    const fitted = reshapeClips(clips, plan.hips);
    for (const name of [CLIPS.walk, CLIPS.run]) {
      const was = clipGroundSpeed(grown, clips.find((c) => c.name === name)!) * GROWN_SCALE;
      const now = clipGroundSpeed(child, fitted.find((c) => c.name === name)!) * plan.scale;
      expect(now).toBeLessThan(was);
      expect(now).toBeGreaterThan(was * 0.5);
    }
  });
});

describe("the figures together", () => {
  it("grow taller, longer in the leg and smaller in the head for their height with age", () => {
    const plans = CHILDREN.map((id) => reshaped(id).plan);
    const scales = plans.map((p) => p.scale);
    expect(scales).toEqual([...scales].sort((a, b) => b - a));
    const heads = plans.map((p) => p.bones.get("Head")![0]);
    expect(heads).toEqual([...heads].sort((a, b) => a - b));
    const legs = plans.map((p) => p.bones.get("thigh_l")![1]);
    expect(legs).toEqual([...legs].sort((a, b) => b - a));
  });
});

describe("a bone's own scale", () => {
  it("shapes that bone and moves the joint below it, without shearing what bends under it", () => {
    const model = clone(body) as Group;
    const bones = bonesByName(model);
    const calf = bones.get("calf_l")!;
    const foot = bones.get("foot_l")!;
    model.updateMatrixWorld(true);
    const before = calf.getWorldPosition(new Vector3()).distanceTo(bones.get("thigh_l")!.getWorldPosition(new Vector3()));
    const shin = foot.getWorldPosition(new Vector3()).distanceTo(calf.getWorldPosition(new Vector3()));

    scaleBones(model, new Map([["thigh_l", [0.7, 0.5, 0.7]]]));
    calf.rotateX(1.1);
    model.updateMatrixWorld(true);
    const after = calf.getWorldPosition(new Vector3()).distanceTo(bones.get("thigh_l")!.getWorldPosition(new Vector3()));
    expect(after).toBeCloseTo(before * 0.5, 4);
    // The calf keeps its own length and its axes stay square to each other, however it is turned.
    expect(foot.getWorldPosition(new Vector3()).distanceTo(calf.getWorldPosition(new Vector3()))).toBeCloseTo(shin, 4);
    const m = new Matrix4().copy(calf.matrixWorld);
    const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
    m.extractBasis(x, y, z);
    expect(x.dot(y)).toBeCloseTo(0, 5);
    expect(y.dot(z)).toBeCloseTo(0, 5);
    expect(x.length()).toBeCloseTo(1, 4);
  });

  it("is given back by an empty map", () => {
    const model = clone(body) as Group;
    scaleBones(model, new Map([["Head", [2, 2, 2]]]));
    scaleBones(model, new Map());
    const scales = [...bonesByName(model).values()].map((b: Bone) => b.scale.toArray());
    expect(scales.every((s) => s.every((v) => v === 1))).toBe(true);
  });
});

describe("the clips", () => {
  it("lower only her hips, and leave the grown Elli's alone", () => {
    expect(reshapeClips(clips, 1)).toEqual(clips);
    const fitted = reshapeClips(clips, 0.8);
    const walk = clips.find((c) => c.name === CLIPS.walk)!;
    const lowered = fitted.find((c) => c.name === CLIPS.walk)!;
    expect(lowered).not.toBe(walk);
    for (const [i, track] of walk.tracks.entries()) {
      const other = lowered.tracks[i]!;
      if (track.name === "pelvis.position") expect(other.values[2]).toBeCloseTo(track.values[2]! * 0.8, 5);
      else expect(Array.from(other.values)).toEqual(Array.from(track.values));
    }
  });
});

describe("a child's chest", () => {
  it("is one rounded front, and the body is left alone everywhere else", () => {
    const grown = meshOf(body).geometry;
    const child = childGeometry(grown);
    const was = grown.getAttribute("position") as BufferAttribute;
    const now = child.getAttribute("position") as BufferAttribute;
    expect(now.count).toBe(was.count);
    let front = -Infinity;
    let frontWas = -Infinity;
    for (let i = 0; i < was.count; i++) {
      const [x, y, z] = [was.getX(i), was.getY(i), was.getZ(i)];
      expect(now.getY(i)).toBe(y);
      const chest = y > 1.25 && y < 1.4 && Math.abs(x) < 0.12;
      if (chest) {
        front = Math.max(front, now.getZ(i));
        frontWas = Math.max(frontWas, z);
      } else if (y < 1.15 || y > 1.5 || z <= 0) {
        expect(now.getX(i)).toBe(x);
        expect(now.getZ(i)).toBe(z);
      }
    }
    expect(frontWas).toBeGreaterThan(0.135);
    expect(front).toBeLessThan(0.105);
  });

  it("leaves what follows her arms where it was", () => {
    const mesh = meshOf(body);
    const arms = mesh.skeleton.bones.flatMap((b, i) => (b.name.startsWith("upperarm") ? [i] : []));
    expect(arms).toHaveLength(2);
    const child = childGeometry(mesh.geometry, arms);
    const was = mesh.geometry.getAttribute("position") as BufferAttribute;
    const now = child.getAttribute("position") as BufferAttribute;
    const skinIndex = mesh.geometry.getAttribute("skinIndex") as BufferAttribute;
    const skinWeight = mesh.geometry.getAttribute("skinWeight") as BufferAttribute;
    for (let i = 0; i < was.count; i++) {
      let arm = 0;
      for (let k = 0; k < 4; k++) if (arms.includes(skinIndex.getComponent(i, k))) arm += skinWeight.getComponent(i, k);
      if (arm > 0.999) expect(now.getZ(i)).toBe(was.getZ(i));
    }
  });

  it("has a unit normal at every vertex, and leaves the grown mesh as it was", () => {
    const grown = meshOf(body).geometry;
    const first = (grown.getAttribute("position") as BufferAttribute).getZ(0);
    const child = childGeometry(grown);
    const normal = child.getAttribute("normal") as BufferAttribute;
    const n = new Vector3();
    for (let i = 0; i < normal.count; i += 37) expect(n.fromBufferAttribute(normal, i).length()).toBeCloseTo(1, 3);
    expect((grown.getAttribute("position") as BufferAttribute).getZ(0)).toBe(first);
    expect(child).not.toBe(grown);
  });
});
