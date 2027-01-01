import { BoxGeometry, Group, Layers, Mesh, MeshStandardMaterial } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { faderOf, faders, fadeTo, SHADED_BY, standIns, unfade } from "./faders";

afterEach(() => faders.clear());

const roof = (withShadows = false) => {
  const [wood, group] = [new MeshStandardMaterial({ color: "#885533" }), new Group()];
  const meshes = [new Mesh(new BoxGeometry(), wood), new Mesh(new BoxGeometry(), wood)];
  for (const m of meshes) m.castShadow = true;
  group.add(...meshes);
  const fader = faderOf(group, "roof", withShadows);
  faders.add(fader);
  return { wood, meshes, fader };
};
/** Whether the picture's camera looks at it, and the light's for its shadow. */
const seen = (m: Mesh) => m.layers.test(new Layers());
const shades = (m: Mesh) => {
  const light = new Layers();
  light.mask = SHADED_BY;
  return m.castShadow && m.layers.test(light);
};

describe("what fades", () => {
  it("is see-through only while it fades, by a material of its own that is never changed back", () => {
    const { wood, meshes, fader } = roof();
    const version = wood.version;
    fadeTo(fader, 0.5);
    const through = meshes[0]!.material as MeshStandardMaterial;
    expect(through).not.toBe(wood);
    expect(meshes[1]!.material).toBe(through);
    expect(through).toMatchObject({ transparent: true, depthWrite: false, opacity: 0.5 });
    expect(through.color.getHex()).toBe(wood.color.getHex());
    fadeTo(fader, 0);
    expect(meshes.map((m) => m.material)).toEqual([wood, wood]);
    expect(wood).toMatchObject({ transparent: false, depthWrite: true, opacity: 1, version });
  });

  it("isn't drawn once it has gone, and still shades what is under it", () => {
    const { meshes, fader } = roof();
    fadeTo(fader, 0.99);
    expect(meshes.map(seen)).toEqual([true, true]);
    fadeTo(fader, 1);
    expect(meshes.map(seen)).toEqual([false, false]);
    expect(meshes.map(shades)).toEqual([true, true]);
    fadeTo(fader, 0.99);
    expect(meshes.map(seen)).toEqual([true, true]);
  });

  it("takes a door's shadow with it", () => {
    const { meshes, fader } = roof(true);
    fadeTo(fader, 1);
    expect(meshes.map(shades)).toEqual([false, false]);
    unfade(fader);
    expect(meshes.map(shades)).toEqual([true, true]);
  });

  it("has a triangle of no size stand in for each of its materials, made as what wears it", () => {
    const { wood, meshes } = roof();
    meshes[0]!.receiveShadow = true;
    const stands = standIns().children as Mesh[];
    expect(stands.map((s) => (s.material as MeshStandardMaterial).transparent)).toEqual([false, true]);
    expect(stands[0]!.material).toBe(wood);
    for (const s of stands) {
      expect(s).toMatchObject({ receiveShadow: true, castShadow: true, frustumCulled: false });
      const made = (m: Mesh) => Object.entries(m.geometry.attributes).map(([name, a]) => [name, a.array.constructor, a.itemSize, a.normalized]);
      expect(made(s)).toEqual(made(meshes[0]!));
      expect(s.geometry.attributes.position!.count).toBe(3);
    }
  });
});
