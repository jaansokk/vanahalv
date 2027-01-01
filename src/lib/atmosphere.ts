import { Color, SRGBColorSpace, Vector3, type HSL } from "three";
import type { Moment, TimeOfDay } from "./timeOfDay";

// The light and air: one preset for the dream, and one for a scene at each time of day, which rain
// can fall through and a stage can adjust. The live atmosphere eases towards the screen's preset.

export const COLOR_KEYS = [
  "skyTop",
  "skyHorizon",
  "skyGlow",
  "fogColor",
  "hemiSky",
  "hemiGround",
  "keyColor",
  "mistColor",
  "fireColor",
  "backdropTint",
] as const;

export const NUMBER_KEYS = [
  "fogDensity",
  "hemiIntensity",
  "keyIntensity",
  "fireIntensity",
  "flame",
  "smoke",
  "embers",
  "mistOpacity",
  "stars",
  // How clearly the moon shows, from none to the dream's bright moon.
  "moon",
  // How much rain falls, from none to a steady rain.
  "rain",
  "backdropHaze",
  "bloom",
  "saturation",
  "contrast",
] as const;

export type ColorKey = (typeof COLOR_KEYS)[number];
export type NumberKey = (typeof NUMBER_KEYS)[number];

export type Preset = Record<ColorKey, string> &
  Record<NumberKey, number> & {
    /** Where the key light, the sun or the moon, stands. The sky glows round it. */
    keyPosition: [number, number, number];
  };

export type LiveAtmosphere = Record<ColorKey, Color> &
  Record<NumberKey, number> & {
    /** Where the sky glows, and its moon stands. */
    keyPosition: Vector3;
    /** Where the key light shines from, and so which way shadows fall: the same, but for a change of the time of day. */
    shadesFrom: Vector3;
  };

/** The dream: night, stars, moonlight, a fire burnt almost out and still smoking. */
export const DREAM: Preset = {
  skyTop: "#04070f",
  skyHorizon: "#1b2740",
  skyGlow: "#34476e",
  fogColor: "#141d30",
  fogDensity: 0.038,
  hemiSky: "#4b5f92",
  hemiGround: "#0b0d12",
  hemiIntensity: 0.55,
  keyColor: "#9db2ff",
  keyIntensity: 0.9,
  // The moon stands above the treeline, behind the conversation.
  keyPosition: [-14, 19, -44],
  fireColor: "#ff5a1f",
  fireIntensity: 4,
  flame: 0.03,
  smoke: 1,
  embers: 0.35,
  mistColor: "#5d6f96",
  mistOpacity: 0.5,
  stars: 1,
  moon: 1,
  rain: 0,
  backdropTint: "#ffffff",
  backdropHaze: 0.12,
  bloom: 1.1,
  saturation: -0.1,
  contrast: 0.1,
};

/**
 * A scene's light at each time of day, with the time of day's own air and no rain. Each keeps one
 * warm and one cool light, and fog a little darker than the horizon. The sun rises on the right of
 * the side view and sets on its left, both low behind the scene, so things stand out against it.
 */
