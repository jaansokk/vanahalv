import { Color, Vector3 } from "three";
import type { Mode } from "./controls";

// One lighting and atmosphere preset per mode. Presets per setting are still to come.

const COLOR_KEYS = [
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

const NUMBER_KEYS = [
  "fogDensity",
  "hemiIntensity",
  "keyIntensity",
  "fireIntensity",
  "flame",
  "smoke",
  "embers",
  "mistOpacity",
  "stars",
  "backdropHaze",
] as const;

type ColorKey = (typeof COLOR_KEYS)[number];
type NumberKey = (typeof NUMBER_KEYS)[number];

export type Preset = Record<ColorKey, string> &
  Record<NumberKey, number> & {
    keyPosition: [number, number, number];
    bloom: number;
    saturation: number;
    contrast: number;
  };

export type LiveAtmosphere = Record<ColorKey, Color> &
  Record<NumberKey, number> & { keyPosition: Vector3 };

export const PRESETS: Record<Mode, Preset> = {
  // A forest clearing at dusk: low warm sun behind the trees, cool fill, a lit fire.
  scene: {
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
    // The blue misty forest, warmed towards the dusk and hazed into the fog.
    backdropTint: "#e2bfb2",
    backdropHaze: 0.5,
    bloom: 0.85,
    saturation: 0.05,
    contrast: 0.06,
  },
  // The dream: night, stars, moonlight, a fire burnt almost out and still smoking.
  dream: {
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
    backdropTint: "#ffffff",
    backdropHaze: 0.12,
    bloom: 1.1,
    saturation: -0.1,
    contrast: 0.1,
  },
};

/** The isometric camera sits further from the ground, so its fog is this much thinner. */
export const ISO_FOG = 0.6;

export function createLive(p: Preset): LiveAtmosphere {
  const live = { keyPosition: new Vector3(...p.keyPosition) } as LiveAtmosphere;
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
}

/** Shared by every component that reads the atmosphere each frame. */
export const live: LiveAtmosphere = createLive(PRESETS.dream);
