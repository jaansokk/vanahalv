import { Color, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Material, type MeshStandardMaterial, type Texture } from "three";
import { strawUrl, textureUrl } from "../lib/assets";
import { Lit } from "./gpu/lit";
import { bumped, ease, sFbm, sFbmOver, sNoise, tsl, type N } from "./gpu/tsl";

const { Fn, If, abs, attribute, cameraViewMatrix, dFdx, dFdy, dot, exp2, float, floor, fract, fwidth, length, log2, materialColor, max, min, mix, modelWorldMatrix, normalGeometry, normalView, normalize, positionGeometry, positionLocal, positionWorld, pow, property, referenceAttribute, sqrt, step, texture, uniform, vec2, vec3, vec4 } = tsl;

// Surfaces for the slice, added to the game's lit material (./gpu/lit.ts) so lighting, shadows and fog still work.
// - Procedural: colour, grain, patches and bump from 3D noise in the shader.
// - Photo: CC0 Poly Haven maps (colour, normal, roughness), sampled triplanar in world space,
//   since the primitives have no usable UVs. Procedural patches break up the tiling.
// - Straw: one picture of thatch, lying down each slope by coordinates of the geometry's own.

export interface SurfaceOptions {
  /** Base, variation and accent colours (moss, lichen, litter or bark marks). */
  colors: [string, string, string];
  /** Noise frequency, cycles per metre. */
  scale: number;
  /** Per-axis multiplier on the frequency, to stretch the grain, such as along a trunk. */
  stretch?: [number, number, number];
  /**
   * Sample in object space, so the grain follows the object, or in world space. `piece` samples each
   * piece of a made asset in its own space, by its `grain` attribute (../lib/made/kit.ts), so a
   * board's grain runs along the board however it lies, and no two boards look the same.
   */
  space?: "object" | "world" | "piece";
  /** Bump height in metres. */
  bump: number;
  /** How much of the surface the accent covers, 0 to 1, and its patch frequency. */
  accent?: number;
  accentScale?: number;
  /** Strength of the fine grain, 0 to 1. */
  detail?: number;
  roughness?: [number, number];
  /** White bark with dark horizontal marks, darker towards the root. */
  birch?: boolean;
  vertexColors?: boolean;
  /** A made asset's piece that thins out: its tone says how much of it there is, from 0, none, to 1, in ragged patches between, and not how light it is. */
  fades?: boolean;
  /** Old straw thatch, from a picture of its own that lies as the geometry's `lay` says. `colors[0]` is its colour and `colors[2]` its patches'. It takes the place of the grain, so `scale`, `stretch` and `detail` do nothing. */
  straw?: boolean;
  /** How far its grain has moved along x by now, in metres, as running water's (./made/water.ts): a node of the shader. */
  runs?: N;
  /** Moss over it, thickest on top and coming down its sides in tongues. */
  mossy?: boolean;
  /** A photo texture set, in world space. `colors[0]` tints it and `colors[2]` tints the accent patches. */
  photo?: PhotoTexture;
}

export interface PhotoTexture {
  /** Folder and file prefix under assets/textures/polyhaven/. */
  id: string;
  /** Metres covered by one tile of the texture. */
  tile: number;
  normalScale?: number;
}

/** Metres of roof one tile of the straw's picture covers, across the stalks and down them. It was made for 2 by 2: longer stalks show better which way the slope falls. */
const STRAW_TILE = [2, 2.8] as const;

const loader = new TextureLoader();
const cache = new Map<string, Texture>();

/** How many of the surfaces' pictures are on their way. */
let coming = 0;
/** Whether all the surfaces' pictures asked for so far are here, or can't be had. */
export const picturesHere = (): boolean => coming === 0;

function load(url: string, color: boolean): Texture {
  const hit = cache.get(url);
  if (hit) return hit;
  coming++;
  const here = () => void coming--;
  const t = loader.load(url, here, undefined, here);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  cache.set(url, t);
  return t;
}

export function photoMaps(id: string) {
  return {
    map: load(textureUrl(id, "diff"), true),
    normal: load(textureUrl(id, "nor_gl"), false),
    rough: load(textureUrl(id, "rough"), false),
  };
}

/** Asks for the photos that every country has, its ground's, its stones' and its trees', before any of it is made. */
export const askForPhotos = (): void => ["forrest_ground_03", "lichen_rock", "pine_bark"].forEach(photoMaps);

/** The picture of straw's mean colour: what stands out from it is laid over the surface's own. */
const STRAW_MEAN = [0.234, 0.177, 0.123] as const;
/** The two greens of the land's moss (./landscape/groundMaterial.ts). */
const MOSS = [[0.04, 0.06, 0.013], [0.105, 0.132, 0.026]] as const;

