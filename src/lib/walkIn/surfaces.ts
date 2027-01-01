// The surfaces buildings are drawn in, by name: the game's procedural ones, with no image of a
// source, and plain ones for iron, embers and the like. A building that needs one that isn't here
// adds it, with a line that says what it is and which source its colour follows.
// ../../world/HeritageBuildings.tsx makes the materials.

import type { SurfaceOptions } from "../../world/surface";
import { SURFACES as MADE } from "../made/surfaces";

/** A surface: procedural or from one of the game's own textures, or one plain colour. */
export type SurfaceSpec =
  | ({ kind: "surface"; twoSided?: boolean } & Omit<SurfaceOptions, "vertexColors">)
  | { kind: "stone" }
  /** One colour. `glow` makes it give off its colour, as embers, by that strength. */
  | { kind: "plain"; colour: string; roughness: number; metalness?: number; glow?: number };

// Weathered grey logs, the grain running along each log, with patches of lichen.
const logs = (stretch: [number, number, number]): SurfaceSpec => ({ kind: "surface", colors: ["#7f7564", "#564e42", "#8c8f78"], scale: 4.5, stretch, bump: 0.008, accent: 0.14, accentScale: 1.4, detail: 0.8 });

const shingles = (stretch: [number, number, number]): SurfaceSpec => ({ kind: "surface", colors: ["#96938a", "#6b6861", "#7d7f69"], scale: 30, stretch, bump: 0.003, accent: 0.07, accentScale: 0.6, detail: 0.8, roughness: [0.86, 1], twoSided: true });
const planks = (stretch: [number, number, number]): SurfaceSpec => ({ kind: "surface", colors: ["#9a8563", "#75624a", "#a89672"], scale: 7, stretch, bump: 0.003, accent: 0.1, accentScale: 1.6, detail: 0.7 });
// Old straw, stalk by stalk down the slope. It has no bump: neither its height map nor the picture itself gave one that showed.
const straw: SurfaceSpec = { kind: "surface", colors: ["#857e6d", "#857e6d", "#727460"], scale: 1, straw: true, bump: 0, accent: 0.06, accentScale: 0.35, roughness: [0.88, 1], twoSided: true };

// A loaf's crust and crumb, the same as the made things', so that a door or a piece of its wall that is one of those doesn't show.
const bread = (of: "whiteCrust" | "whiteCrustDusted" | "whiteCrustFloured" | "whiteCrumb" | "whiteCrumbWarm"): SurfaceSpec => ({ kind: "surface", ...MADE[of] });

