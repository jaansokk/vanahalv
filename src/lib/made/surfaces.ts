// What the made assets are made of, by name: the colours and grain each surface is drawn with
// (../../world/made/materials.ts). Data only, so the assets can be built and tested without a
// renderer. The colours are Claude's choices from the photographs the assets' credits list, muted
// to sit in the game's light. Nothing is copied from a photograph.

import type { SurfaceOptions } from "../../world/surface";

/** A surface: its colours and grain, and what else sets it apart. */
export interface SurfaceRecipe extends Omit<SurfaceOptions, "space"> {
  /** How metallic it is, from 0 to 1. None by default. */
  metal?: number;
  /** It gives off light of its own, this colour, `strength` times as bright: embers and flames. It lights nothing round it. */
  glow?: { colour: string; strength: number };
  /** How much shows through it, from 0, nothing, to 1. */
  clear?: number;
  /** Seen from both sides, as thin cloth and leaves are. */
  bothSides?: boolean;
}

const wood = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 7, stretch: [1, 0.09, 1], bump: 0.005, accent: 0.1, accentScale: 2, detail: 0.7, roughness: [0.8, 1], ...more });
const cloth = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 14, bump: 0.002, accent: 0.12, accentScale: 1.6, detail: 0.6, roughness: [0.88, 1], ...more });
const metal = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 16, bump: 0.0015, accent: 0.14, accentScale: 5, detail: 0.5, roughness: [0.45, 0.8], metal: 0.55, ...more });
const earth = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 4, bump: 0.02, accent: 0.2, accentScale: 1.1, roughness: [0.9, 1], ...more });