export const TIMES: Record<TimeOfDay, Preset> = {
  // Before sunrise: the blue hour, cold and still, with fog lying on the ground and a pale glow
  // where the sun will rise. The fire is the only warm light.
  "early-morning": {
    skyTop: "#1d2638",
    skyHorizon: "#5f6a80",
    skyGlow: "#b89a9c",
    fogColor: "#3f4757",
    fogDensity: 0.045,
    hemiSky: "#7d8db3",
    hemiGround: "#22231f",
    hemiIntensity: 0.85,
    keyColor: "#aab9dc",
    keyIntensity: 0.9,
    keyPosition: [32, 4, -36],
    fireColor: "#ff8a3d",
    fireIntensity: 18,
    flame: 1,
    smoke: 0.5,
    embers: 0.8,
    mistColor: "#8590a6",
    mistOpacity: 0.58,
    stars: 0,
    moon: 0,
    rain: 0,
    backdropTint: "#9ba7c2",
    backdropHaze: 0.6,
    bloom: 0.8,
    saturation: -0.12,
    contrast: 0.04,
  },
  // The sun just up on the right, gold through a rose haze, the mist starting to lift.
  sunrise: {
    skyTop: "#3b4a6b",
    skyHorizon: "#d6a08a",
    skyGlow: "#ffc98f",
    fogColor: "#857680",
    fogDensity: 0.034,
    hemiSky: "#a3add0",
    hemiGround: "#3a3328",
    hemiIntensity: 0.7,
    keyColor: "#ffc596",
    keyIntensity: 2.6,
    keyPosition: [16, 9, -40],
    fireColor: "#ff8a3d",
    fireIntensity: 18,
    flame: 1,
    smoke: 0.45,
    embers: 1,
    mistColor: "#c0aeb0",
    mistOpacity: 0.36,
    stars: 0,
    moon: 0,
    rain: 0,
    backdropTint: "#efcdc0",
    backdropHaze: 0.5,
    bloom: 0.9,
    saturation: 0.04,
    contrast: 0.05,
  },
  // Overcast and foggy: a white-grey sky with the sun a pale brightening behind it, soft light from
  // everywhere, shadows faint, colours muted.
  daytime: {
    skyTop: "#9ba2a6",
    skyHorizon: "#c2c5c0",
    skyGlow: "#dedbcd",
    fogColor: "#aeb2ac",
    fogDensity: 0.048,
    hemiSky: "#ccd2d6",
    hemiGround: "#4d4a3f",
    hemiIntensity: 1.45,
    keyColor: "#e8e4d8",
    keyIntensity: 0.7,
    keyPosition: [-12, 38, -24],
    fireColor: "#ff8a3d",
    fireIntensity: 14,
    flame: 1,
    smoke: 0.45,
    embers: 1,
    mistColor: "#d8dad6",
    mistOpacity: 0.36,
    stars: 0,
    moon: 0,
    rain: 0,
    backdropTint: "#d0d4d2",
    backdropHaze: 0.7,
    bloom: 0.45,
    saturation: -0.12,
    contrast: 0.02,
  },
  // The dusk the clearing was first lit for: low warm sun behind the trees on the left, cool fill,
  // a lit fire.
  sunset: {
    skyTop: "#2c3654",
    skyHorizon: "#b8897a",
    skyGlow: "#ffb47c",
    fogColor: "#655c6b",
    fogDensity: 0.03,
    hemiSky: "#8d9cc4",
    hemiGround: "#3b3326",
    hemiIntensity: 0.65,
    keyColor: "#ffb48a",
    keyIntensity: 2.8,
    keyPosition: [-34, 11, -30],
    fireColor: "#ff8a3d",
    fireIntensity: 22,
    flame: 1,
    smoke: 0.45,
    embers: 1,
    mistColor: "#9a8f98",
    mistOpacity: 0.28,
    stars: 0,
    moon: 0,
    rain: 0,
    // The blue misty forest, warmed towards the dusk and hazed into the fog.
    backdropTint: "#e2bfb2",
    backdropHaze: 0.5,
    bloom: 0.85,
    saturation: 0.05,
    contrast: 0.06,
  },
  // After sunset: a deep blue dusk with the last afterglow on the left, and the fire taking over.
  evening: {
    skyTop: "#161c36",
    skyHorizon: "#584a62",
    skyGlow: "#a8687a",
    fogColor: "#332f44",
    fogDensity: 0.035,
    hemiSky: "#7884b4",
    hemiGround: "#1c1913",
    hemiIntensity: 0.68,
    keyColor: "#8d97cf",
    keyIntensity: 0.7,
    keyPosition: [-36, 5, -28],
    fireColor: "#ff8a3d",
    fireIntensity: 24,
    flame: 1,
    smoke: 0.45,
    embers: 1,
    mistColor: "#6c6584",
    mistOpacity: 0.36,
    stars: 0,
    moon: 0,
    rain: 0,
    backdropTint: "#8a7f9c",
    backdropHaze: 0.55,
    bloom: 1,
    saturation: -0.05,
    contrast: 0.08,
  },
  // Dark and hazy, with a veiled moon low on the left and no stars: the clear starry sky is the
  // dream's. The fire lights the clearing.
  night: {
    skyTop: "#060912",
    skyHorizon: "#161e30",
    skyGlow: "#2f3c5e",
    fogColor: "#11161f",
    fogDensity: 0.04,
    hemiSky: "#7a8cc0",
    hemiGround: "#0c0e13",
    hemiIntensity: 0.95,
    keyColor: "#9db2ff",
    keyIntensity: 1.1,
    keyPosition: [-12, 10, -46],
    fireColor: "#ff8a3d",
    fireIntensity: 26,
    flame: 1,
    smoke: 0.45,
    embers: 1,
    mistColor: "#3c4866",
    mistOpacity: 0.38,
    stars: 0,
    moon: 0.45,
    rain: 0,
    backdropTint: "#4f5a78",
    backdropHaze: 0.45,
    bloom: 1.1,
    saturation: -0.12,
    contrast: 0.1,
  },
};

/**
 * How a stage changes the light of every time of day, such as more mist on a lakeshore. `presetFor`
 * still keeps the sky from clearing: the floors of `AIR`, daytime's fog, and a greyed sky overhead.
 */