export const SURFACES = {
  /** Weathered logs that lie along x. */
  logsX: logs([0.12, 1, 1]),
  /** Weathered logs that lie along z. */
  logsZ: logs([1, 1, 0.12]),
  /** Old straw, grey and brown, with moss in patches, as on the thatch of the 1912 photographs. It runs down a slope that falls to ±z. */
  thatch: straw,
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
  // Old shingles, silver-grey with a little moss, as on the roofs of the 1962 and 1979 photographs. The grain runs down the slope.
  /** Shingles in rows that lie along x. */
  shinglesX: shingles([1, 0.1, 0.1]),
  /** Shingles in rows that lie along z. */
  shinglesZ: shingles([0.1, 0.1, 1]),
  // Indoor boards, scrubbed and walked on, paler than the walls, as the floor of the bare room of 1953.
  /** Floor and ceiling boards that lie along x. */
  planksX: planks([0.12, 1, 1]),
  /** Floor and ceiling boards that lie along z. */
  planksZ: planks([1, 1, 0.12]),
  /** Furniture and door frames of plain wood, darkened by hands. */
  wood: { kind: "surface", colors: ["#836a4c", "#745c41", "#8c7455"], scale: 22, stretch: [0.4, 0.25, 0.4], bump: 0.0015, accent: 0.08, accentScale: 1.2, detail: 0.8 },
  /** Lime wash on brick and clay, yellowed and worn, as on the Seto ovens photographed in 1952 and 1953. */
  whitewash: { kind: "surface", colors: ["#d9d3c4", "#c2b9a6", "#b3a489"], scale: 3.2, bump: 0.006, accent: 0.12, accentScale: 1.1, detail: 0.5, roughness: [0.9, 1], twoSided: true },
  /** Soot inside an oven or a flue. */
  soot: { kind: "plain", colour: "#1b1714", roughness: 1 },
  /** Embers in an oven. */
  embers: { kind: "plain", colour: "#f0581c", roughness: 1, glow: 1.1 },
  /** The flame of a lamp or a candle, and the glass round it. */
  flame: { kind: "plain", colour: "#ffc068", roughness: 1, glow: 1.6 },
  /** Forged iron, black and a little rusty: a stove's plate, an oven's door, hooks, hoops and tools. */
  iron: { kind: "plain", colour: "#403a35", roughness: 0.66, metalness: 0.22 },
  /** One plain colour, white until it is tinted: painted window frames, glazed bowls, linen and wool. */
  painted: { kind: "plain", colour: "#ffffff", roughness: 0.9 },
  // Old roof boards, silver-grey, darker where they stay wet, as on the Muhu roof of 1975 (EVM N 231:40). The grain runs down the slope.
  /** Roof boards on a slope that falls along x. */
  roofBoardsX: { kind: "surface", colors: ["#84827b", "#5d5b55", "#757868"], scale: 9, stretch: [0.05, 0.05, 1], bump: 0.004, accent: 0.05, accentScale: 1.6, detail: 0.8, roughness: [0.85, 1], twoSided: true },
  /** Roof boards on a slope that falls along z. */
  roofBoardsZ: { kind: "surface", colors: ["#84827b", "#5d5b55", "#757868"], scale: 9, stretch: [1, 0.05, 0.05], bump: 0.004, accent: 0.05, accentScale: 1.6, detail: 0.8, roughness: [0.85, 1], twoSided: true },
  /** Wood kept dry indoors, paler and browner than what the weather greys, as the granary's insides of the 1960s photographs. Its grain is short, so it suits boards that lie any way. */
  dryWood: { kind: "surface", colors: ["#85755b", "#77674e", "#8c7d63"], scale: 14, stretch: [0.5, 0.5, 0.5], bump: 0.003, accent: 0.04, accentScale: 3, detail: 0.7, twoSided: true },
  /** Threshed rye and oats in a bin. No source gives the colour. */
  grain: { kind: "surface", colors: ["#a68a58", "#846b41", "#bba271"], scale: 60, bump: 0.006, accent: 0.2, accentScale: 9, detail: 1 },
  /** Dry hay. No source gives the colour. */
  hay: { kind: "surface", colors: ["#8f7f56", "#6f6243", "#a3946b"], scale: 24, stretch: [0.5, 1, 0.5], bump: 0.03, accent: 0.18, accentScale: 1.6, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Sacking of coarse undyed linen. */
  sacking: { kind: "surface", colors: ["#9a8c72", "#7c6f58", "#a99c82"], scale: 40, bump: 0.003, accent: 0.05, accentScale: 3, detail: 0.7, twoSided: true },
  /** Single stalks of hay and straw, paler than the heap they lie on. Drawn from one side only, so none turns dark. No source gives the colour. */
  straw: { kind: "surface", colors: ["#c2ab6c", "#a8915a", "#d2bf86"], scale: 30, bump: 0.002, accent: 0.1, accentScale: 6, detail: 0.5, roughness: [0.85, 1] },
  /** The same old straw as `thatch`, running down a slope that falls to ±x. */
  thatchEnd: straw,
  /** Turf along a thatched ridge, as laid in the south-east. */
  turf: { kind: "surface", colors: ["#5c5c42", "#474334", "#77724f"], scale: 9, bump: 0.03, accent: 0.3, accentScale: 2, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Granite of the fields, pale grey: tint each stone grey, brown, rust or near black. After the Setu farm's walls in colour, 2023. */
  granite: { kind: "surface", colors: ["#c9c5bd", "#a29e97", "#dcd8ce"], scale: 34, bump: 0.005, accent: 0.22, accentScale: 5, detail: 1, roughness: [0.8, 1] },
  /** Lime mortar between stones, cream and grey, after the same walls. */
  mortar: { kind: "surface", colors: ["#a09784", "#857c6b", "#b0a794"], scale: 14, bump: 0.006, accent: 0.2, accentScale: 2.5, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** Hand-made brick, a dull weathered brown-red, tinted brick by brick. */
  brick: { kind: "surface", colors: ["#8b7265", "#6f5a50", "#a08c7f"], scale: 18, bump: 0.004, accent: 0.2, accentScale: 6, detail: 0.9, roughness: [0.85, 1] },
  /** Stamped earth, brown and grey, trodden dry under a roof. */
  earth: { kind: "surface", colors: ["#766751", "#645644", "#887a63"], scale: 5, bump: 0.01, accent: 0.18, accentScale: 1, detail: 0.9, roughness: [0.92, 1], twoSided: true },
  /** This year's straw and hay, yellow and grey-green by their tint. */
  freshStraw: { kind: "surface", colors: ["#c4bb9f", "#a1987e", "#d6cfb7"], scale: 24, bump: 0.02, accent: 0.2, accentScale: 3, detail: 1, roughness: [0.9, 1], twoSided: true },
  /** The glass of a lit lantern. */
  lantern: { kind: "plain", colour: "#ffb765", roughness: 0.4, glow: 1.6 },
  /** Old oiled leather, brown, as on a smith's bellows. No source gives the colour. */
  leather: { kind: "surface", colors: ["#7d5c43", "#614632", "#93704f"], scale: 26, bump: 0.003, accent: 0.12, accentScale: 5, detail: 0.7, roughness: [0.6, 0.85], twoSided: true },
  /** White bread: its crust, plain, under a little flour and under much, and its crumb. */
  whiteCrust: bread("whiteCrust"),
  whiteCrustDusted: bread("whiteCrustDusted"),
  whiteCrustFloured: bread("whiteCrustFloured"),
  whiteCrumb: bread("whiteCrumb"),
  whiteCrumbWarm: bread("whiteCrumbWarm"),
  /** Snow on a roof, the same as the made things' on the ground. */
  snow: { kind: "surface", ...MADE.snowField },
  /** A window's pane with a lit room behind it. */
  paneLit: { kind: "plain", colour: "#ffab4c", roughness: 1, glow: 1.7 },
} as const satisfies Record<string, SurfaceSpec>;

export type SurfaceName = keyof typeof SURFACES;
export const SURFACE_NAMES = Object.keys(SURFACES) as SurfaceName[];