const recipes = {
  // Wood. Its grain runs along each piece's own length.
  /** Old wood, grey and brown, as on tools and vessels in use. */
  wood: wood(["#8a7a64", "#5e5242", "#a39a86"]),
  /** Dark wood, by smoke, oil or age. */
  woodDark: wood(["#5a4a38", "#3a2f24", "#6e6250"]),
  /** Pale wood, new or scrubbed: a table top, a peel, a fresh split. */
  woodPale: wood(["#b89d74", "#94794f", "#cbb691"]),
  /** Wood out in all weathers, silver grey: fences, sheds, boats. */
  woodGrey: wood(["#87847b", "#5f5d56", "#9d9c92"]),
  /** Wood black with tar, as a boat's hull and a cart's hubs. */
  woodTarred: wood(["#332b24", "#1f1a16", "#453a30"], { roughness: [0.55, 0.85] }),
  /** Wood charred at a fire. */
  woodCharred: wood(["#2a2623", "#141210", "#4a443e"], { bump: 0.01 }),
  /** Painted boards, weathered: a gentleman's house, a steamer's upper works. */
  paintWhite: wood(["#c9c5b8", "#a9a597", "#8b8576"], { bump: 0.002, accent: 0.16 }),
  paintDark: wood(["#3a403d", "#2a2f2d", "#565b55"], { bump: 0.002, accent: 0.12 }),
  paintRed: wood(["#7b4034", "#5c2f27", "#8f6353"], { bump: 0.002, accent: 0.12 }),
  /** The bark of a big old tree, split in ridges along the trunk. */
  bark: { colors: ["#6c6355", "#3c362e", "#7f8567"], scale: 5, stretch: [1, 0.22, 1], bump: 0.05, accent: 0.2, accentScale: 1.2, roughness: [0.9, 1] },
  /** Strips of bast, and shoes and baskets plaited of it. */
  bast: { colors: ["#ad8f5f", "#866a42", "#c5ad80"], scale: 22, stretch: [1, 0.06, 1], bump: 0.003, detail: 0.8, roughness: [0.7, 0.95] },
  birchBark: { colors: ["#c8b79a", "#a48d6c", "#5d4d3c"], scale: 9, stretch: [0.3, 1.4, 0.3], bump: 0.003, accent: 0.14, accentScale: 6, roughness: [0.7, 0.9] },

  // Metal.
  /** Wrought iron, black from the forge. */
  iron: metal(["#3c3d40", "#28292b", "#54463a"]),
  /** Iron worn bright, as an edge, a bit or a nail's shank. */
  ironBright: metal(["#8b8d90", "#696b6f", "#77675a"], { roughness: [0.3, 0.55], metal: 0.8 }),
  ironRust: metal(["#6a4632", "#442d22", "#875b3e"], { metal: 0.2, roughness: [0.8, 1], bump: 0.003 }),
  copper: metal(["#a8623d", "#7e4529", "#5e7a63"], { metal: 0.8, roughness: [0.3, 0.6], accent: 0.06 }),
  brass: metal(["#a88a4a", "#7d6433", "#c3a868"], { metal: 0.8, roughness: [0.3, 0.55] }),
  /** Sheet metal on a roof, once painted. */
  sheetMetal: metal(["#5b5f5e", "#474b4b", "#7a5a45"], { metal: 0.35, scale: 3, roughness: [0.5, 0.8] }),

  // Skins and cloth.
  leather: { colors: ["#5b3f2a", "#3d2a1c", "#75573c"], scale: 16, bump: 0.002, accent: 0.15, accentScale: 4, roughness: [0.55, 0.85] },
  /** A raw hide's flesh side, pale and stiff. */
  hide: { colors: ["#c1a688", "#9d7f62", "#a56a55"], scale: 6, bump: 0.004, accent: 0.18, accentScale: 1.8, roughness: [0.6, 0.9] },
  /** A hide's hair side. */
  hair: { colors: ["#6b4a31", "#452f20", "#8a6a4a"], scale: 26, stretch: [1, 0.18, 1], bump: 0.004, detail: 1, roughness: [0.8, 1] },
  linen: cloth(["#c9bfa6", "#a99e84", "#8d8168"]),
  linenWhite: cloth(["#d9d5c8", "#bcb7a8", "#a19a88"]),
  linenBlue: cloth(["#46536a", "#333d50", "#5e6a7d"]),
  woolGrey: cloth(["#6b675f", "#4f4c46", "#807b71"], { bump: 0.004 }),
  woolBrown: cloth(["#5e4a37", "#423427", "#725d47"], { bump: 0.004 }),
  woolDark: cloth(["#34322f", "#232120", "#474440"], { bump: 0.004 }),
  silk: cloth(["#8d4a3f", "#6c342d", "#b98a5c"], { roughness: [0.4, 0.65], bump: 0.001, detail: 0.3 }),
  sacking: cloth(["#9a8461", "#74613f", "#b19d78"], { scale: 20, bump: 0.003, detail: 0.9 }),
  rope: { colors: ["#a08a62", "#776341", "#bda97f"], scale: 40, stretch: [1, 0.5, 1], bump: 0.004, detail: 1, roughness: [0.85, 1] },
  /** Skin, hair and beard, which the game shows as part of a plain dark figure. */
  skin: cloth(["#b88f70", "#a57c5e", "#c49b7e"], { bump: 0, detail: 0.2, accent: 0 }),
  beard: { colors: ["#8f8b82", "#6d6a62", "#aaa69b"], scale: 30, stretch: [1, 0.15, 1], bump: 0.004, detail: 1, roughness: [0.85, 1] },

  // Food.
  breadCrust: { colors: ["#6d4426", "#472a17", "#a97e4d"], scale: 12, bump: 0.006, accent: 0.2, accentScale: 5, detail: 0.8, roughness: [0.7, 0.95] },
  breadCrumb: { colors: ["#a07f57", "#7f6040", "#b79a72"], scale: 34, bump: 0.005, detail: 1, roughness: [0.95, 1] },
  /** A white loaf's crust, golden, and its crumb: the house of bread. */
  whiteCrust: { colors: ["#c48c49", "#9a6430", "#e0b777"], scale: 6, bump: 0.008, accent: 0.25, accentScale: 1.6, detail: 0.7, roughness: [0.6, 0.9] },
  whiteCrumb: { colors: ["#e6d8bb", "#cdb992", "#f0e6cf"], scale: 18, bump: 0.012, accent: 0.1, accentScale: 5, detail: 1, roughness: [0.95, 1] },
  porridge: { colors: ["#b8a377", "#98845b", "#cbb88f"], scale: 24, bump: 0.004, roughness: [0.6, 0.9] },
  soap: { colors: ["#c2b48c", "#a99a71", "#d2c7a4"], scale: 8, bump: 0.001, detail: 0.2, roughness: [0.4, 0.6] },
  bone: { colors: ["#cfc6ae", "#a89c80", "#8a7d62"], scale: 14, bump: 0.002, accent: 0.15, accentScale: 5, roughness: [0.6, 0.9] },

  // Fire.
  ember: { colors: ["#5a1d0c", "#2a1410", "#8d8078"], scale: 26, bump: 0.01, accent: 0.18, accentScale: 9, roughness: [0.9, 1], glow: { colour: "#ff5a1c", strength: 1.7 } },
  flame: { colors: ["#ffb347", "#ff7a1f", "#ffe39a"], scale: 5, bump: 0, detail: 0, roughness: [1, 1], glow: { colour: "#ff9a3c", strength: 2.4 }, clear: 0.25 },
  coal: { colors: ["#2b2927", "#171514", "#5b5650"], scale: 18, bump: 0.01, accent: 0.2, accentScale: 7, roughness: [0.85, 1] },
  ash: { colors: ["#8d8981", "#6c6861", "#b0aca3"], scale: 16, bump: 0.008, roughness: [0.98, 1] },
  soot: { colors: ["#2a2725", "#191716", "#3b3733"], scale: 9, bump: 0.004, roughness: [0.92, 1] },

  // Stone, earth and what covers them.
  fieldstone: { colors: ["#85827a", "#5e5c56", "#9aa085"], scale: 5, bump: 0.02, accent: 0.24, accentScale: 1.7, roughness: [0.8, 1] },
  /** Granite dressed to blocks, as a bridge's arch ring. */
  cutStone: { colors: ["#8f8a80", "#6c675e", "#a7a08f"], scale: 11, bump: 0.008, accent: 0.16, accentScale: 2.4, roughness: [0.8, 1] },
  brick: { colors: ["#87513c", "#643a2b", "#a97a62"], scale: 14, bump: 0.005, accent: 0.18, accentScale: 5, roughness: [0.85, 1] },
  /** Lime plaster, cracked and stained. */
  plaster: { colors: ["#c8c0ae", "#aaa18d", "#8b8270"], scale: 2.2, bump: 0.006, accent: 0.16, accentScale: 0.9, roughness: [0.9, 1] },
  roofTile: { colors: ["#7d4a36", "#5b3527", "#7f7a5c"], scale: 9, bump: 0.006, accent: 0.2, accentScale: 1.4, roughness: [0.8, 1] },
  earth: earth(["#5a4a38", "#3d3226", "#6d5d47"]),
  mud: earth(["#443a2e", "#2e271f", "#5b4e3d"], { roughness: [0.5, 0.85] }),
  sand: earth(["#a8977a", "#8a7a5f", "#beb093"], { scale: 9, bump: 0.008 }),
  grass: earth(["#56602f", "#3b4522", "#77743f"], { scale: 12, bump: 0.03 }),
  moss: earth(["#4d5a2e", "#333e20", "#707339"], { scale: 14, bump: 0.02 }),
  reed: { colors: ["#8f8456", "#6b6640", "#aba073"], scale: 14, stretch: [1, 0.1, 1], bump: 0.003, roughness: [0.8, 1], bothSides: true },
  hay: { colors: ["#a59257", "#7c6b3c", "#7f8148"], scale: 30, stretch: [1, 0.25, 1], bump: 0.02, detail: 1, accent: 0.2, accentScale: 1.5, roughness: [0.9, 1] },
  straw: { colors: ["#a08c5c", "#776642", "#6c6b47"], scale: 24, stretch: [1, 0.07, 1], bump: 0.012, detail: 1, accent: 0.16, accentScale: 0.9, roughness: [0.88, 1] },
  shingle: wood(["#7c7467", "#565047", "#8d8b72"], { bump: 0.008 }),
  leaves: { colors: ["#5e6c33", "#3c4a20", "#8a8339"], scale: 9, bump: 0.03, accent: 0.18, accentScale: 1.2, roughness: [0.8, 1], bothSides: true },
  needles: { colors: ["#2d4430", "#0f1a11", "#5a6232"], scale: 8, bump: 0.05, accent: 0.22, accentScale: 0.9, roughness: [0.8, 0.95], bothSides: true },
  apple: { colors: ["#a83f2e", "#7f2b22", "#b9a24a"], scale: 14, bump: 0.001, accent: 0.22, accentScale: 9, detail: 0.2, roughness: [0.35, 0.55] },

  // Water in its forms.
  snow: { colors: ["#d5dbe2", "#b4bfcb", "#e9edf0"], scale: 2.4, bump: 0.016, accent: 0.2, accentScale: 1.2, detail: 0.8, roughness: [0.75, 0.95] },
  water: { colors: ["#33505a", "#223a44", "#567680"], scale: 1.6, bump: 0.012, accent: 0.1, accentScale: 0.8, detail: 0.4, roughness: [0.08, 0.25], clear: 0.22 },
  waterDeep: { colors: ["#1c2f38", "#122028", "#2f4a55"], scale: 1.2, bump: 0.012, accent: 0.1, accentScale: 0.6, detail: 0.4, roughness: [0.08, 0.25] },

  glass: { colors: ["#7f8f8f", "#647474", "#a9b8b4"], scale: 2, bump: 0, detail: 0, roughness: [0.1, 0.25], clear: 0.5 },
  /** Behind a window or down a hole: nothing to see. */
  dark: { colors: ["#14110f", "#0c0a09", "#1c1815"], scale: 4, bump: 0, detail: 0.2, roughness: [1, 1] },
  paper: { colors: ["#cdbf9d", "#b09f7b", "#8f7f5e"], scale: 10, bump: 0.0005, detail: 0.3, roughness: [0.8, 0.95] },
  ink: { colors: ["#3a2f2a", "#241d1a", "#6b3a2f"], scale: 10, bump: 0, detail: 0.2, roughness: [0.8, 0.95] },
} satisfies Record<string, SurfaceRecipe>;

export type SurfaceId = keyof typeof recipes;
export const SURFACES: Readonly<Record<SurfaceId, SurfaceRecipe>> = recipes;
