// Every material the game draws with in a level can be built into a shader, and does each thing once.

import { Color, CubeDepthTexture, DataTexture, PointLight, Texture, type CanvasTexture, type Material } from "three";
import { NodeMaterial } from "three/webgpu";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SURFACES, type SurfaceId } from "../../lib/made/surfaces";
import { skyMaterial } from "../Atmosphere";
import { bandMaterial } from "../Backdrop";
import { grainMaterial } from "../Burst";
import { clothingMaterial } from "../Elli";
import { driftMaterial } from "../Fire";
import { grassMaterial as swayMaterial } from "../Forest";
import { glowMaterial } from "../glow";
import { groundMaterial } from "../landscape/groundMaterial";
import { waterMaterial } from "../landscape/Landscape";
import { grassMaterial, leafMaterial } from "../landscape/plants";
import { materialOf, lightMaterial } from "../made/materials";
import { mistMaterial } from "../Mist";
import { starMaterial } from "../Stars";
import { surfaces } from "../surface";
import { built, complaints, type Extra } from "./building";
import { roundShadow } from "./roundShadow";
import { tsl, type N } from "./tsl";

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

  it("fire and smoke, the stars, and the camp's grass", () => {
    const tone = new Color();
    const { vertex, fragment } = sound(driftMaterial({ life: 7, rise: 5, spread: 1, size: [0.5, 3], color0: tone, color1: tone }).m, { aFrom: 3, aSeed: 1, aOut: 2 });
    // Many sheets lie over one another, so their noise is read, and their colour and fog are worked out at the corners.
    expect(fragment).toContain("texture_3d<f32>");
    expect(calls(fragment, "exp")).toBe(0);
    expect(vertex).toContain("exp(");
    sound(starMaterial().m, { aAt: 3, aSize: 1 });
    sound(swayMaterial(), { color: 3 }, true);
  });

  it("the shadows of a light that shines all round", () => {
    const { shadow } = new PointLight();
    const m = new NodeMaterial();
    m.fragmentNode = tsl.vec4(tsl.vec3(roundShadow({ depthTexture: new CubeDepthTexture(8), bd3D: tsl.positionLocal, distance: (tsl.positionLocal as N).length(), shadow })), 1);
    expect(calls(sound(m).fragment, "textureSampleCompare")).toBe(5);
  });
});
