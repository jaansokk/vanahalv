// What a figure that turns to water wears and is drawn with: made once for all of them, ready before anybody turns.

import { Bone, BoxGeometry, Group, Mesh, MeshStandardMaterial, Skeleton, SkinnedMesh } from "three";
import { describe, expect, it } from "vitest";
import type { Water } from "../lib/level/melting";
import { glowMaterial } from "./glow";
import { standIns } from "./gpu/standIns";
import { Icy, iceBelow, mayMelt, ownAbove, sampleIce } from "./ice";
import { cracksOf } from "./LevelIce";

const cloth = new MeshStandardMaterial({ color: "#402030" });
/** A figure of one skinned mesh and its glow, with something hung on it. */
function figure(worn = cloth) {
  const body = new SkinnedMesh(new BoxGeometry(), worn);
  body.bind(new Skeleton([new Bone()]));
  const hung = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  for (const m of [body, hung]) Object.assign(m, { castShadow: true, receiveShadow: true });
  return { root: new Group().add(body, hung, new Mesh(new BoxGeometry(), glowMaterial)), body, hung };
}
const water = (clear: number, melt = 0): Water => ({ clear, melt, to: null, since: -1 });
const ices = (root: Group) => root.children.filter((o) => (o as Mesh).material === iceBelow()) as Mesh[];

describe("a figure that turns to water", () => {
  it("wears its own surface down to the line and has its ice beside it, in the same pose, until it is put back", () => {
    const { root, body, hung } = figure();
    const was = hung.material;
    const icy = new Icy(root, { x: 1, y: 0, z: 2 }, 1.7);
    icy.show(water(0.5));
    expect([body.material, hung.material]).toEqual([ownAbove(cloth), ownAbove(was as MeshStandardMaterial)]);
    const [skinned, plain] = ices(root);
    let gone = 0;
    for (const ice of [skinned!, plain!]) ice.addEventListener("dispose", () => gone++);
    expect(skinned).toMatchObject({ skeleton: body.skeleton, castShadow: false, visible: true });
    expect(plain!.geometry).toBe(hung.geometry);
    icy.dispose();
    expect([body.material, hung.material]).toEqual([cloth, was]);
    expect(root.children).toHaveLength(3);
    // Three lets go of what it has of a mesh only then, as the ice's material stays.
    expect(gone).toBe(2);
  });

  it("is drawn in one material for its ice, and one for each surface, whoever turns", () => {
    const [a, b] = [figure(), figure()];
    for (const f of [a, b]) new Icy(f.root, { x: 0, y: 0, z: 0 }, 1.7);
    expect(a.body.material).toBe(b.body.material);
    expect(new Set([...ices(a.root), ...ices(b.root)].map((m) => m.material)).size).toBe(1);
  });

  it("is out of the picture where nothing of it is left to see: its ice before the line comes, and its own surface once all is ice", () => {
    const { root, body } = figure();
    const icy = new Icy(root, { x: 0, y: 0, z: 0 }, 1.7);
    icy.show(water(0));
    expect(ices(root).map((m) => m.visible)).toEqual([false, false]);
    expect(body.layers.mask).toBe(1);
    icy.show(water(1));
    expect(ices(root).map((m) => m.visible)).toEqual([true, true]);
    expect(body.layers.mask).toBe(0);
    icy.show(water(1, 1));
    expect(ices(root).map((m) => m.visible)).toEqual([false, false]);
    icy.dispose();
    expect(body.layers.mask).toBe(1);
  });

  it("has all it will wear ready while the level opens, hidden too, and for those who may turn only", () => {
    const { root, body, hung } = figure();
    body.visible = false;
    expect(sampleIce()).toEqual([]);
    const forget = mayMelt(() => root);
    const samples = standIns(new Group(), sampleIce()) as Mesh[];
    new Icy(root, { x: 0, y: 0, z: 0 }, 1.7).show(water(0.5));
    // A shader is made for who casts and takes shadows too, so each of them stands in just as it is in play.
    const how = (m: Mesh) => [m.type, (m.material as MeshStandardMaterial).uuid, m.castShadow, m.receiveShadow];
    for (const worn of [hung, ...ices(root)]) expect(samples.map(how)).toContainEqual(how(worn));
    expect(samples.map(how)).toContainEqual(["SkinnedMesh", ownAbove(cloth).uuid, true, true]);
    forget();
    expect(sampleIce()).toEqual([]);
  });

  it("gives up what it wore with the surface it was made from", () => {
    const worn = new MeshStandardMaterial();
    const before = ownAbove(worn);
    worn.dispose();
    expect(ownAbove(worn)).not.toBe(before);
  });
});

describe("the cracks in a sheet of ice", () => {
  it("run each its own way across it, the same each time", () => {
    const sheet = { half: { x: 2, z: 1 }, seed: 0.37 };
    const cracks = cracksOf(sheet);
    expect(cracks).toEqual(cracksOf(sheet));
    expect(new Set(cracks.map((c) => c.x.toFixed(3))).size).toBe(4);
    for (const { x, z, off } of cracks) {
      expect(Math.hypot(x, z)).toBeCloseTo(1);
      expect(Math.abs(off)).toBeLessThanOrEqual(0.75);
    }
  });
});