export interface Adjustment {
  /** Multiplies numbers of the preset: 1.5 for half as much again. */
  scale?: Partial<Record<NumberKey, number>>;
  /** Mixes colours of the preset towards another colour, by a share from 0 to 1. */
  tint?: Partial<Record<ColorKey, readonly [color: string, share: number]>>;
  /** Where the sun or the moon stands instead. */
  keyPosition?: readonly [x: number, y: number, z: number];
}

/**
 * The least air any scene has, so that none stands under a clear sky: haze at least, and moving
 * mist unless rain falls. In the isometric view the fog is thinner still (`ISO_FOG`).
 */
export const AIR = { fogDensity: 0.02, mistOpacity: 0.15 };

/** Daytime comes only with low visibility: at least this much fog. */
export const DAYTIME_FOG = 0.04;

/**
 * Above this lightness, in sRGB, the sky overhead is no longer darkness, and has to be greyed by
 * cloud or fog rather than a clear blue: its saturation stays at or under `SKY_SATURATION`.
 */
export const DARK_SKY = 0.12;
export const SKY_SATURATION = 0.45;

/** What a sky overhead that a stage would turn clear is greyed to, a little under the limit. */
const GREYED_SKY = 0.4;

/** What rain does to a time of day's light: greyer and darker, with less sun and a little more fog. */
export const RAIN = {
  /** The share of each colour's saturation it takes away. */
  grey: 0.45,
  /** What each colour's lightness is multiplied by. */
  darken: 0.85,
  scale: { fogDensity: 1.1, keyIntensity: 0.4, hemiIntensity: 0.9, mistOpacity: 0.8, moon: 0.3, bloom: 0.8 } as Partial<Record<NumberKey, number>>,
  saturation: -0.08,
  backdropHaze: 0.15,
};

/** The isometric camera sits further from the ground, so its fog is this much thinner. */
export const ISO_FOG = 0.6;

const hsl: HSL = { h: 0, s: 0, l: 0 };
const mixColor = new Color();

function hex(c: Color): string {
  return `#${c.getHexString(SRGBColorSpace)}`;
}

/** A colour greyed by `share` of its saturation, with its lightness multiplied by `darken`. */
function greyed(color: string, share: number, darken: number): string {
  const c = new Color(color).getHSL(hsl, SRGBColorSpace);
  return hex(new Color().setHSL(c.h, c.s * (1 - share), c.l * darken, SRGBColorSpace));
}

/** Keeps the air of `p` at or above the floors of `AIR`, and its shares between 0 and 1. */
function floored(p: Preset): Preset {
  return {
    ...p,
    fogDensity: Math.max(AIR.fogDensity, p.fogDensity),
    mistOpacity: Math.min(1, Math.max(AIR.mistOpacity, p.mistOpacity)),
    rain: Math.min(1, Math.max(0, p.rain)),
    moon: Math.min(1, Math.max(0, p.moon)),
    backdropHaze: Math.min(1, Math.max(0, p.backdropHaze)),
  };
}

/** A time of day's light with rain falling through it. */
export function rainy(p: Preset): Preset {
  const out: Preset = { ...p, keyPosition: [...p.keyPosition], rain: 1 };
  for (const k of COLOR_KEYS) {
    // The fire keeps its colour in the rain.
    if (k !== "fireColor") out[k] = greyed(p[k], RAIN.grey, RAIN.darken);
  }
  for (const [k, f] of Object.entries(RAIN.scale) as [NumberKey, number][]) out[k] = p[k] * f;
  out.saturation = p.saturation + RAIN.saturation;
  out.backdropHaze = p.backdropHaze + RAIN.backdropHaze;
  return floored(out);
}

/** A preset changed by a stage's adjustment, keeping the floors of `AIR`. */
export function adjust(p: Preset, a: Adjustment): Preset {
  const out: Preset = { ...p, keyPosition: [...(a.keyPosition ?? p.keyPosition)] };
  for (const [k, f] of Object.entries(a.scale ?? {}) as [NumberKey, number][]) out[k] = p[k] * f;
  for (const [k, [color, share]] of Object.entries(a.tint ?? {}) as [ColorKey, readonly [string, number]][]) {
    out[k] = hex(new Color(p[k]).lerp(mixColor.set(color), Math.min(1, Math.max(0, share))));
  }
  return floored(out);
}

/**
 * Keeps an adjusted preset from a clear sky: daytime keeps its fog, and a sky overhead that would be
 * neither dark nor greyed is greyed.
 */