/**
 * Where on a surface a point is, for its pattern. Something drawn many times over in its own space starts each from
 * another place, or they would all look alike.
 */
const patternAt = Fn((_: N, builder: N) =>
  builder.object.isInstancedMesh ? (positionGeometry as N).add((referenceAttribute("instanceMatrix", "mat4") as N).element(3).xyz.mul(0.37)) : positionLocal,
) as N;

/**
 * Which way a surface faces in the world, for where a photo and moss lie on it. Turned and stretched as its points
 * are: on a stone that is wider than it is high the true one turns further up, and the stones were lit by this.
 */
const facingAt = Fn((_: N, builder: N) => {
  const own: N = vec4(normalGeometry, 0);
  const placed: N = builder.object.isInstancedMesh ? (referenceAttribute("instanceMatrix", "mat4") as N).mul(own) : own;
  return normalize((modelWorldMatrix as N).mul(vec4(placed.xyz, 0)).xyz);
}) as N;

/** What a surface's shader works out with its colour, for its roughness, its bumps and its glow to go by. */
export interface Worked {
  /** The middling grain and the accent patches, from 0 to 1. */
  mid: N;
  fine: N;
  accent: N;
}
const worked = new WeakMap<Material, Worked>();
/** What `m`, a surface's material, works out with its colour. */
export const workedOf = (m: Material): Worked => worked.get(m)!;

