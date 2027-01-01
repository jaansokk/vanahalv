import {
  Color,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  type Texture,
} from "three";
import { strawUrl, textureUrl } from "../lib/assets";
import { canBeCalm, seenOf } from "./steady";

// Surfaces for the slice, added to MeshStandardMaterial so lighting, shadows and fog still work.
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

function load(url: string, color: boolean): Texture {
  const hit = cache.get(url);
  if (hit) return hit;
  const t = loader.load(url);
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

const COMMON_VERTEX = /* glsl */ `
  varying vec3 vSurfPos;
  varying float vSurfY;
  #ifdef SURF_PIECE
    attribute vec4 grain;
    varying float vSurfTone;
  #endif
  #ifdef SURF_TEX
    varying vec3 vSurfNormal;
  #endif
  #ifdef SURF_MOSSY
    varying float vSurfUp;
    varying vec3 vSurfWorld;
  #endif
  #ifdef SURF_STRAW
    // Metres across the stalks and down them.
    attribute vec2 lay;
    varying vec2 vLay;
  #endif
`;

const SURF_VERTEX = /* glsl */ `
  #ifdef SURF_STRAW
    vLay = lay;
  #endif
  #ifdef SURF_PIECE
    vSurfPos = grain.xyz;
    vSurfTone = grain.w;
  #elif defined(SURF_OBJECT)
    vSurfPos = transformed;
    #ifdef USE_INSTANCING
      vSurfPos += instanceMatrix[3].xyz * 0.37;
    #endif
  #else
    vec4 surfW = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      surfW = instanceMatrix * surfW;
    #endif
    vSurfPos = (modelMatrix * surfW).xyz;
  #endif
  vSurfY = transformed.y;
  #ifdef SURF_TEX
    vec3 surfN = objectNormal;
    #ifdef USE_INSTANCING
      surfN = mat3(instanceMatrix) * surfN;
    #endif
    vSurfNormal = normalize(mat3(modelMatrix) * surfN);
  #endif
  #ifdef SURF_MOSSY
    vec3 surfUp = objectNormal;
    vec4 surfAt = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      surfUp = mat3(instanceMatrix) * surfUp;
      surfAt = instanceMatrix * surfAt;
    #endif
    vSurfUp = normalize(mat3(modelMatrix) * surfUp).y;
    vSurfWorld = (modelMatrix * surfAt).xyz;
  #endif
`;

const COMMON_FRAGMENT = /* glsl */ `
  varying vec3 vSurfPos;
  varying float vSurfY;
  #ifdef SURF_PIECE
    varying float vSurfTone;
  #endif
  uniform vec3 uSurfA;
  uniform vec3 uSurfB;
  uniform vec3 uSurfC;
  uniform vec3 uSurfStretch;
  uniform float uSurfScale;
  uniform float uSurfBump;
  uniform float uSurfAccent;
  uniform float uSurfAccentScale;
  uniform float uSurfDetail;
  uniform vec2 uSurfRough;
  #ifdef SURF_MOSSY
    varying float vSurfUp;
    varying vec3 vSurfWorld;
  #endif
  #ifdef SURF_TEX
    varying vec3 vSurfNormal;
    uniform sampler2D uSurfMap;
    uniform sampler2D uSurfNormalMap;
    uniform sampler2D uSurfRoughMap;
    uniform float uSurfTexScale;
    uniform float uSurfNormalScale;
    vec3 surfWeights(vec3 n) {
      vec3 w = pow(abs(n), vec3(4.0));
      return w / (w.x + w.y + w.z);
    }
    // Triplanar sample: project on the three axis planes and blend by the normal.
    vec3 surfTri(sampler2D t, vec3 p, vec3 w) {
      return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z;
    }
  #endif

  float sHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float sNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(sHash(i), sHash(i + vec3(1, 0, 0)), f.x),
                   mix(sHash(i + vec3(0, 1, 0)), sHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(sHash(i + vec3(0, 0, 1)), sHash(i + vec3(1, 0, 1)), f.x),
                   mix(sHash(i + vec3(0, 1, 1)), sHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  // How much of a pattern to draw, by how many of its cells a pixel covers (./steady.ts).
  #ifdef CALM
    #define sSeen(cells) ${seenOf("cells")}
  #else
    #define sSeen(cells) 1.0
  #endif
  float sFbm(vec3 p, float cells) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      #ifdef CALM
        // Each octave has twice the cells of the one before, so once one is too fine to see, the rest are left at their mean.
        float seen = sSeen(cells);
        if (seen <= 0.0) return v + a - 0.015625;
        v += a * mix(0.5, sNoise(p), seen);
        cells *= 2.03;
      #else
        v += a * sNoise(p);
      #endif
      p = p * 2.03 + vec3(13.1, 7.7, 3.3);
      a *= 0.5;
    }
    return v;
  }
  #ifdef SURF_STRAW
    varying vec2 vLay;
    uniform sampler2D uSurfStraw;
    // The picture's mean colour: what stands out from it is laid over the surface's own.
    const vec3 STRAW_MEAN = vec3(0.234, 0.177, 0.123);
    // The straw about its mean, with its picture doubled in size so many times. A picture not loaded yet is
    // clear, and adds nothing. The gradients are given, because the size jumps between neighbouring pixels.
    vec3 sStraw(float times) {
      vec2 by = STRAW_TILE / exp2(times);
      vec4 s = textureGrad(uSurfStraw, vLay * by, dFdx(vLay) * by, dFdy(vLay) * by);
      return s.rgb / STRAW_MEAN - s.a;
    }
  #endif
  // Bump from a height in metres, using screen-space derivatives (as three's bump map does).
  vec3 surfPerturb(vec3 p, vec3 n, float h, float faceDir) {
    vec3 dpx = dFdx(p);
    vec3 dpy = dFdy(p);
    vec3 r1 = cross(dpy, n);
    vec3 r2 = cross(n, dpx);
    float det = dot(dpx, r1) * faceDir;
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    // Seen exactly edge on there is nothing to work it out from, and a normal of no length is no number at all.
    vec3 bent = abs(det) * n - grad;
    float len = length(bent);
    return len > 1e-12 ? bent / len : n;
  }
`;

const SURF_COLOR = /* glsl */ `
  #ifdef SURF_STRAW
    // From the play camera a stalk is thinner than a pixel, and the straw would run together into one flat
    // colour. So the further off it is, the larger the picture lies, up to eight times, one size melting
    // into the next. Two sizes mixed are flatter than either, which the square root makes up for.
    float across = length(vec2(dFdx(vLay.x), dFdy(vLay.x)));
    float larger = clamp(log2(across / 0.0047), 0.0, 3.0);
    float next = smoothstep(0.2, 0.8, fract(larger));
    vec3 stalk = mix(sStraw(floor(larger)), sStraw(floor(larger) + 1.0), next) / sqrt(next * next + (1.0 - next) * (1.0 - next));
    // Half its own changes of hue: on our greyer straw the whole of them turns the pale stalks blue.
    stalk = max(vec3(0.0), 1.0 + 0.8 * mix(vec3(dot(stalk, vec3(1.0 / 3.0))), stalk, 0.5));
    float mid = min(1.0, 0.5 * stalk.g);
    float patchN = 0.6 * sNoise(vSurfPos * uSurfAccentScale + 5.2) + 0.4 * sNoise(vSurfPos * uSurfAccentScale * 2.3 + 1.3);
    float acc = smoothstep(1.0 - uSurfAccent, 1.0 - uSurfAccent + 0.12, patchN) * step(0.001, uSurfAccent);
    vec3 surf = mix(uSurfA, uSurfC, acc) * stalk;
    float surfH = mid;
  #else
  vec3 sp = vSurfPos * uSurfStretch * uSurfScale;
  // Fade fine grain where it would shimmer: when one pixel covers many cycles.
  float fw = length(fwidth(sp));
  float fineK = (1.0 - smoothstep(0.06, 0.2, fw)) * uSurfDetail;
  float midK = 1.0 - smoothstep(0.4, 1.2, fw);
  float mid = mix(0.5, sFbm(sp, fw), midK);
  float fine = mix(0.5, 0.5 * sNoise(sp * 5.7) + 0.5 * sNoise(sp * 12.3 + 3.1), fineK);
  vec3 surf = mix(uSurfA, uSurfB, smoothstep(0.3, 0.7, mid));
  float metres = length(fwidth(vSurfPos));
  float patchN = sFbm(vSurfPos * uSurfAccentScale + vec3(5.2, 1.3, 8.4), metres * uSurfAccentScale);
  float acc = smoothstep(1.0 - uSurfAccent, 1.0 - uSurfAccent + 0.12, patchN) * step(0.001, uSurfAccent);
  surf = mix(surf, uSurfC, acc);
  float surfH = (mid * 0.75 + fine * 0.25) + acc * 0.25;
  #ifdef SURF_TEX
    vec3 tw = surfWeights(normalize(vSurfNormal));
    vec3 tp = vSurfPos * uSurfTexScale;
    // The photo, tinted, with large soft variation and accent patches over it.
    surf = surfTri(uSurfMap, tp, tw) * uSurfA * mix(0.78, 1.15, mid);
    surf *= mix(vec3(1.0), uSurfC, acc);
  #endif
  #ifdef SURF_BIRCH
    // Dark horizontal lenticels and blotches on white bark, black towards the root.
    float marks = smoothstep(0.66, 0.74, sNoise(vSurfPos * vec3(7.0, 46.0, 7.0))) * sSeen(46.0 * fwidth(vSurfPos.y));
    float blotch = smoothstep(0.62, 0.7, sFbm(vSurfPos * vec3(2.2, 0.9, 2.2), 2.2 * metres));
    float dark = max(marks, blotch * 0.85);
    surf = mix(surf, uSurfC, dark);
    surf = mix(uSurfC * 1.4, surf, smoothstep(0.1, 1.3, vSurfY));
    surfH += dark * 0.4;
  #endif
  surf *= mix(0.82, 1.12, fine);
  #ifdef SURF_MOSSY
    // The two greens of the land's moss (./landscape/groundMaterial.ts).
    float mossy = smoothstep(0.12, 0.4, 0.8 * vSurfUp + 1.5 * (sFbm(vSurfWorld * 2.4 + 11.0) - 0.5));
    surf = mix(surf, mix(vec3(0.04, 0.06, 0.013), vec3(0.105, 0.132, 0.026), sNoise(vSurfWorld * 5.3)) * mix(0.75, 1.2, sNoise(vSurfWorld * 23.0)), mossy);
  #endif
  #endif
  #ifdef SURF_FADES
    diffuseColor.a *= smoothstep(0.2, 0.8, vSurfTone + (0.7 * (mid - 0.5) + 0.4 * (fine - 0.5)) * 4.0 * vSurfTone * (1.0 - vSurfTone));
  #elif defined(SURF_PIECE)
    surf *= vSurfTone;
  #endif
  diffuseColor.rgb *= surf;
`;

const SURF_ROUGHNESS = /* glsl */ `
  #ifdef SURF_TEX
    roughnessFactor = mix(uSurfRough.x, uSurfRough.y, surfTri(uSurfRoughMap, tp, tw).g);
  #else
    roughnessFactor = mix(uSurfRough.x, uSurfRough.y, mid);
  #endif
`;

const SURF_NORMAL = /* glsl */ `
  #ifdef SURF_TEX
    // Triplanar normal map with the whiteout blend (Ben Golus), in world space, then to view space.
    vec3 nW = normalize(vSurfNormal);
    vec3 tnX = texture2D(uSurfNormalMap, tp.zy).xyz * 2.0 - 1.0;
    vec3 tnY = texture2D(uSurfNormalMap, tp.xz).xyz * 2.0 - 1.0;
    vec3 tnZ = texture2D(uSurfNormalMap, tp.xy).xyz * 2.0 - 1.0;
    tnX = vec3(tnX.xy * uSurfNormalScale + nW.zy, abs(tnX.z) * nW.x);
    tnY = vec3(tnY.xy * uSurfNormalScale + nW.xz, abs(tnY.z) * nW.y);
    tnZ = vec3(tnZ.xy * uSurfNormalScale + nW.xy, abs(tnZ.z) * nW.z);
    vec3 bentW = normalize(tnX.zyx * tw.x + tnY.xzy * tw.y + tnZ.xyz * tw.z);
    normal = normalize((viewMatrix * vec4(bentW, 0.0)).xyz);
  #else
    normal = surfPerturb(-vViewPosition, normal, surfH * uSurfBump, faceDirection);
  #endif
`;

/**
 * The fog, which three lays on by distance alone. A stair going down or a shaft has no lit mist in it,
 * so what a made asset paints as lying in the dark, by its tone, takes only a share of the fog. Else the
 * dark end of a cellar, furthest from the camera, would be the palest thing in the picture.
 */
const SURF_FOG = /* glsl */ `
  #if defined(SURF_PIECE) && !defined(SURF_FADES)
    vec3 surfClear = gl_FragColor.rgb;
  #endif
  #include <fog_fragment>
  #if defined(SURF_PIECE) && !defined(SURF_FADES)
    gl_FragColor.rgb = mix(surfClear, gl_FragColor.rgb, mix(0.4, 1.0, smoothstep(0.05, 0.3, vSurfTone)));
  #endif
`;

export function surfaceMaterial(o: SurfaceOptions): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: "#ffffff", vertexColors: o.vertexColors ?? false });
  const defines: Record<string, string> = {};
  if (o.space === "piece") defines.SURF_PIECE = "";
  else if (o.space !== "world") defines.SURF_OBJECT = "";
  if (o.birch) defines.SURF_BIRCH = "";
  if (o.mossy) defines.SURF_MOSSY = "";
  if (o.fades) defines.SURF_FADES = "";
  if (o.straw) Object.assign(defines, { SURF_STRAW: "", STRAW_TILE: `vec2(${STRAW_TILE.map((m) => (1 / m).toFixed(4)).join(", ")})` });
  if (o.photo) {
    if (o.space !== "world") throw new Error("Photo textures are sampled in world space");
    defines.SURF_TEX = "";
  }
  m.defines = defines;
  const uniforms = {
    uSurfA: { value: new Color(o.colors[0]) },
    uSurfB: { value: new Color(o.colors[1]) },
    uSurfC: { value: new Color(o.colors[2]) },
    uSurfStretch: { value: new Vector3(...(o.stretch ?? [1, 1, 1])) },
    uSurfScale: { value: o.scale },
    uSurfBump: { value: o.bump },
    uSurfAccent: { value: o.accent ?? 0 },
    uSurfAccentScale: { value: o.accentScale ?? 1 },
    uSurfDetail: { value: o.detail ?? 1 },
    uSurfRough: { value: new Vector2(...(o.roughness ?? [0.85, 1])) },
  };
  if (o.straw) Object.assign(uniforms, { uSurfStraw: { value: load(strawUrl(), true) } });
  if (o.photo) {
    const maps = photoMaps(o.photo.id);
    Object.assign(uniforms, {
      uSurfMap: { value: maps.map },
      uSurfNormalMap: { value: maps.normal },
      uSurfRoughMap: { value: maps.rough },
      uSurfTexScale: { value: 1 / o.photo.tile },
      uSurfNormalScale: { value: o.photo.normalScale ?? 1 },
    });
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${COMMON_VERTEX}`)
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>\n${SURF_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON_FRAGMENT}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${SURF_COLOR}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${SURF_ROUGHNESS}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${SURF_NORMAL}`)
      .replace("#include <fog_fragment>", SURF_FOG);
  };
  // The defines differ per material; the shader source does not.
  m.customProgramCacheKey = () => "surface";
  return canBeCalm(m);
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