function veiled(p: Preset, time: TimeOfDay): Preset {
  const top = new Color(p.skyTop).getHSL(hsl, SRGBColorSpace);
  const clear = top.l > DARK_SKY && top.s > SKY_SATURATION;
  return {
    ...p,
    fogDensity: time === "daytime" ? Math.max(DAYTIME_FOG, p.fogDensity) : p.fogDensity,
    skyTop: clear ? hex(new Color().setHSL(top.h, GREYED_SKY, top.l, SRGBColorSpace)) : p.skyTop,
  };
}

/**
 * A scene's light for a time of day and its weather. A stage passes its adjustment, which applies
 * after the weather, and can't clear the sky.
 */
export function presetFor(moment: Moment, stage: Adjustment | null = null): Preset {
  const base = TIMES[moment.time];
  const weathered = moment.weather === "rain" ? rainy(base) : base;
  return stage ? veiled(adjust(weathered, stage), moment.time) : weathered;
}

/**
 * A preset with its fog, mist and haze taken away, to see clearly what stands in it. Only for the
 * fog switch of the invented test levels with buildings: no scene and no other level is shown so.
 */
export function withoutFog(p: Preset): Preset {
  return { ...p, fogDensity: 0, mistOpacity: 0, backdropHaze: 0 };
}

/**
 * Whether a preset would show a clear sky: too little fog, neither moving mist nor rain, or a sky
 * overhead that is neither dark nor greyed. No scene's preset may.
 */
export function showsClearSky(p: Preset): boolean {
  if (p.fogDensity < AIR.fogDensity) return true;
  if (p.mistOpacity < AIR.mistOpacity && p.rain < 0.5) return true;
  const top = new Color(p.skyTop).getHSL(hsl, SRGBColorSpace);
  return top.l > DARK_SKY && top.s > SKY_SATURATION;
}

export function createLive(p: Preset): LiveAtmosphere {
  const live = { keyPosition: new Vector3(...p.keyPosition), shadesFrom: new Vector3(...p.keyPosition) } as LiveAtmosphere;
  for (const k of COLOR_KEYS) live[k] = new Color(p[k]);
  for (const k of NUMBER_KEYS) live[k] = p[k];
  return live;
}

const scratch = new Color();
const scratchV = new Vector3();

/** Ease the live atmosphere towards a preset. `t` is the blend for this frame, 0 to 1. */
export function stepLive(live: LiveAtmosphere, target: Preset, t: number): void {
  for (const k of COLOR_KEYS) live[k].lerp(scratch.set(target[k]), t);
  for (const k of NUMBER_KEYS) live[k] += (target[k] - live[k]) * t;
  live.keyPosition.lerp(scratchV.set(...target.keyPosition), t);
  live.shadesFrom.lerp(scratchV, t);
}

/** A preset and its share of the light, from 0 to 1. */
export type Part = readonly [preset: Preset, share: number];

const sum = new Color();
const sumV = new Vector3();

/** How weak the key light has to be before it may stand somewhere else. */
const OUT = 0.02;

/**
 * Ease the live atmosphere towards several presets at once, by their shares, which make 1 together:
 * the light on its way from one time of day to another. The sky's glow and its moon go from one place
 * to the next with it, but the light that casts shadows doesn't, since a low sun's shadows would sweep
 * over the ground: it goes out where it stands by the middle of the change, and the next comes up
 * from its own place.
 */
export function stepLiveMixed(live: LiveAtmosphere, parts: readonly Part[], t: number): void {
  if (parts.length === 1) return stepLive(live, parts[0]![0], t);
  for (const k of COLOR_KEYS) {
    sum.setRGB(0, 0, 0);
    for (const [p, share] of parts) sum.add(scratch.set(p[k]).multiplyScalar(share));
    live[k].lerp(sum, t);
  }
  const lit = live.keyIntensity;
  for (const k of NUMBER_KEYS) live[k] += (parts.reduce((s, [p, share]) => s + p[k] * share, 0) - live[k]) * t;
  sumV.set(0, 0, 0);
  for (const [p, share] of parts) sumV.addScaledVector(scratchV.set(...p.keyPosition), share);
  live.keyPosition.lerp(sumV, t);
  const [first, second] = [...parts].sort((a, b) => b[1] - a[1]);
  scratchV.set(...first![0].keyPosition);
  if (lit < OUT) live.shadesFrom.copy(scratchV);
  const strong = live.shadesFrom.distanceToSquared(scratchV) < 1e-6 ? first![1] - second![1] : 0;
  live.keyIntensity = lit + (first![0].keyIntensity * strong - lit) * t;
}

/** Shared by every component that reads the atmosphere each frame. */
export const live: LiveAtmosphere = createLive(DREAM);
