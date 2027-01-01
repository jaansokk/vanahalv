// Every material the game draws with in a level can be built into a shader, and does each thing once.

import { DataTexture, MeshStandardMaterial, Texture, type CanvasTexture, type Material } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SURFACES, type SurfaceId } from "../../lib/made/surfaces";
import { skyMaterial } from "../Atmosphere";
import { bandMaterial } from "../Backdrop";
import { grainMaterial } from "../Burst";
import { clothingMaterial } from "../Elli";
import { glowMaterial } from "../glow";
import { iceBelow, ownAbove } from "../ice";
import { groundMaterial } from "../landscape/groundMaterial";
import { waterMaterial } from "../landscape/Landscape";
import { grassMaterial, leafMaterial } from "../landscape/plants";
import { iceMaterial } from "../LevelIce";
import { materialOf, lightMaterial } from "../made/materials";
import { ringMaterial, runMaterial } from "../Meltwater";
import { mistMaterial } from "../Mist";
import { surfaces } from "../surface";
import { built, complaints, type Extra } from "./building";

beforeAll(() => {
  // Pictures are only asked for here, and never come.
  vi.stubGlobal("document", { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) });
});

/** Builds it, with nothing for three to complain about. */
function sound(m: Material, extra?: Extra, many?: boolean) {
  const b = built(m, extra, many);
  expect(complaints).toEqual([]);
  expect(b.fragment).toContain("fn main(");
  // A loop costs many times what is in it: see ./README.md.
  expect(b.fragment).not.toMatch(/\b(for|while|loop)\s*[({]/);
  return b;
}
/** How often `name` is worked out in a shader's main part. */
const calls = (fragment: string, name: string) => fragment.slice(fragment.indexOf("fn main(")).split(`${name}(`).length - 1;

describe("the materials of a level, built for WebGPU", () => {
  it.each(Object.keys(SURFACES) as SurfaceId[])("%s", (id) => {
    const { fragment } = sound(materialOf(id), { grain: 4 });
    // The large grain shapes the colour, the shine and the bumps, and is worked out once for all three. Accent patches have one of their own, and so do a birch's.
    expect(calls(fragment, "sFbm")).toBe(SURFACES[id].accent || SURFACES[id].birch ? 2 : 1);
    // What the noise is made of is read, as working it out was a third of what a room cost to draw.
    expect(fragment).toContain("texture_3d<f32>");
    if (SURFACES[id].glow) sound(lightMaterial(id), { grain: 4 });
  });

  it.each(Object.entries(surfaces))("%s, of the older buildings and plants", (_, make) => {
    sound(make(), {}, true);
    sound(make());
  });

  it.each([[false, false], [true, false], [false, true], [true, true]])("land, with peat %s and with snow %s", (peat, snow) => {
    const { fragment } = sound(groundMaterial(peat, snow), { kindsA: 4, kindsB: 4, way: 4, ...(peat ? { peat: 2 } : {}), ...(snow ? { snow: 2 } : {}) });
    // Its pebbles and noise are read from pictures made once. Only the swells of snow are worked out at each point.
    expect(calls(fragment, "noise2")).toBe(snow ? 2 : 0);
  });

  it("the land's water", () => {
    for (const kind of ["clear", "dark"] as const) {
      const { fragment } = sound(waterMaterial(kind), { depth: 1 });
      // Its slope, at two lengths of ripple, is worked out once for its clearness, the sky in it and the sun's path.
      expect(calls(fragment, "gRipple")).toBe(2);
    }
  });

  it("plants", () => {
    const card = new DataTexture(new Uint8Array(4), 1, 1) as Texture as CanvasTexture;
    sound(grassMaterial("#888888", 0.1), { color: 3 }, true);
    sound(leafMaterial(card), { color: 3 }, true);
  });

  it("Elli's clothes and glow, the sky, the picture behind, mist and dust", () => {
    sound(clothingMaterial().material);
    sound(glowMaterial);
    sound(skyMaterial().m);
    for (const low of [undefined, "behind-land", "open"] as const) sound(bandMaterial(new DataTexture(new Uint8Array(4), 1, 1), 2, true, low).m);
    sound(mistMaterial().m, { aOffset: 3, aScale: 1, aSeed: 1 });
    sound(grainMaterial().m, { aFrom: 3, aDrifts: 3, aGoes: 4, aIs: 4, aTone: 4 });
  });

  it.each([[0, false], [2, true], [4, false]])("a sheet of ice that gives back %i sources, with a leaf %s", (mirrors, leaf) => {
    const sheet = { at: { x: 1, z: 2 }, half: { x: 2, z: 1 }, top: 0, seed: 0.3 } as Parameters<typeof iceMaterial>[0];
    const { fragment } = sound(iceMaterial(sheet, mirrors, leaf ? { x: 1, z: 2 } : undefined).m, { rim: 1 });
    // Its noise is read. Only its bubbles are worked out at each point.
    expect(calls(fragment, "noise2")).toBe(0);
    expect(calls(fragment, "hash2")).toBe(4);
  });

  it("whoever turns to water, in any clothes, and the ice of them", () => {
    for (const worn of [new MeshStandardMaterial(), clothingMaterial().material, materialOf("linen")]) {
      const { vertex } = sound(ownAbove(worn), { grain: 4 });
      expect(vertex).toContain("iceAt");
    }
    const { fragment } = sound(iceBelow());
    // Where it ends is worked out once for its colour and for the light in it: two noises, and six for what is in it.
    expect(calls(fragment, "sNoise")).toBe(8);
  });

  it("their water and its rings", () => {
    sound(runMaterial(), { run: 3 });
    sound(ringMaterial());
  });
});
