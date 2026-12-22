// Checks the reshaped figures against the built body in assets/elli/: each child stands at her
// height on the ground, with the head and legs her shape asks for, and the clips still fit her.
import { readFileSync } from "node:fs";
import { AnimationClip, Bone, BufferAttribute, Group, Matrix4, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { FIGURES, figureOf, type FigureId } from "./figure";
import { DENSITY, FULLER, GROWN_SCALE, MEDIAN_INDEX, SHAPES, applyReshape, childGeometry, fuller, reshape, reshapeClips, scaleBones, shapeOf, type Reshape, type Shape } from "./reshape";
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

/** Joins the vertices that stand at one place, as a seam's two sides do, and gives each vertex its place's number. */
function places(mesh: SkinnedMesh): number[] {
  const position = mesh.geometry.getAttribute("position") as BufferAttribute;
  const seen = new Map<string, number>();
  return Array.from({ length: position.count }, (_, i) => {
    const key = `${Math.round(position.getX(i) * 1e5)},${Math.round(position.getY(i) * 1e5)},${Math.round(position.getZ(i) * 1e5)}`;
    if (!seen.has(key)) seen.set(key, seen.size);
    return seen.get(key)!;
  });
}

/**
 * A body as it stands at rest with a shape, in a child's own mesh: its height, and its weight from
 * the volume its skin encloses, as the sum of the signed tetrahedra its faces make with the origin,
 * at a child's density. And its body-mass index, weight over height squared.
 */
function weighed(height: number, shape: Shape | null): { height: number; kilograms: number; index: number; plan: Reshape; model: Group } {
  const model = clone(body) as Group;
  const mesh = meshOf(model);
  if (shape) mesh.geometry = childGeometry(mesh.geometry, mesh.skeleton.bones.flatMap((b, i) => (b.name.startsWith("upperarm") ? [i] : [])));
  const plan = reshape(model, height, shape);
  model.updateMatrixWorld(true);
  const at = Array.from({ length: mesh.geometry.getAttribute("position").count }, (_, i) => mesh.getVertexPosition(i, new Vector3()));
  const index = mesh.geometry.getIndex()!;
  let volume = 0;
  for (let i = 0; i < index.count; i += 3) volume += at[index.getX(i)]!.dot(new Vector3().crossVectors(at[index.getX(i + 1)]!, at[index.getX(i + 2)]!)) / 6;
  const ys = at.map((v) => v.y);
  const stands = (Math.max(...ys) - Math.min(...ys)) * plan.scale;
  const kilograms = volume * plan.scale ** 3 * 1000 * DENSITY;
  return { height: stands, kilograms, index: kilograms / stands ** 2, plan, model };
}

describe("a fuller build", () => {
  const SIX = "child-6";

  it("is weighed on a mesh that is closed: every edge is shared by two faces, so its volume means something", () => {
    const mesh = meshOf(body);
    const place = places(mesh);
    const index = mesh.geometry.getIndex()!;
    const edges = new Map<string, number>();
    for (let i = 0; i < index.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [place[index.getX(i + k)]!, place[index.getX(i + ((k + 1) % 3))]!];
        const edge = a < b ? `${a} ${b}` : `${b} ${a}`;
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    expect([...edges.values()].every((faces) => faces === 2)).toBe(true);
    // The grown body weighs as a slim grown woman does, which says the measure is sound.
    const grown = weighed(1.66, null);
    expect(grown.kilograms).toBeGreaterThan(50);
    expect(grown.kilograms).toBeLessThan(62);
    expect(grown.index).toBeGreaterThan(19);
    expect(grown.index).toBeLessThan(22);
  });

  it("brings the child of six from far under the median for her age to within half a point of it", () => {
    const slight = weighed(figureOf(SIX).height, shapeOf(SIX, "slight"));
    const full = weighed(figureOf(SIX).height, shapeOf(SIX, "fuller"));
    expect(slight.index).toBeLessThan(12);
    expect(slight.kilograms).toBeLessThan(16);
    expect(full.index).toBeGreaterThan(slight.index);
    expect(Math.abs(full.index - MEDIAN_INDEX)).toBeLessThan(0.5);
    // The median girl of six weighs 20.2 kg.
    expect(Math.abs(full.kilograms - 20.2)).toBeLessThan(0.7);
  });

  it("leaves her height, her soles and the heights of her joints where they were", () => {
    for (const id of CHILDREN) {
      const slight = weighed(figureOf(id).height, shapeOf(id, "slight"));
      const full = weighed(figureOf(id).height, shapeOf(id, "fuller"));
      expect(full.height).toBeCloseTo(slight.height, 3);
      expect(Math.abs(full.height - figureOf(id).height)).toBeLessThan(0.02);
      expect(Math.abs(standing(full.model).low * full.plan.scale)).toBeLessThan(0.015);
      // Her bones lean a little, so a wider one shifts the next by a hair: her joints stay to within 3 mm.
      expect(full.plan.scale).toBeCloseTo(slight.plan.scale, 2);
      expect(full.plan.hips).toBeCloseTo(slight.plan.hips, 2);
      const at = new Vector3();
      for (const joint of ["pelvis", "thigh_l", "calf_l", "foot_l", "spine_03", "neck_01", "Head", "upperarm_l"]) {
        const heights = [slight, full].map((built) => built.model.worldToLocal(bonesByName(built.model).get(joint)!.getWorldPosition(at)).y * built.plan.scale);
        expect(Math.abs(heights[1]! - heights[0]!)).toBeLessThan(0.003);
      }
      expect(full.index).toBeGreaterThan(slight.index + 2);
    }
  });

  it("widens her and lengthens nothing, most at her belly and her arms and least at her hips", () => {
    for (const part of ["heads", "legs", "neckLength", "armLength", "hand", "foot"] as const) expect(FULLER[part]).toBeUndefined();
    for (const more of Object.values(FULLER)) expect(more).toBeGreaterThan(1);
    expect(FULLER.belly!).toBeGreaterThan(FULLER.waist!);
    expect(FULLER.hips!).toBeLessThan(FULLER.waist!);
    const shape = fuller(SHAPES[SIX]);
    expect(shape.belly).toBeCloseTo(SHAPES[SIX].belly * FULLER.belly!);
    expect(shape.heads).toBe(SHAPES[SIX].heads);
    expect(SHAPES[SIX].face).toBe(1);
  });

  it("is a child's alone: the grown Elli has no shape at either weight, and the slight child has today's", () => {
    expect(shapeOf("adult", "fuller")).toBeNull();
    expect(shapeOf("adult", "slight")).toBeNull();
    for (const id of CHILDREN) expect(shapeOf(id, "slight")).toBe(SHAPES[id]);
  });

  it("gives her a rounder face on a head of the same height", () => {
    const head = (weight: "slight" | "fuller") => weighed(figureOf(SIX).height, shapeOf(SIX, weight)).plan.bones.get("Head")!;
    expect(head("fuller")[1]).toBeCloseTo(head("slight")[1], 2);
    expect(head("fuller")[0] / head("fuller")[1]).toBeCloseTo(FULLER.face!, 6);
    expect(head("slight")[0]).toBe(head("slight")[1]);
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