export function surfaceMaterial(o: SurfaceOptions): MeshStandardMaterial {
  const m = new Lit({ color: "#ffffff", vertexColors: o.vertexColors ?? false });
  m.name = "surface";
  const colour = (c: string) => uniform(new Color(c)) as N;
  const [uA, uB, uC] = [colour(o.colors[0]), colour(o.colors[1]), colour(o.colors[2])];
  const number = (v: number) => uniform(v) as N;
  const accent = number(o.accent ?? 0);
  const accentScale = number(o.accentScale ?? 1);
  const rough = uniform(new Vector2(...(o.roughness ?? [0.85, 1]))) as N;
  const grain = attribute("grain", "vec4") as N;
  const at: N = o.space === "piece" ? grain.xyz : o.space === "world" ? positionWorld : patternAt().toVarying();
  // Worked out with the colour, which comes first in a material, and read by what comes after it.
  const mid = property("float", "surfMid") as N;
  const fine = property("float", "surfFine") as N;
  const acc = property("float", "surfAccent") as N;
  const height = property("float", "surfHeight") as N;
  worked.set(m, { mid, fine, accent: acc });

  const accentOf = (patchN: N): N => ease(float(1).sub(accent), float(1.12).sub(accent), patchN).mul(step(0.001, accent));
  const maps = o.photo && photoMaps(o.photo.id);
  // Asked for now, and not as the shader is made, which is too late for a level to wait for it.
  const stalks = o.straw && load(strawUrl(), true);
  if (maps && o.space !== "world") throw new Error("Photo textures are sampled in world space");
  // A photo lies on each of the three planes of the world, and shows by how far the surface faces it.
  const facing: N = facingAt().toVarying().normalize().toVar();
  const weights = property("vec3", "surfWeights") as N;
  const photoAt: N = maps && at.mul(1 / o.photo!.tile);
  const onThree = (map: Texture): N => (texture(map, photoAt.zy) as N).rgb.mul(weights.x).add((texture(map, photoAt.xz) as N).rgb.mul(weights.y)).add((texture(map, photoAt.xy) as N).rgb.mul(weights.z));

  const painted = Fn(() => {
    const surf: N = vec3(0).toVar();
    const alpha: N = float(1).toVar();
    fine.assign(0.5);
    if (stalks) {
      // From the play camera a stalk is thinner than a pixel, and the straw would run together into one flat
      // colour. So the further off it is, the larger the picture lies, up to eight times, one size melting
      // into the next. Two sizes mixed are flatter than either, which the square root makes up for.
      const lay = attribute("lay", "vec2") as N;
      const [dx, dy] = [(dFdx(lay) as N).toVar(), (dFdy(lay) as N).toVar()];
      const picture = texture(stalks) as N;
      const larger: N = log2(length(vec2(dx.x, dy.x)).div(0.0047)).clamp(0, 3).toVar();
      const next: N = ease(0.2, 0.8, fract(larger)).toVar();
      // The straw about its mean. A picture not loaded yet is clear, and adds nothing. The gradients are given,
      // because the size jumps between neighbouring pixels.
      const straw = (times: N): N => {
        const by: N = vec2(1 / STRAW_TILE[0], 1 / STRAW_TILE[1]).div(exp2(times)).toVar();
        const s: N = picture.sample(lay.mul(by)).grad(dx.mul(by), dy.mul(by)).toVar();
        return s.rgb.div(vec3(...STRAW_MEAN)).sub(s.a);
      };
      const stalk: N = mix(straw(floor(larger)), straw(floor(larger).add(1)), next).div(sqrt(next.mul(next).add(next.oneMinus().mul(next.oneMinus())))).toVar();
      // Half its own changes of hue: on our greyer straw the whole of them turns the pale stalks blue.
      stalk.assign(max(vec3(0), mix(vec3(dot(stalk, vec3(1 / 3))), stalk, 0.5).mul(0.8).add(1)));
      mid.assign(min(float(1), stalk.g.mul(0.5)));
      acc.assign(accentOf(sNoise(at.mul(accentScale).add(5.2)).mul(0.6).add(sNoise(at.mul(accentScale).mul(2.3).add(1.3)).mul(0.4))));
      surf.assign(mix(uA, uC, acc).mul(stalk));
      height.assign(mid);
    } else {
      const sp: N = (o.runs ? at.sub(vec3(o.runs, 0, 0)) : at).mul(uniform(new Vector3(...(o.stretch ?? [1, 1, 1]))) as N).mul(number(o.scale)).toVar();
      // Fade fine grain where it would shimmer: when one pixel covers many cycles.
      const width: N = length(fwidth(sp)).toVar();
      const fineShows: N = ease(0.06, 0.2, width).oneMinus().mul(number(o.detail ?? 1)).toVar();
      const midShows: N = ease(0.4, 1.2, width).oneMinus().toVar();
      // What is too small to show a grain, as needles from afar, doesn't read it either.
      mid.assign(0.5);
      If(midShows.greaterThan(0), () => void mid.assign(mix(0.5, sFbm(sp), midShows)));
      If(fineShows.greaterThan(0), () => void fine.assign(mix(0.5, sNoise(sp.mul(5.7)).mul(0.5).add(sNoise(sp.mul(12.3).add(3.1)).mul(0.5)), fineShows)));
      acc.assign((o.accent ?? 0) > 0 ? accentOf(sFbmOver(at.mul(accentScale).add(vec3(5.2, 1.3, 8.4)), float(1).sub(accent))) : 0);
      height.assign(mid.mul(0.75).add(fine.mul(0.25)).add(acc.mul(0.25)));
      if (maps) {
        const w: N = pow(abs(facing), vec3(4)).toVar();
        weights.assign(w.div(w.x.add(w.y).add(w.z)));
        // The photo, tinted, with large soft variation and accent patches over it.
        surf.assign(onThree(maps.map).mul(uA).mul(mix(0.78, 1.15, mid)).mul(mix(vec3(1), uC, acc)));
      } else surf.assign(mix(mix(uA, uB, ease(0.3, 0.7, mid)), uC, acc));
      if (o.birch) {
        // Dark horizontal lenticels and blotches on white bark, black towards the root.
        const marks = ease(0.66, 0.74, sNoise(at.mul(vec3(7, 46, 7))));
        const blotch = ease(0.62, 0.7, sFbm(at.mul(vec3(2.2, 0.9, 2.2))));
        const dark: N = max(marks, blotch.mul(0.85)).toVar();
        surf.assign(mix(uC.mul(1.4), mix(surf, uC, dark), ease(0.1, 1.3, positionGeometry.y)));
        height.addAssign(dark.mul(0.4));
      }
      surf.mulAssign(mix(0.82, 1.12, fine));
      if (o.mossy) {
        const mossy = ease(0.12, 0.4, facing.y.mul(0.8).add(sFbm((positionWorld as N).mul(2.4).add(11)).sub(0.5).mul(1.5)));
        const moss = mix(vec3(...MOSS[0]), vec3(...MOSS[1]), sNoise((positionWorld as N).mul(5.3))).mul(mix(0.75, 1.2, sNoise((positionWorld as N).mul(23))));
        surf.assign(mix(surf, moss, mossy));
      }
    }
    const tone: N = grain.w;
    if (o.fades) alpha.assign(ease(0.2, 0.8, tone.add(mid.sub(0.5).mul(0.7).add(fine.sub(0.5).mul(0.4)).mul(4).mul(tone).mul(tone.oneMinus()))));
    else if (o.space === "piece") surf.mulAssign(tone);
    return vec4(surf, alpha);
  }) as N;
  m.colorNode = (materialColor as N).mul(painted());
  m.roughnessNode = mix(rough.x, rough.y, maps ? onThree(maps.rough).g : mid);
  if (maps) {
    // Triplanar normal map with the whiteout blend (Ben Golus), in world space, then to view space.
    const by = o.photo!.normalScale ?? 1;
    const relief = (uv: N, n: N): N => {
      const t: N = (texture(maps.normal, uv) as N).xyz.mul(2).sub(1).toVar();
      return vec3(t.xy.mul(by).add(n.xy), abs(t.z).mul(n.z));
    };
    const bent = relief(photoAt.zy, facing.zyx).zyx.mul(weights.x).add(relief(photoAt.xz, facing.xzy).xzy.mul(weights.y)).add(relief(photoAt.xy, facing).mul(weights.z));
    m.normalNode = (cameraViewMatrix as N).mul(vec4(normalize(bent), 0)).xyz.normalize();
  } else m.normalNode = bumped(normalView, height.mul(number(o.bump)));
  // The fog, which three lays on by distance alone. A stair going down or a shaft has no lit mist in it,
  // so what a made asset paints as lying in the dark, by its tone, takes only a share of the fog. Else the
  // dark end of a cellar, furthest from the camera, would be the palest thing in the picture.
  if (o.space === "piece" && !o.fades) m.foggedNode = mix(0.4, 1, ease(0.05, 0.3, grain.w));
  return m as unknown as MeshStandardMaterial;
}

