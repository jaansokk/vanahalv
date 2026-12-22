// Checks the children's own bodies in assets/elli/ against the rig and the clips they are built
// for: each is one skinned mesh on our bones, stands at her height, takes a clip's pose as the grown
// body does, though she is modelled with her arms lowered, and brings the measures the game reads.
import { NodeIO } from "@gltf-transform/core";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AnimationClip, Bone, BufferAttribute, Group, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHILD_FILE, hairBone, measuresOf, ownHoops, ownPaint, ownPlan, type ChildId, type Measures } from "./childMesh";
import { figureOf } from "./figure";
import { CLIPS } from "./locomotion";
import { GOWN_BONES, HOOPS, PAINT, gownGeometry } from "./outfit";
import { reshapeClips } from "./reshape";
import { bonesByName, clipGroundSpeed } from "./rig";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);

function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

const CHILDREN = Object.keys(CHILD_FILE) as ChildId[];
/** The bones of an arm below the shoulder. */
const ARM = /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/;

let body: Group;
let clips: AnimationClip[];
const loaded = new Map<ChildId, Group>();

beforeAll(async () => {
  body = (await load("elli-body.glb")).scene;
  clips = (await load("elli-clips.glb")).animations;
  for (const id of CHILDREN) loaded.set(id, (await load(CHILD_FILE[id])).scene);
});

function meshOf(model: Group): SkinnedMesh {
  let mesh: SkinnedMesh | null = null;
  model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  return mesh!;
}

/** A fresh copy of a child's body, with its mesh, bones and measures. */
function child(id: ChildId) {
  const model = clone(loaded.get(id)!) as Group;
  model.updateMatrixWorld(true);
  return { model, mesh: meshOf(model), bones: bonesByName(model), measures: measuresOf(model)! };
}

/** Every point of the body as it is posed, skinned here as the renderer would. */
function posed(model: Group): Vector3[] {
  const mesh = meshOf(model);
  model.updateMatrixWorld(true);
  return Array.from({ length: mesh.geometry.getAttribute("position").count }, (_, i) => mesh.getVertexPosition(i, new Vector3()));
}

const lowest = (points: Vector3[]) => points.reduce((low, p) => Math.min(low, p.y), Infinity);
const highest = (points: Vector3[]) => points.reduce((high, p) => Math.max(high, p.y), -Infinity);

/** How much each point follows her arms. */
function armWeights(mesh: SkinnedMesh): number[] {
  const skinIndex = mesh.geometry.getAttribute("skinIndex");
  const skinWeight = mesh.geometry.getAttribute("skinWeight");
  const arm = mesh.skeleton.bones.map((bone) => ARM.test(bone.name));
  return Array.from({ length: skinIndex.count }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + (arm[skinIndex.getComponent(i, k)] ? skinWeight.getComponent(i, k) : 0), 0));
}

/** Puts every bone where the grown body's rest pose has it, as a clip that held that pose would. */
function restPose(bones: Map<string, Bone>, hips: number) {
  for (const [name, bone] of bonesByName(body)) bones.get(name)?.quaternion.copy(bone.quaternion);
  bones.get("pelvis")!.position.copy(bonesByName(body).get("pelvis")!.position).multiplyScalar(hips);
}

/** Puts her in one frame of a clip, by its tracks. */
function frameOf(bones: Map<string, Bone>, clip: AnimationClip, frame: number) {
  for (const track of clip.tracks) {
    const [name, property] = track.name.split(".");
    const bone = bones.get(name!);
    if (!bone || frame >= track.times.length) continue;
    if (property === "quaternion") bone.quaternion.fromArray(track.values, frame * 4);
    else bone.position.fromArray(track.values, frame * 3);
  }
}

const at = (bones: Map<string, Bone>, name: string) => bones.get(name)!.getWorldPosition(new Vector3());

