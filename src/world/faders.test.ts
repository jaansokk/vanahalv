import { BoxGeometry, Group, Layers, Mesh, MeshBasicMaterial, MeshStandardMaterial } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { CLEAR, faderOf, faders, fadeTo, SHADED_BY, unfade } from "./faders";
import { standIns } from "./gpu/standIns";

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

  it("has both its materials known while the level opens, also where it has faded away by then", () => {
    for (const gone of [0, 1]) {
      const { wood, meshes, fader } = roof();
      fadeTo(fader, 0.5);
      const through = meshes[0]!.material;
      fadeTo(fader, gone);
      const known = standIns(meshes[0]!.parent!).map((m) => (m as Mesh).material);
      expect(new Set(known)).toEqual(new Set([wood, through]));
      expect(known).toHaveLength(2);
    }
  });

  it("takes a door's shadow with it", () => {
    const { meshes, fader } = roof(true);
    fadeTo(fader, 1);
    expect(meshes.map(shades)).toEqual([false, false]);
    unfade(fader);
    expect(meshes.map(shades)).toEqual([true, true]);
  });

  it("takes the smoke over a roof with it, which has no second material", () => {
    const smoke = Object.assign(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true })), { userData: CLEAR });
    const own = smoke.material;
    const fader = faderOf(new Group().add(smoke), "roof", false);
    expect(fader.meshes).toEqual([]);
    fadeTo(fader, 0.25);
    expect(smoke.material).toBe(own);
    expect(own).toMatchObject({ transparent: true, opacity: 0.75 });
    fadeTo(fader, 1);
    expect(seen(smoke)).toBe(false);
    unfade(fader);
    expect([own.opacity, seen(smoke)]).toEqual([1, true]);
  });
});
