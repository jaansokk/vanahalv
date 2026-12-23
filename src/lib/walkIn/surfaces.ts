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

export const SURFACES = {
  /** Weathered logs that lie along x. */
  logsX: logs([0.12, 1, 1]),
  /** Weathered logs that lie along z. */
  logsZ: logs([1, 1, 0.12]),
  // Old straw, grey and brown, with moss in patches, as on the thatch of the 1912 photographs. It runs down the slope.
  thatch: { kind: "surface", colors: ["#877c61", "#71674f", "#6c7350"], scale: 22, stretch: [1, 0.14, 1], bump: 0.03, accent: 0.14, accentScale: 0.35, detail: 1, roughness: [0.88, 1], twoSided: true },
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
} as const satisfies Record<string, SurfaceSpec>;

export type SurfaceName = keyof typeof SURFACES;
export const SURFACE_NAMES = Object.keys(SURFACES) as SurfaceName[];