describe.each(CHILDREN)("%s, her own body", (id) => {
  it("is one skinned mesh on our bones, in our order and hung the same way", () => {
    const { model, mesh } = child(id);
    const meshes: SkinnedMesh[] = [];
    model.traverse((o) => (o as SkinnedMesh).isSkinnedMesh && meshes.push(o as SkinnedMesh));
    expect(meshes).toHaveLength(1);
    const ours = meshOf(body).skeleton.bones;
    expect(ours).toHaveLength(65);
    expect(mesh.skeleton.bones.map((b) => b.name)).toEqual(ours.map((b) => b.name));
    const above = (bones: Bone[]) => bones.map((b) => ((b.parent as Bone | null)?.isBone ? b.parent!.name : null));
    expect(above(mesh.skeleton.bones)).toEqual(above(ours));
  });

  it("stands at her height as she is modelled, her soles on the ground, facing +z", () => {
    const { model, bones } = child(id);
    const points = posed(model);
    expect(Math.abs(lowest(points))).toBeLessThan(0.002);
    expect(highest(points) - lowest(points)).toBeCloseTo(figureOf(id).height, 3);
    // Her toes are in front of her ankles, and her left side is on +x as ours is.
    expect(at(bones, "ball_l").z).toBeGreaterThan(at(bones, "foot_l").z);
    expect(at(bones, "hand_l").x).toBeGreaterThan(0);
    expect(Math.abs(at(bones, "Head").x)).toBeLessThan(0.001);
  });

  it("gives every point weights that add up to 1, on bones the rig has", async () => {
    const doc = await new NodeIO().read(fileURLToPath(asset(CHILD_FILE[id])));
    const prim = doc.getRoot().listMeshes()[0]!.listPrimitives()[0]!;
    const weights = prim.getAttribute("WEIGHTS_0")!.getArray()!;
    const joints = prim.getAttribute("JOINTS_0")!.getArray()!;
    expect(weights).toBeInstanceOf(Uint16Array);
    for (let i = 0; i < weights.length; i += 4) expect(weights[i]! + weights[i + 1]! + weights[i + 2]! + weights[i + 3]!).toBe(65535);
    expect(Math.max(...joints)).toBeLessThan(65);
    // No texture, no texture coordinates, and small enough to load on a switch.
    expect(prim.listSemantics().sort()).toEqual(["JOINTS_0", "NORMAL", "POSITION", "WEIGHTS_0", "_REACH"]);
    expect(readFileSync(asset(CHILD_FILE[id])).byteLength).toBeLessThan(720 * 1024);
  });

  it("has a unit normal at every point, facing out of her", () => {
    const { mesh } = child(id);
    const position = mesh.geometry.getAttribute("position");
    const normal = mesh.geometry.getAttribute("normal");
    const n = new Vector3();
    let outward = 0;
    for (let i = 0; i < normal.count; i++) {
      n.fromBufferAttribute(normal, i);
      expect(n.length()).toBeCloseTo(1, 3);
      // Around her head, a point's normal points away from the middle of her head.
      if (position.getY(i) > measuresOf(loaded.get(id)!)!.head) outward += Math.sign(n.x * position.getX(i));
    }
    expect(outward).toBeGreaterThan(0);
  });

  it("binds every track of every clip", () => {
    const { bones } = child(id);
    for (const clip of clips) for (const track of clip.tracks) expect(bones.has(track.name.split(".")[0]!), `${clip.name}: ${track.name}`).toBe(true);
  });

  it("holds her arms level and her legs straight down where a clip holds our rest pose", () => {
    const { model, bones, measures } = child(id);
    // As she is modelled, her arms hang well below level: this is what the bind has to undo.
    const modelled = at(bones, "lowerarm_l").sub(at(bones, "upperarm_l")).normalize();
    expect(modelled.y).toBeLessThan(-0.6);
    restPose(bones, measures.hips);
    model.updateMatrixWorld(true);
    const ours = bonesByName(body);
    for (const side of ["l", "r"]) {
      const out = side === "l" ? 1 : -1;
      for (const [from, to] of [["upperarm", "lowerarm"], ["lowerarm", "hand"], ["hand", "middle_01"], ["thigh", "calf"], ["calf", "foot"]]) {
        const hers = at(bones, `${to}_${side}`).sub(at(bones, `${from}_${side}`)).normalize();
        const grown = at(ours, `${to}_${side}`).sub(at(ours, `${from}_${side}`)).normalize();
        // Each limb lies where the grown body's does, to within a degree.
        expect(hers.angleTo(grown), `${from}_${side}`).toBeLessThan(Math.PI / 180);
      }
      const arm = at(bones, `hand_${side}`).sub(at(bones, `upperarm_${side}`)).normalize();
      expect(Math.abs(Math.asin(arm.y))).toBeLessThan((3 * Math.PI) / 180);
      expect(arm.x * out).toBeGreaterThan(0.99);
    }
    // Her soles are on the ground there, which is what her `hips` is for.
    expect(Math.abs(lowest(posed(model)))).toBeLessThan(0.003);
  });

  it("turns her palms down with her arms level, as the grown body's are", () => {
    const { model, bones, measures } = child(id);
    restPose(bones, measures.hips);
    model.updateMatrixWorld(true);
    // From her little finger's knuckle to her first finger's is forwards, so her palm is down and her thumb in front.
    const across = at(bones, "index_01_l").sub(at(bones, "pinky_01_l")).normalize();
    expect(across.z).toBeGreaterThan(0.9);
    const grown = at(bonesByName(body), "index_01_l").sub(at(bonesByName(body), "pinky_01_l")).normalize();
    expect(across.angleTo(grown)).toBeLessThan((12 * Math.PI) / 180);
  });

  it("hangs her arms at her sides in the idle clip, clear of her body", () => {
    const { model, mesh, bones, measures } = child(id);
    const idle = reshapeClips(clips, measures.hips).find((c) => c.name === CLIPS.idle)!;
    const arm = armWeights(mesh);
    const frames = idle.tracks[0]!.times.length;
    for (let frame = 0; frame < frames; frame += 5) {
      frameOf(bones, idle, frame);
      const points = posed(model);
      for (const side of ["l", "r"]) {
        const wrist = at(bones, `hand_${side}`);
        const shoulder = at(bones, `upperarm_${side}`);
        const hip = at(bones, `thigh_${side}`);
        expect(wrist.y).toBeLessThan(shoulder.y - 0.2 * measures.height);
        expect(Math.abs(wrist.x)).toBeGreaterThan(Math.abs(hip.x) + 0.05 * measures.height);
        // Not through her body: nothing of her trunk or her legs is within her wrist's own thickness of its joint.
        const near = points.reduce((least, p, i) => (arm[i]! < 0.3 ? Math.min(least, p.distanceTo(wrist)) : least), Infinity);
        expect(near).toBeGreaterThan(0.03 * measures.height);
      }
    }
  });

  it("keeps her feet near the ground and her knees bending forwards through the idle, the walk and the run", () => {
    const { model, bones, measures } = child(id);
    const fitted = reshapeClips(clips, measures.hips);
    for (const name of [CLIPS.idle, CLIPS.walk, CLIPS.run]) {
      const clip = fitted.find((c) => c.name === name)!;
      const frames = clip.tracks.find((t) => t.name === "pelvis.position")!.times.length;
      let low = Infinity;
      for (let frame = 0; frame < frames; frame += 3) {
        frameOf(bones, clip, frame);
        low = Math.min(low, lowest(posed(model)));
        for (const side of ["l", "r"]) {
          // Her knee is never behind the line from her hip to her ankle.
          const [hip, knee, ankle] = ["thigh", "calf", "foot"].map((b) => at(bones, `${b}_${side}`));
          const along = ankle!.clone().sub(hip!);
          const off = knee!.clone().sub(hip!).addScaledVector(along, -knee!.clone().sub(hip!).dot(along) / along.lengthSq());
          // She faces +z and these clips do not turn her.
          expect(off.z, `${name} frame ${frame}`).toBeGreaterThan(-0.01);
        }
      }
      // The grown body's feet go 4 to 5 cm under the ground in these clips, which were made for other legs. Hers go no further.
      expect(low).toBeLessThan(0.01);
      expect(low).toBeGreaterThan(-0.045);
    }
  });

  it("walks and runs at a ground speed of her own, slower than the grown body's", () => {
    const { model, measures } = child(id);
    const fitted = reshapeClips(clips, measures.hips);
    for (const name of [CLIPS.walk, CLIPS.run]) {
      const grown = clipGroundSpeed(clone(body), clips.find((c) => c.name === name)!);
      const hers = clipGroundSpeed(model, fitted.find((c) => c.name === name)!);
      expect(hers).toBeLessThan(grown);
      expect(hers).toBeGreaterThan(grown * 0.5);
    }
  });

  it("brings the measures the game reads, and they are hers", () => {
    const { model, bones, measures } = child(id);
    expect(measures.height).toBe(figureOf(id).height);
    expect(measures.hipHeight).toBeCloseTo(at(bones, "pelvis").y, 3);
    expect(measures.head).toBeCloseTo(at(bones, "Head").y, 3);
    expect(measures.crown).toBeCloseTo(highest(posed(model)), 3);
    // Her hips' share is near her leg length's share of the grown body's, a little over for her legs standing apart.
    const grownHips = bonesByName(body).get("pelvis")!.getWorldPosition(new Vector3()).y;
    expect(measures.hips).toBeGreaterThan(measures.hipHeight / grownHips);
    expect(measures.hips).toBeLessThan((measures.hipHeight / grownHips) * 1.02);
    for (const outfit of ["dark", "nightgown"] as const) {
      const lines = measures.paint[outfit];
      expect(lines.bootTop).toBeGreaterThan(at(bones, "foot_l").y);
      expect(lines.bootTop).toBeLessThan(at(bones, "calf_l").y);
      expect(lines.waist).toBeLessThan(measures.hipHeight);
      expect(lines.waist).toBeGreaterThan(at(bones, "calf_l").y);
      expect(lines.neck).toBeGreaterThan(at(bones, "upperarm_l").y);
      expect(lines.neck).toBeLessThan(measures.head);
    }
    expect(ownPlan(measures)).toEqual({ scale: 1, bones: new Map(), hips: measures.hips });
    expect(ownPaint(measures, "nightgown")).toEqual({ ...PAINT.nightgown, neckWide: undefined, ...measures.paint.nightgown });
    expect(ownPaint(measures, "nightgown").neckWide).toBeUndefined();
    expect(ownPaint(measures, "dark").top).toEqual(PAINT.dark.top);
  });

  it("measures her arms for her cuffs: bare hands, and sleeves whole to the wrist", () => {
    const { mesh, measures } = child(id);
    const position = mesh.geometry.getAttribute("position");
    const reach = mesh.geometry.getAttribute("_reach") as BufferAttribute;
    expect(reach.count).toBe(position.count);
    const skinIndex = mesh.geometry.getAttribute("skinIndex");
    const skinWeight = mesh.geometry.getAttribute("skinWeight");
    const names = mesh.skeleton.bones.map((b) => b.name);
    const follows = (i: number, bone: RegExp) => [0, 1, 2, 3].reduce((sum, k) => sum + (bone.test(names[skinIndex.getComponent(i, k)]!) ? skinWeight.getComponent(i, k) : 0), 0);
    const arm = armWeights(mesh);
    for (const outfit of ["dark", "nightgown"] as const) {
      const { wrist, waist } = measures.paint[outfit];
      for (let i = 0; i < position.count; i++) {
        const beyond = reach.getX(i) > wrist + 0.012;
        // Beyond her cuff there is only her hand and the end of her forearm.
        if (beyond) expect(follows(i, /^(hand|lowerarm|index|middle|ring|pinky|thumb)_/)).toBeGreaterThan(0.9);
        // Her fingers are all bare.
        if (follows(i, /^(index|middle|ring|pinky|thumb)_/) > 0.9) expect(reach.getX(i)).toBeGreaterThan(wrist + 0.012);
        // Her sleeve hangs lower as she is modelled than with her arms out, but stays above the hem's line, which would cut it.
        if (arm[i]! > 0.5 && !beyond) expect(position.getY(i)).toBeGreaterThan(waist);
      }
    }
  });

  it("cuts the nightgown to her: it hangs from inside her chest and clears her body to the hem", () => {
    const { model, mesh, measures } = child(id);
    const hoops = ownHoops(measures);
    expect(hoops).toHaveLength(HOOPS.length);
    expect(hoops.map((h) => h.bones)).toEqual(HOOPS.map((h) => h.bones));
    for (let i = 1; i < hoops.length; i++) {
      expect(hoops[i]!.y).toBeLessThan(hoops[i - 1]!.y);
      expect(hoops[i]!.side).toBeGreaterThan(hoops[i - 1]!.side);
      expect(hoops[i]!.front).toBeGreaterThan(hoops[i - 1]!.front);
    }
    const bones = bonesByName(model);
    expect(hoops[0]!.y).toBeLessThan(at(bones, "upperarm_l").y);
    expect(hoops[hoops.length - 1]!.y).toBeLessThan(at(bones, "calf_l").y);
    expect(hoops[hoops.length - 1]!.y).toBeGreaterThan(measures.paint.nightgown.bootTop);
    expect(measures.between).toBeGreaterThan(0.02);
    expect(measures.between).toBeLessThan(at(bones, "thigh_l").x);

    // As she is modelled, from the second hoop down, nothing of her trunk or legs is outside the skirt.
    const arm = armWeights(mesh);
    const position = mesh.geometry.getAttribute("position");
    let inside = 0;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const h = hoops.findIndex((hoop) => hoop.y < y);
      if (arm[i]! > 0.3 || h < 2) continue;
      const [a, b] = [hoops[h - 1]!, hoops[h]!];
      const t = (a.y - y) / (a.y - b.y);
      const mix = (k: "side" | "front" | "middle") => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
      expect(Math.hypot(x / mix("side"), (z - mix("middle")) / mix("front"))).toBeLessThan(1);
      inside++;
    }
    expect(inside).toBeGreaterThan(1000);
    // And the top hoop is inside her chest, so the skirt comes out of the painted bodice without a rim.
    const top = hoops[0]!;
    const chest = Array.from({ length: position.count }, (_, i) => i).filter((i) => arm[i]! < 0.3 && Math.abs(position.getY(i) - top.y) < 0.012);
    const wide = chest.reduce((most, i) => Math.max(most, Math.abs(position.getX(i))), 0);
    const front = chest.reduce((most, i) => Math.max(most, position.getZ(i)), -Infinity);
    expect(top.side).toBeLessThan(wide);
    expect((top.middle ?? 0) + top.front).toBeLessThan(front);

    const names = mesh.skeleton.bones.map((b) => b.name);
    const skirt = gownGeometry((bone) => names.indexOf(bone), hoops, measures.between);
    expect(skirt.boundingBox!.max.y).toBeCloseTo(top.y, 4);
    expect(GOWN_BONES.every((bone) => names.includes(bone))).toBe(true);
  });

  it("lays the hair on her head: its crown at hers, about as wide as her head", () => {
    const { model, bones, measures } = child(id);
    const head = bones.get("Head")!;
    const bone = hairBone(head, measures.hair);
    expect(bone.parent).toBe(head);
    model.updateMatrixWorld(true);
    // The grown crown, 0.217 above the grown head's joint and 0.011 behind it in that joint's frame, lands at her crown's height.
    const grownHead = bonesByName(body).get("Head")!;
    const grownCrown = grownHead.worldToLocal(new Vector3(0, 1.7666, grownHead.getWorldPosition(new Vector3()).z));
    expect(bone.localToWorld(grownCrown).y).toBeCloseTo(measures.crown, 2);
    for (const s of measures.hair.scale) {
      expect(s).toBeGreaterThan(0.75);
      expect(s).toBeLessThan(1.15);
    }
  });
});

describe("the children's own bodies together", () => {
  it("grow taller and longer in the leg with age, and the youngest has the largest head for her height", () => {
    const all = CHILDREN.map((id) => measuresOf(loaded.get(id)!)!) as Measures[];
    const sorted = (values: number[]) => [...values].sort((a, b) => b - a);
    expect(all.map((m) => m.height)).toEqual(sorted(all.map((m) => m.height)));
    expect(all.map((m) => m.hips)).toEqual(sorted(all.map((m) => m.hips)));
    const headShare = all.map((m) => (m.crown - m.head) / m.height);
    expect(headShare).toEqual([...headShare].sort((a, b) => a - b));
  });

  it("are not found in a model that is not one of them", () => {
    expect(measuresOf(body)).toBeNull();
    const almost = new Group();
    almost.userData.measures = { ...measuresOf(loaded.get("child-8")!)!, hoops: [] };
    expect(measuresOf(almost)).toBeNull();
  });
});