/** The project's surfaces, made once and shared. */
export const surfaces = {
  // Pine bark, Dimitrios Savva, Poly Haven, CC0.
  bark: (more: Pick<SurfaceOptions, "mossy"> = {}) =>
    surfaceMaterial({
      ...more,
      colors: ["#e6d8ca", "#ffffff", "#a9c08a"],
      scale: 1.5,
      space: "world",
      bump: 0,
      accent: 0.25,
      accentScale: 1.3,
      roughness: [0.7, 1],
      photo: { id: "pine_bark", tile: 1.1, normalScale: 1.2 },
    }),
  needles: () =>
    surfaceMaterial({
      colors: ["#2d4430", "#0f1a11", "#5a6232"],
      scale: 8,
      bump: 0.05,
      accent: 0.22,
      accentScale: 0.9,
      roughness: [0.8, 0.95],
    }),
  birchBark: () =>
    surfaceMaterial({
      colors: ["#e3ded1", "#c4bdac", "#1d1b18"],
      scale: 3,
      bump: 0.006,
      birch: true,
      roughness: [0.7, 0.9],
    }),
  leaves: () =>
    surfaceMaterial({
      colors: ["#6b7b36", "#45561f", "#9a8f3a"],
      scale: 5,
      bump: 0.04,
      accent: 0.2,
      accentScale: 0.8,
      roughness: [0.75, 0.95],
    }),
  bush: () =>
    surfaceMaterial({
      colors: ["#3b4b2c", "#232f1b", "#57502d"],
      scale: 6,
      bump: 0.04,
      accent: 0.2,
      accentScale: 1.2,
    }),
  // Lichen rock, Rico Cilliers, Poly Haven, CC0.
  stone: (more: Pick<SurfaceOptions, "vertexColors"> = {}) =>
    surfaceMaterial({
      ...more,
      colors: ["#f2f0ea", "#ffffff", "#b8c49a"],
      scale: 1.2,
      space: "world",
      bump: 0,
      accent: 0.2,
      accentScale: 1.1,
      roughness: [0.6, 1],
      photo: { id: "lichen_rock", tile: 1.6, normalScale: 1.3 },
    }),
  // The landscape's boulders, of the grey of the made things' fieldstone (../lib/made/surfaces.ts).
  fieldstone: (more: Pick<SurfaceOptions, "mossy"> = {}) =>
    surfaceMaterial({
      ...more,
      colors: ["#8d8a81", "#66645d", "#9da487"],
      scale: 4,
      space: "world",
      bump: 0.02,
      accent: 0.24,
      accentScale: 1.5,
      roughness: [0.85, 1],
    }),
  // Forest ground 03, with pine needles, Rob Tuytel, Poly Haven, CC0.
  ground: () =>
    surfaceMaterial({
      colors: ["#ffffff", "#ffffff", "#9fb889"],
      scale: 0.25,
      space: "world",
      bump: 0,
      accent: 0.4,
      accentScale: 0.22,
      vertexColors: true,
      roughness: [0.75, 1],
      photo: { id: "forrest_ground_03", tile: 2.4, normalScale: 1 },
    }),
  canvas: () =>
    surfaceMaterial({
      colors: ["#d4c8ac", "#bcae90", "#8f7f62"],
      scale: 9,
      bump: 0.004,
      accent: 0.15,
      accentScale: 1.4,
      detail: 0.6,
    }),
};
