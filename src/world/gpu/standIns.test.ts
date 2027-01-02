import { Bone, BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshStandardMaterial, Points, PointsMaterial, Scene, Skeleton, SkinnedMesh, type Material, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { sampleBurst } from "../Burst";
import { faderOf } from "../faders";
import { discard, drawnInTurn, standIns, willWear } from "./standIns";

const scene = (...things: Object3D[]) => new Scene().add(...things);
const box = (material = new MeshStandardMaterial()) => new Mesh(new BoxGeometry(), material);
const layout = (m: Mesh) => Object.entries(m.geometry.attributes).map(([name, a]) => [name, a.array.constructor, a.itemSize, a.normalized]);

describe("what stands in for a level's things while it opens", () => {
  it("is one triangle of no size for each material, made as what wears it", () => {
    const wood = new MeshStandardMaterial();
    const walls = [box(wood), box(wood), box()];
    for (const w of walls) Object.assign(w, { receiveShadow: true, castShadow: true });
    const stands = standIns(scene(...walls)) as Mesh[];
    expect(stands.map((s) => s.material)).toEqual([wood, walls[2]!.material]);
    for (const s of stands) {
      expect(s).toMatchObject({ receiveShadow: true, castShadow: true, frustumCulled: false });
      expect(layout(s)).toEqual(layout(walls[0]!));
      expect(s.geometry.attributes.position!.count).toBe(3);
      expect([...s.geometry.attributes.position!.array].every((v) => v === 0)).toBe(true);
    }
  });

  it("is there twice where one material is worn by things that differ in what its shader is made for", () => {
    const wood = new MeshStandardMaterial();
    const [lit, shaded] = [box(wood), Object.assign(box(wood), { receiveShadow: true })];
    const bare = new Mesh(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(9), 3)), wood);
    expect(standIns(scene(lit, shaded, bare))).toHaveLength(3);
  });

  it("is there for what is hidden too, and for what isn't there yet", () => {
    const hidden = Object.assign(new Group(), { visible: false }).add(box());
    const burst = sampleBurst();
    const stands = standIns(scene(hidden), [burst]) as Mesh[];
    expect(stands.map((s) => [s.visible, s.material])).toEqual([[true, (hidden.children[0] as Mesh).material], [true, burst.material]]);
    // Every burst wears the same, so that the one made here is the one that comes.
    expect(sampleBurst().material).toBe(burst.material);
    expect(stands[1]!.geometry).toMatchObject({ isInstancedBufferGeometry: true, instanceCount: 1 });
    expect(stands[1]!.geometry.attributes.aFrom).toMatchObject({ isInstancedBufferAttribute: true, count: 1 });
  });

  it("wears what the thing will wear as it fades, also where that was told of the group it is in", () => {
    const [wall, figure] = [new Group().add(box()), new Group().add(new Group().add(box()))];
    faderOf(wall, "wall", false);
    willWear(figure, (m) => Object.assign(m.clone(), { transparent: true }));
    const see = (standIns(scene(wall, figure)) as Mesh[]).map((s) => s.material as MeshStandardMaterial).map((m) => [m.transparent, m.depthWrite]);
    expect(see).toEqual([[false, true], [true, false], [false, true], [true, true]]);
  });

  it("casts a shadow where the thing does at times, though it doesn't as the level opens", () => {
    const [door, flame] = [new Group().add(box()), box()];
    faderOf(door, "door", true);
    expect((standIns(scene(door, flame)) as Mesh[]).map((s) => s.castShadow)).toEqual([true, true, false]);
  });

  it("asks once for what a kind will wear, however many things are of it, and for each of several", () => {
    const wood = new MeshStandardMaterial();
    let times = 0;
    const ghost = (m: Material) => (times++, Object.assign(m.clone(), { transparent: true }));
    const glow = new MeshStandardMaterial();
    const [a, b] = [new Group().add(box(wood), box(wood)), new Group().add(box(wood))];
    willWear(a, ghost);
    willWear(b, ghost, () => glow);
    const worn = (standIns(scene(a, b)) as Mesh[]).map((s) => s.material);
    expect(times).toBe(1);
    expect(worn).toHaveLength(3);
    expect(worn).toEqual(expect.arrayContaining([wood, glow]));
  });

  it("is drawn in a copy of a material that is switched off for now", () => {
    const glow = Object.assign(new MeshStandardMaterial({ color: "#aabbcc" }), { visible: false });
    const stands = standIns(scene(box(glow), Object.assign(box(glow), { receiveShadow: true }))) as Mesh[];
    expect(stands.map((s) => (s.material as MeshStandardMaterial).visible)).toEqual([true, true]);
    expect(stands[0]!.material).toBe(stands[1]!.material);
    expect((stands[0]!.material as MeshStandardMaterial).color.getHex()).toBe(0xaabbcc);
    expect(glow.visible).toBe(false);
  });

  it("shares the bones, and the places of what is drawn many times", () => {
    const skinned = new SkinnedMesh(new BoxGeometry(), new MeshStandardMaterial());
    skinned.bind(new Skeleton([new Bone()]));
    const many = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 19);
    const [a, b, c] = standIns(scene(skinned, many, new Points(new BoxGeometry(), new PointsMaterial())));
    expect((a as SkinnedMesh).skeleton).toBe(skinned.skeleton);
    expect(b).toMatchObject({ instanceMatrix: many.instanceMatrix, count: 1 });
    expect(c).toBeInstanceOf(Points);
  });

  it("has its whole numbers in 32 bits from the first, as the thing has them from then on", () => {
    const g = new BoxGeometry().setAttribute("skinIndex", new BufferAttribute(new Uint16Array(96).fill(3), 4));
    g.setAttribute("tone", new BufferAttribute(new Uint8Array(96), 4, true));
    const thing = new Mesh(g, new MeshStandardMaterial());
    const [stand] = standIns(scene(thing)) as Mesh[];
    expect(layout(stand!)).toEqual(layout(thing));
    expect(g.attributes.skinIndex!.array).toEqual(new Uint32Array(96).fill(3));
    expect(g.attributes.tone!.array).toBeInstanceOf(Uint8Array);
  });

  it("is laid out in memory as the thing is, where its numbers lie side by side", () => {
    const data = new InterleavedBuffer(new Int8Array(40), 8);
    const g = new BufferGeometry().setAttribute("position", new InterleavedBufferAttribute(data, 3, 0, true)).setAttribute("normal", new InterleavedBufferAttribute(data, 3, 4, true));
    const { position, normal } = (standIns(scene(new Mesh(g, new MeshStandardMaterial())))[0] as Mesh).geometry.attributes as Record<string, InterleavedBufferAttribute>;
    expect(position!.data).toBe(normal!.data);
    expect(position!.data).toMatchObject({ stride: 8, count: 3 });
    expect([position!.offset, normal!.offset, normal!.normalized, normal!.array.constructor]).toEqual([0, 4, true, Int8Array]);
  });

  it("has one of what is laid out for each time a thing is drawn, as the prints in snow are", () => {
    const g = new InstancedBufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(12), 3)).setAttribute("spot", new InterleavedBufferAttribute(new InstancedInterleavedBuffer(new Float32Array(90), 9), 4, 0));
    const { spot } = (standIns(scene(new Mesh(g, new MeshStandardMaterial())))[0] as Mesh).geometry.attributes as Record<string, InterleavedBufferAttribute>;
    expect(spot!.data).toMatchObject({ isInstancedInterleavedBuffer: true, stride: 9, count: 1 });
  });

  it("is put in a few at a time, and is gone once all have been drawn", () => {
    const into = new Scene();
    const stands = Array.from({ length: 5 }, () => box());
    const next = drawnInTurn(into, stands, 2);
    const seen: Object3D[][] = [];
    while (!next()) seen.push([...into.children[0]!.children]);
    expect(seen).toEqual([stands.slice(0, 2), stands.slice(2, 4), stands.slice(4)]);
    expect(into.children).toHaveLength(0);
    expect(next()).toBe(true);
  });

  it("is let go of with the scene it was for, and what it wore is kept", () => {
    const [into, wood] = [new Scene(), new MeshStandardMaterial()];
    const trees = new InstancedMesh(new BoxGeometry(), wood, 3);
    const stands = standIns(scene(box(wood), trees)) as Mesh[];
    drawnInTurn(into, stands, 2)();
    const gone: string[] = [];
    for (const s of stands) {
      s.geometry.addEventListener("dispose", () => gone.push("shape"));
      s.addEventListener("dispose", () => gone.push("stand"));
    }
    wood.addEventListener("dispose", () => gone.push("wood"));
    // The trees are still there, and so are their places.
    trees.instanceMatrix.addEventListener("dispose" as never, () => gone.push("places"));
    discard(stands);
    expect(gone).toEqual(["shape", "stand", "shape", "stand"]);
    expect(into.children).toHaveLength(0);
  });
});
