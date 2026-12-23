// The surfaces buildings are drawn in, by name: the game's procedural ones, with no image of a
// source, and plain ones for iron, embers and the like. A building that needs one that isn't here
// adds it, with a line that says what it is and which source its colour follows.
// ../../world/HeritageBuildings.tsx makes the materials.

import type { SurfaceOptions } from "../../world/surface";

/** A surface: procedural or from the game's own stone photo texture, or one plain colour. */
export type SurfaceSpec =
  | ({ kind: "surface"; twoSided?: boolean } & Omit<SurfaceOptions, "vertexColors">)
  | { kind: "stone" }
  /** One colour. `glow` makes it give off its colour, as embers, by that strength. */
  | { kind: "plain"; colour: string; roughness: number; metalness?: number; glow?: number };

// Weathered grey logs, the grain running along each log, with patches of lichen.
const logs = (stretch: [number, number, number]): SurfaceSpec => ({ kind: "surface", colors: ["#7f7564", "#564e42", "#8c8f78"], scale: 4.5, stretch, bump: 0.008, accent: 0.14, accentScale: 1.4, detail: 0.8 });

// Straw combed down a slope. Coarse enough to show its strands over a whole roof: finer grain fades out where it is seen from further off.
const straw = (stretch: [number, number, number]): SurfaceSpec => ({ kind: "surface", colors: ["#948c7a", "#766d5e", "#727460"], scale: 14, stretch, bump: 0.02, accent: 0.06, accentScale: 0.35, detail: 1, roughness: [0.88, 1], twoSided: true });

export const SURFACES = {
  /** Weathered logs that lie along x. */
  logsX: logs([0.12, 1, 1]),
  /** Weathered logs that lie along z. */
  logsZ: logs([1, 1, 0.12]),
  /** Old straw, grey and brown, with moss in patches, as on the thatch of the 1912 photographs. It runs down a slope that falls to ±z. */
  thatch: straw([1, 0.1, 0.1]),
  /** Weathered boards that stand upright. */
  boards: { kind: "surface", colors: ["#6c6253", "#463f35", "#7d7b68"], scale: 6, stretch: [1, 0.12, 1], bump: 0.004, accent: 0.08, accentScale: 2, detail: 0.7, twoSided: true },
  /** Weathered boards that lie along x. */
  boardsX: { kind: "surface", colors: ["#6c6253", "#463f35", "#7d7b68"], scale: 6, stretch: [0.12, 1, 1], bump: 0.004, accent: 0.08, accentScale: 2, detail: 0.7, twoSided: true },
  /** Weathered boards that lie along z. */
  boardsZ: { kind: "surface", colors: ["#6c6253", "#463f35", "#7d7b68"], scale: 6, stretch: [1, 1, 0.12], bump: 0.004, accent: 0.08, accentScale: 2, detail: 0.7, twoSided: true },
  /** Fieldstone: the game's lichen rock. */
  stone: { kind: "stone" },
  /** A window's pane, and any opening into the dark. It casts no shadow. */
  dark: { kind: "plain", colour: "#16130f", roughness: 0.45 },
  /** The same old straw as `thatch`, running down a slope that falls to ±x. */
  thatchEnd: straw([0.1, 0.1, 1]),
  /** Turf along a thatched ridge, as laid in the south-east. */
  turf: { kind: "surface", colors: ["#5c5c42", "#474334", "#77724f"], scale: 9, bump: 0.03, accent: 0.3, accentScale: 2, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Granite of the fields, pale grey: tint each stone grey, brown, rust or near black. After the Setu farm's walls in colour, 2023. */
  granite: { kind: "surface", colors: ["#c9c5bd", "#a29e97", "#dcd8ce"], scale: 34, bump: 0.005, accent: 0.22, accentScale: 5, detail: 1, roughness: [0.8, 1] },
  /** Lime mortar between stones, cream and grey, after the same walls. */
  mortar: { kind: "surface", colors: ["#a09784", "#857c6b", "#b0a794"], scale: 14, bump: 0.006, accent: 0.2, accentScale: 2.5, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Hand-made brick, a dull weathered brown-red, tinted brick by brick. */
  brick: { kind: "surface", colors: ["#8b7265", "#6f5a50", "#a08c7f"], scale: 18, bump: 0.004, accent: 0.2, accentScale: 6, detail: 0.9, roughness: [0.85, 1] },
  /** Stamped earth, brown and grey. */
  earth: { kind: "surface", colors: ["#7d6f5a", "#665946", "#94866c"], scale: 5, bump: 0.012, accent: 0.25, accentScale: 0.9, detail: 1, roughness: [0.92, 1], twoSided: true },
  /** This year's straw and hay, yellow and grey-green by their tint. */
  freshStraw: { kind: "surface", colors: ["#c4bb9f", "#a1987e", "#d6cfb7"], scale: 24, bump: 0.02, accent: 0.2, accentScale: 3, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Forged iron. */
  iron: { kind: "plain", colour: "#2f2b28", roughness: 0.7, metalness: 0.4 },
  /** The glass of a lit lantern. */
  lantern: { kind: "plain", colour: "#ffb765", roughness: 0.4, glow: 1.6 },
} as const satisfies Record<string, SurfaceSpec>;

export type SurfaceName = keyof typeof SURFACES;
export const SURFACE_NAMES = Object.keys(SURFACES) as SurfaceName[];
