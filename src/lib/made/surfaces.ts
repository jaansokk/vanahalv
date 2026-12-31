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
  /** It is only light, `glow`'s, laid over whatever lies behind it, as a window's on the snow: its pieces' tone says how much falls where. Each part's state can dim it (./contract.ts `PartPose.light`), and so can a level's light source (`ObjectDef.glowsWith`). */
  lightens?: true;
  /** How much shows through it, from 0, nothing, to 1. */
  clear?: number;
  /** Seen from both sides, as thin cloth and leaves are. */
  bothSides?: boolean;
  /** It is water that moves: how fast it runs along x of each piece's grain, in metres a second, how much its ripples tip it, and how much of it is broken to white, from 0 to 1. It gives back the sky. */
  water?: { runs: number; chop: number; broken?: number };
  /** Open water, on which the low sun or the moon lies as a path of glitter, and how much of the sky it gives back, up to 1, a lake's (../../world/water.ts). */
  open?: number;
}

const wood = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 7, stretch: [1, 0.09, 1], bump: 0.005, accent: 0.1, accentScale: 2, detail: 0.7, roughness: [0.8, 1], ...more });
const cloth = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 14, bump: 0.002, accent: 0.12, accentScale: 1.6, detail: 0.6, roughness: [0.88, 1], ...more });
const metal = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 16, bump: 0.0015, accent: 0.14, accentScale: 5, detail: 0.5, roughness: [0.45, 0.8], metal: 0.55, ...more });
const earth = (colors: [string, string, string], more: Partial<SurfaceRecipe> = {}): SurfaceRecipe => ({ colors, scale: 4, bump: 0.02, accent: 0.2, accentScale: 1.1, roughness: [0.9, 1], ...more });

/** Light by itself, of one colour. Its grain does nothing. */
const light = (colour: string, strength: number): SurfaceRecipe => ({ colors: [colour, colour, colour], scale: 1, bump: 0, glow: { colour, strength }, lightens: true });

const recipes = {
  // Wood. Its grain runs along each piece's own length.
  /** Old wood, grey and brown, as on tools and vessels in use. */
  wood: wood(["#8a7a64", "#5e5242", "#a39a86"]),
  /** Dark wood, by smoke, oil or age. */
  woodDark: wood(["#5a4a38", "#3a2f24", "#6e6250"]),
  /** Pale wood, new or scrubbed: a table top, a peel, a fresh split. */
  woodPale: wood(["#b89d74", "#94794f", "#cbb691"]),
  /** Sawn pine boards on a wall inside, unpainted, gone a dull yellow brown. */
  woodPlank: wood(["#927d5e", "#836f52", "#a08c6d"], { bump: 0.003, accent: 0.08, accentScale: 3 }),
  /** Pine floorboards, scrubbed and trodden for years, close in colour. */
  woodFloor: wood(["#94805f", "#867252", "#9f8c6c"], { bump: 0.003, accent: 0.08, accentScale: 3 }),
  /** Pale wood gone grey with years of use and scrubbing: a farm table, a bowl. */
  woodScrubbed: wood(["#a1917a", "#786a55", "#b7ab95"], { scale: 9 }),
  /** The wood of small vessels, its grain close enough to show on them. */
  woodVessel: wood(["#927c5d", "#604d36", "#a8926f"], { scale: 26, stretch: [1, 0.05, 1], bump: 0.0015, accentScale: 6 }),
  /** Wood under old brown varnish, dulled by hands: a fiddle. */
  varnish: wood(["#634128", "#49301f", "#775337"], { scale: 26, stretch: [1, 0.05, 1], bump: 0.0008, accentScale: 6, roughness: [0.5, 0.75] }),
  /** Wood out in all weathers, silver grey: fences, sheds, boats. */
  woodGrey: wood(["#87847b", "#5f5d56", "#9d9c92"]),
  /** The logs of an old house's walls, even in colour, their sawn ends, and the boards of its roof, doors and floors. */
  logOld: wood(["#8f8473", "#7c7161", "#9b9181"], { scale: 9, bump: 0.007, accentScale: 1.1 }),
  logEnd: { colors: ["#9c8f78", "#877b66", "#a89c86"], scale: 34, bump: 0.003, accent: 0.12, accentScale: 9, detail: 0.9, roughness: [0.85, 1] },
  plankOld: wood(["#958b7c", "#80776a", "#a1988a"], { scale: 11, bump: 0.006, accentScale: 1.6 }),
  /** Wood black with tar, as a boat's hull and a cart's hubs. */
  woodTarred: wood(["#332b24", "#1f1a16", "#453a30"], { roughness: [0.55, 0.85] }),
  /** Wood charred at a fire. */
  woodCharred: wood(["#2a2623", "#141210", "#4a443e"], { bump: 0.01 }),
  /** What shows in the cracks of charred wood: silver grey, as dead wood bleaches. */
  woodBurntGrey: wood(["#6f6c66", "#4b4843", "#8b8880"], { bump: 0.004 }),
  /** Logs and planks burnt black and still standing, with a grey sheen, so that they keep an outline at night, and their burnt ends. */
  logBurnt: wood(["#54504d", "#36322f", "#8b8a87"], { scale: 14, stretch: [1, 0.07, 1], bump: 0.008, accent: 0.16, accentScale: 5, roughness: [0.6, 0.9] }),
  logBurntEnd: { colors: ["#4b4744", "#3f3b38", "#5a5652"], scale: 40, bump: 0.005, accent: 0.08, accentScale: 12, detail: 0.9, roughness: [0.8, 1] },
  /** Painted boards, weathered: a gentleman's house, a steamer's upper works. */
  paintWhite: wood(["#c9c5b8", "#a9a597", "#8b8576"], { bump: 0.002, accent: 0.16 }),
  paintDark: wood(["#3a403d", "#2a2f2d", "#565b55"], { bump: 0.002, accent: 0.12 }),
  paintRed: wood(["#7b4034", "#5c2f27", "#8f6353"], { bump: 0.002, accent: 0.12 }),
  /** Boards painted a pale cream inside, dulled by smoke and hands, even in colour: a ship's cabin. */
  paintCabin: wood(["#b3ae9d", "#a9a493", "#9e9988"], { bump: 0.001, accent: 0.08, accentScale: 1.2, detail: 0.4 }),
  /** Black and white paint on a guard's box, worn by weather. */
  stripeBlack: wood(["#2b2a28", "#232220", "#46423b"], { bump: 0.002, accent: 0.13, accentScale: 5 }),
  stripeWhite: wood(["#b9b4a6", "#aca697", "#8d8574"], { bump: 0.002, accent: 0.13, accentScale: 5 }),
  /** Boughs long dead and barkless, bleached a grey brown. */
  deadwood: wood(["#958c7d", "#665e52", "#b0a696"], { scale: 9, stretch: [1, 0.14, 1], bump: 0.012, accent: 0.16, accentScale: 3, roughness: [0.88, 1] }),
  /** The bark of a big old tree, split in ridges along the trunk. */
  bark: { colors: ["#6c6355", "#3c362e", "#7f8567"], scale: 5, stretch: [1, 0.22, 1], bump: 0.05, accent: 0.2, accentScale: 1.2, roughness: [0.9, 1] },
  /** An old ash's bark, and an apple tree's: grey, with lichen. */
  barkGrey: { colors: ["#77726a", "#48443e", "#8b8f78"], scale: 6, stretch: [1, 0.2, 1], bump: 0.03, accent: 0.18, accentScale: 1.4, roughness: [0.9, 1] },
  /** The thin flaking bark high up an old pine, orange where the sun finds it. */
  barkPine: { colors: ["#93603f", "#5e3a27", "#a97a55"], scale: 6, stretch: [1, 0.35, 1], bump: 0.03, accent: 0.24, accentScale: 1.6, roughness: [0.85, 1] },
  /** Strips of bast, and shoes and baskets plaited of it. */
  bast: { colors: ["#ad8f5f", "#866a42", "#c5ad80"], scale: 22, stretch: [1, 0.06, 1], bump: 0.003, detail: 0.8, roughness: [0.7, 0.95] },
  /** Lime bast fresh from soaking, in strips: pale, and seen from both sides. */
  bastPale: { colors: ["#c4ab7c", "#a88d5f", "#d6c199"], scale: 26, stretch: [1, 0.05, 1], bump: 0.002, detail: 0.9, roughness: [0.65, 0.9], bothSides: true },
  /** Birch leaves on a fresh whisk. */
  leavesBirch: { colors: ["#606f3b", "#4b5a2e", "#7a8246"], scale: 22, bump: 0.002, accent: 0.14, accentScale: 9, roughness: [0.6, 0.85], bothSides: true },
  /** A blueberry's thin leaves, light green, and its green stems. */
  leavesBlueberry: { colors: ["#4f6b2c", "#3d5522", "#6d7a36"], scale: 22, bump: 0.001, accent: 0.16, accentScale: 9, roughness: [0.8, 1], bothSides: true },
  stemGreen: { colors: ["#66733a", "#4c582c", "#7d7a45"], scale: 30, bump: 0.001, accent: 0.1, roughness: [0.7, 0.9] },
  /** A lingonberry's thick leaves, dark green and a little shiny. */
  leavesLingonberry: { colors: ["#31502a", "#24401f", "#4b6332"], scale: 22, bump: 0.001, accent: 0.14, accentScale: 9, roughness: [0.62, 0.85], bothSides: true },
  /** Wild ducks: she is brown, speckled, and he grey, with a brown breast, dark wings and a green head. */
  duckBrown: { colors: ["#8a6b48", "#5b442d", "#a88a62"], scale: 60, bump: 0.001, accent: 0.3, accentScale: 40, roughness: [0.75, 0.95] },
  duckGrey: { colors: ["#a19c90", "#827d73", "#b8b3a6"], scale: 60, bump: 0.001, accent: 0.2, accentScale: 40, roughness: [0.75, 0.95] },
  duckDark: { colors: ["#5d5246", "#40382f", "#756a5b"], scale: 40, stretch: [0.3, 1, 1], bump: 0.001, accent: 0.2, roughness: [0.7, 0.9] },
  duckBreast: { colors: ["#5e3522", "#452618", "#74462d"], scale: 40, bump: 0.001, accent: 0.2, roughness: [0.75, 0.95] },
  duckGreen: { colors: ["#1f5a3c", "#153f2d", "#2f7a4c"], scale: 30, bump: 0, accent: 0.25, roughness: [0.35, 0.55] },
  duckBill: { colors: ["#b99a3a", "#9c7f2c", "#c8ad55"], scale: 40, bump: 0, detail: 0.2, roughness: [0.5, 0.7] },
  duckBillBrown: { colors: ["#9a6a35", "#6c4a29", "#b07f45"], scale: 40, bump: 0, accent: 0.3, accentScale: 30, detail: 0.3, roughness: [0.5, 0.7] },
  /** Ripe berries: a blueberry with its pale bloom, and a lingonberry. */
  berryBlue: { colors: ["#4e5f9e", "#333f78", "#7685b8"], scale: 40, bump: 0, accent: 0.2, accentScale: 24, detail: 0.2, roughness: [0.5, 0.7] },
  berryRed: { colors: ["#b8242a", "#8f1a22", "#cf4a3a"], scale: 30, bump: 0, accent: 0.16, accentScale: 18, detail: 0.2, roughness: [0.25, 0.42] },
  /** A standing birch's trunk: white, with dark marks across it. */
  birchTrunk: { colors: ["#c9c4b6", "#a39d8f", "#1d1b18"], scale: 3, bump: 0.006, birch: true, roughness: [0.7, 0.9] },
  birchBark: { colors: ["#c8b79a", "#a48d6c", "#5d4d3c"], scale: 9, stretch: [0.3, 1.4, 0.3], bump: 0.003, accent: 0.14, accentScale: 6, roughness: [0.7, 0.9] },


  // Metal.
  /** Wrought iron, black from the forge. */
  iron: metal(["#3c3d40", "#28292b", "#54463a"]),
  /** Iron worn bright, as an edge, a bit or a nail's shank. */
  ironBright: metal(["#8b8d90", "#696b6f", "#77675a"], { roughness: [0.3, 0.55], metal: 0.8 }),
  /** Plates beaten out of iron by hand, grey, with rust starting in the hollows. */
  ironPlate: metal(["#7b7a77", "#73716e", "#736960"], { metal: 0.35, roughness: [0.42, 0.7], bump: 0.004, scale: 34, accent: 0.06, accentScale: 16 }),
  /** Forged iron in use for years, grey brown and dull, so that it still shows in poor light. */
  ironWorn: metal(["#6b6660", "#4b4743", "#6e4c38"], { metal: 0.2, roughness: [0.5, 0.75], bump: 0.003, scale: 22, accent: 0.2 }),
  ironRust: metal(["#6a4632", "#442d22", "#875b3e"], { metal: 0.2, roughness: [0.8, 1], bump: 0.003 }),
  /** Gold, warm and worn. It gives a little light back of its own accord, as there is nothing round it to mirror. */
  gold: metal(["#fab40a", "#a06002", "#ffe564"], { metal: 0.3, roughness: [0.18, 0.4], scale: 30, accent: 0.24, glow: { colour: "#c27a00", strength: 0.56 } }),
  copper: metal(["#a8623d", "#7e4529", "#5e7a63"], { metal: 0.8, roughness: [0.3, 0.6], accent: 0.06 }),
  /** Copper pans in daily use, wiped but not polished. Less metallic than `copper`, so that they still show in a dark room. */
  copperDull: metal(["#a5633f", "#985a39", "#8a5236"], { metal: 0.3, scale: 9, roughness: [0.36, 0.55], accent: 0.1, bump: 0.001 }),
  brass: metal(["#a88a4a", "#7d6433", "#c3a868"], { metal: 0.8, roughness: [0.3, 0.55] }),
  /** Sheet metal on a roof, once painted. */
  sheetMetal: metal(["#5b5f5e", "#474b4b", "#7a5a45"], { metal: 0.35, scale: 3, roughness: [0.5, 0.8] }),

  // Skins and cloth.
  leather: { colors: ["#5b3f2a", "#3d2a1c", "#75573c"], scale: 16, bump: 0.002, accent: 0.15, accentScale: 4, roughness: [0.55, 0.85] },
  /** Boots and belts, blacked. */
  leatherBlack: { colors: ["#33302d", "#242120", "#4a423a"], scale: 16, bump: 0.002, accent: 0.15, accentScale: 4, roughness: [0.5, 0.8] },
  /** A raw hide's flesh side, pale and stiff. */
  hide: { colors: ["#c1a688", "#9d7f62", "#a56a55"], scale: 6, bump: 0.004, accent: 0.18, accentScale: 1.8, roughness: [0.6, 0.9] },
  /** A raw ox or horse hide: its hair side, a pale red brown, and its flesh side, pale and dry, more even than `hide`. */
  hideHair: { colors: ["#8c6a50", "#7d5d46", "#a08068"], scale: 60, stretch: [1, 0.3, 1], bump: 0.002, detail: 1, accent: 0.14, accentScale: 6, roughness: [0.75, 0.98] },
  hideFlesh: { colors: ["#bfa88a", "#ab9071", "#b58a70"], scale: 9, bump: 0.003, accent: 0.16, accentScale: 3.5, detail: 0.6, roughness: [0.6, 0.85] },
  /** A hide's hair side. */
  hair: { colors: ["#6b4a31", "#452f20", "#8a6a4a"], scale: 26, stretch: [1, 0.18, 1], bump: 0.004, detail: 1, roughness: [0.8, 1] },
  /** Plain brown fur, thick and even: a collar, the edge of a hat. */
  fur: { colors: ["#4b3a2b", "#3b2d21", "#5e4a37"], scale: 34, stretch: [1, 0.3, 1], bump: 0.006, detail: 1, accent: 0.14, accentScale: 9, roughness: [0.9, 1] },
  /** Thick wool dyed a dull red: a rich man's cloak. */
  woolRed: cloth(["#5f2f2a", "#532824", "#6b3934"], { scale: 40, bump: 0.003, detail: 1, accent: 0.08, accentScale: 6 }),
  linen: cloth(["#c9bfa6", "#a99e84", "#8d8168"]),
  linenWhite: cloth(["#d9d5c8", "#bcb7a8", "#a19a88"]),
  linenBlue: cloth(["#46536a", "#333d50", "#5e6a7d"]),
  woolGrey: cloth(["#6b675f", "#4f4c46", "#807b71"], { bump: 0.004 }),
  /** Coarse homespun wool, undyed, even in colour: a bed's cover, a sack for the road. */
  woolCoarse: cloth(["#6f685d", "#645e53", "#7a7367"], { scale: 60, bump: 0.003, detail: 1, accent: 0.06, accentScale: 9 }),
  /** Coarse unbleached linen, even in colour: a pillow, a bread cloth. */
  linenCoarse: cloth(["#aba087", "#9c9179", "#b9af98"], { scale: 60, bump: 0.002, detail: 1, accent: 0.06, accentScale: 7 }),
  woolBrown: cloth(["#5e4a37", "#423427", "#725d47"], { bump: 0.004 }),
  woolDark: cloth(["#34322f", "#232120", "#474440"], { bump: 0.004 }),
  silk: cloth(["#8d4a3f", "#6c342d", "#b98a5c"], { roughness: [0.4, 0.65], bump: 0.001, detail: 0.3 }),
  /** A soldier's greatcoat, thick and grey, even in colour, and its dark lining. */
  coatGrey: cloth(["#6d6b67", "#63615d", "#78756f"], { scale: 80, bump: 0.003, detail: 1, accent: 0.08, accentScale: 9 }),
  coatLining: cloth(["#38342f", "#2f2b27", "#423d37"], { scale: 40, bump: 0.001 }),
  /** Plain silk, a deep wine red, and the darker band along its edge. */
  silkWine: cloth(["#6b202b", "#611b26", "#762833"], { scale: 30, bump: 0.0004, detail: 0.3, accent: 0.06, accentScale: 5, roughness: [0.46, 0.6] }),
  silkWineDark: cloth(["#371019", "#300d15", "#401620"], { scale: 30, bump: 0.0004, detail: 0.3, accent: 0.06, accentScale: 5, roughness: [0.46, 0.6] }),
  /** Old felt, worn thin at its edges. */
  felt: cloth(["#594b3d", "#4c4034", "#695a4a"], { scale: 160, bump: 0.0008, detail: 1, accent: 0.1, accentScale: 40 }),
  sacking: cloth(["#9a8461", "#74613f", "#b19d78"], { scale: 20, bump: 0.003, detail: 0.9 }),
  rope: { colors: ["#a08a62", "#776341", "#bda97f"], scale: 40, stretch: [1, 0.5, 1], bump: 0.004, detail: 1, roughness: [0.85, 1] },
  /** The twine of a fishing net, steeped in bark and bleached again by sun and water. */
  netTwine: { colors: ["#857866", "#776b5a", "#938674"], scale: 30, bump: 0.001, detail: 0.6, accent: 0.1, accentScale: 5, roughness: [0.9, 1] },
  /** A sack of coarse tow, even in colour. */
  sackCoarse: cloth(["#8f7b5b", "#877354", "#978363"], { scale: 90, bump: 0.003, detail: 1, accent: 0.08, accentScale: 12 }),
  /** Split willow or spruce, as big baskets are woven of, gone grey brown, and the chaff in one. */
  splint: { colors: ["#8d795a", "#6c5a41", "#a4906c"], scale: 18, stretch: [1, 0.12, 1], bump: 0.003, detail: 0.9, accent: 0.12, accentScale: 4, roughness: [0.8, 1] },
  chaff: { colors: ["#b39d68", "#96814f", "#c9b584"], scale: 60, bump: 0.012, detail: 1, accent: 0.24, accentScale: 34, roughness: [0.92, 1] },
  /** Skin, hair and beard, which the game shows as part of a plain dark figure. */
  skin: cloth(["#a58a76", "#957a67", "#b19682"], { bump: 0, detail: 0.2, accent: 0 }),
  hairBrown: { colors: ["#4a3e34", "#332a23", "#5f5144"], scale: 30, stretch: [1, 0.15, 1], bump: 0.003, detail: 1, roughness: [0.75, 0.95] },
  beard: { colors: ["#8f8b82", "#6d6a62", "#aaa69b"], scale: 30, stretch: [1, 0.15, 1], bump: 0.004, detail: 1, roughness: [0.85, 1] },
  // The hair of a full beard. Its locks stand up in its own shape, so it has no bump: on the many
  // faces that are nearly edge-on along its outline, a bump goes to dark specks.
  /** Brown hair going grey hair by hair, as a beard does before the head, and what of it is still brown. */
  hairGreying: { colors: ["#574a3e", "#b5aa9a", "#574a3e"], scale: 32, stretch: [1, 0.15, 1], bump: 0, detail: 1, roughness: [0.8, 0.98] },
  beardBrown: { colors: ["#4a3e34", "#332a23", "#5f5144"], scale: 32, stretch: [1, 0.15, 1], bump: 0, detail: 1, roughness: [0.8, 0.98] },
  /** An old person's hair, nearly white, and his beard. */
  hairWhite: { colors: ["#b9b2a2", "#978f7f", "#cdc7b8"], scale: 30, stretch: [1, 0.15, 1], bump: 0.004, detail: 1, roughness: [0.85, 1] },
  beardWhite: { colors: ["#b9b2a2", "#948b7b", "#cdc7b8"], scale: 32, stretch: [1, 0.15, 1], bump: 0, detail: 1, roughness: [0.85, 1] },

  // Food.
  breadCrust: { colors: ["#6d4426", "#472a17", "#a97e4d"], scale: 12, bump: 0.006, accent: 0.2, accentScale: 5, detail: 0.8, roughness: [0.7, 0.95] },
  breadCrumb: { colors: ["#a07f57", "#7f6040", "#b79a72"], scale: 34, bump: 0.005, detail: 1, roughness: [0.95, 1] },
  /** A white loaf's crust, golden: the house of bread. */
  whiteCrust: { colors: ["#cc9250", "#b5793d", "#d8ab70"], scale: 5, bump: 0.008, accent: 0.3, accentScale: 17, detail: 0.7, roughness: [0.62, 0.9] },
  /** The same crust under flour, a little and a lot: one pattern of specks, which spreads. */
  whiteCrustDusted: { colors: ["#cc9250", "#b5793d", "#d3a469"], scale: 5, bump: 0.006, accent: 0.42, accentScale: 17, detail: 0.7, roughness: [0.7, 0.95] },
  whiteCrustFloured: { colors: ["#cc9250", "#b5793d", "#dcb985"], scale: 5, bump: 0.006, accent: 0.55, accentScale: 17, detail: 0.7, roughness: [0.8, 1] },
  /** Its crumb, with small holes all through it, which its bump below 0 sinks, and the same where it is walled in and the light on it is warmer. */
  whiteCrumb: { colors: ["#f8e8c2", "#f1ddb0", "#e8d0a1"], scale: 7, bump: -0.007, accent: 0.42, accentScale: 34, detail: 0.35, roughness: [0.95, 1] },
  whiteCrumbWarm: { colors: ["#fae2b0", "#f3d59c", "#e9c78f"], scale: 7, bump: -0.007, accent: 0.42, accentScale: 34, detail: 0.35, roughness: [0.95, 1] },
  /** A rye loaf's crust, dusted with flour. Where none lies the loaf itself darkens it. */
  breadFloured: { colors: ["#87745f", "#6b543e", "#ada08d"], scale: 26, bump: 0.003, accent: 0.24, accentScale: 13, detail: 1, roughness: [0.85, 1] },
  porridge: { colors: ["#b8a377", "#98845b", "#cbb88f"], scale: 24, bump: 0.004, roughness: [0.6, 0.9] },
  /** Thin soup, and home-brewed ale. */
  soup: { colors: ["#8f7440", "#6d5529", "#b39a5c"], scale: 9, bump: 0.001, accent: 0.2, accentScale: 14, detail: 0.3, roughness: [0.18, 0.4] },
  ale: { colors: ["#5e4123", "#50361b", "#8d7650"], scale: 5, bump: 0.002, accent: 0.2, accentScale: 7, detail: 0.3, roughness: [0.15, 0.35] },
  soap: { colors: ["#b8ae98", "#a89d84", "#c8bfac"], scale: 8, bump: 0.001, detail: 0.2, roughness: [0.4, 0.6] },
  bone: { colors: ["#cfc6ae", "#a89c80", "#8a7d62"], scale: 14, bump: 0.002, accent: 0.15, accentScale: 5, roughness: [0.6, 0.9] },
  /** Old teeth, browner than the bone they stand in, and horn: a cow's, a beak. */
  tooth: { colors: ["#b9a883", "#8c7a57", "#6b5a3f"], scale: 30, stretch: [1, 0.3, 1], bump: 0.001, accent: 0.18, accentScale: 9, roughness: [0.45, 0.7] },
  horn: { colors: ["#75634a", "#4a3d2e", "#8f7c5d"], scale: 16, stretch: [1, 0.25, 1], bump: 0.0015, accent: 0.14, accentScale: 5, roughness: [0.5, 0.75] },

  // Fire.
  ember: { colors: ["#5a1d0c", "#2a1410", "#8d8078"], scale: 26, bump: 0.01, accent: 0.18, accentScale: 9, roughness: [0.9, 1], glow: { colour: "#ff5a1c", strength: 1.7 } },
  /** A burning coal: a dark crust with the fire showing through where it has cracked. `ember` is the fire itself. */
  emberCrust: { colors: ["#5a1d0c", "#2a1410", "#2b2320"], scale: 44, bump: 0.008, accent: 0.52, accentScale: 30, roughness: [0.9, 1], glow: { colour: "#ff4f16", strength: 1.6 } },
  /** The same nearly out: a low red in a few cracks. */
  emberLow: { colors: ["#3a211a", "#211917", "#2e2927"], scale: 44, bump: 0.008, accent: 0.58, accentScale: 30, roughness: [0.9, 1], glow: { colour: "#b02a0c", strength: 0.6 } },
  /** A dull red fire seen through a chink, the wood right at the chink that it reddens, and the dark of a room it is far back in. */
  chinkGlow: { colors: ["#7a2410", "#5a180b", "#8a3012"], scale: 3, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#f0400f", strength: 1.5 } },
  chinkEdge: { colors: ["#3a1610", "#2a100c", "#451c14"], scale: 9, bump: 0, accent: 0, detail: 0.4, roughness: [1, 1], glow: { colour: "#6e1606", strength: 0.55 } },
  redDark: { colors: ["#180b09", "#120807", "#1d0e0b"], scale: 0.4, bump: 0, accent: 0, detail: 0.2, roughness: [1, 1], glow: { colour: "#4e0f05", strength: 0.34 } },
  flame: { colors: ["#ffb347", "#ff7a1f", "#ffe39a"], scale: 5, bump: 0, detail: 0, roughness: [1, 1], glow: { colour: "#ff9a3c", strength: 2.4 }, clear: 0.25 },
  /** The outside of a flame, redder and thinner than its middle. */
  flameEdge: { colors: ["#e0641c", "#c8430f", "#f08a2c"], scale: 5, bump: 0, detail: 0, roughness: [1, 1], glow: { colour: "#ff4d10", strength: 0.9 }, clear: 0.45 },
  /**
   * A devil's pale eye, its dimmer edge, and the dark it lies in (./eyes.ts). Its light is even: its
   * grain is far finer than any picture shows, and gives way to its mean.
   */
  eyePale: { colors: ["#dfe3d0", "#dfe3d0", "#dfe3d0"], scale: 4000, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#dbe0bf", strength: 1.5 } },
  eyeEdge: { colors: ["#a9ad90", "#a9ad90", "#a9ad90"], scale: 4000, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#a8ae84", strength: 0.62 } },
  eyeHollow: { colors: ["#0f0d0b", "#0a0908", "#15120f"], scale: 6, bump: 0, accent: 0, detail: 0.2, roughness: [1, 1] },
  coal: { colors: ["#2b2927", "#171514", "#5b5650"], scale: 18, bump: 0.01, accent: 0.2, accentScale: 7, roughness: [0.85, 1] },
  /** A coal gone over to ash: black still, with a grey bloom in patches. */
  coalAshy: { colors: ["#4a4642", "#2a2725", "#8d8981"], scale: 20, bump: 0.01, accent: 0.34, accentScale: 24, roughness: [0.95, 1] },
  /** Coal smoke, drawn in many thin layers one inside the other, so that its edge is soft. */
  smoke: { colors: ["#6f6d69", "#5d5b58", "#85827d"], scale: 1.6, bump: 0, accent: 0.1, accentScale: 0.9, detail: 0.2, roughness: [1, 1], clear: 0.87 },
  steam: { colors: ["#b9bcbd", "#a9adaf", "#c9cccc"], scale: 1.6, bump: 0, accent: 0.1, accentScale: 0.9, detail: 0.2, roughness: [1, 1], clear: 0.8, bothSides: true },
  ash: { colors: ["#8d8981", "#6c6861", "#b0aca3"], scale: 16, bump: 0.008, roughness: [0.98, 1] },
  soot: { colors: ["#2a2725", "#191716", "#3b3733"], scale: 9, bump: 0.004, roughness: [0.92, 1] },

  // Stone, earth and what covers them.
  fieldstone: { colors: ["#85827a", "#5e5c56", "#9aa085"], scale: 5, bump: 0.02, accent: 0.24, accentScale: 1.7, roughness: [0.8, 1] },
  /** The same, reddish granite or nearly black, for a wall of unlike stones, and the lime mortar between them. */
  fieldstoneRed: { colors: ["#7f6a5f", "#5d4b43", "#94857a"], scale: 7, bump: 0.014, accent: 0.2, accentScale: 2.6, roughness: [0.8, 1] },
  fieldstoneDark: { colors: ["#5f5e5b", "#444341", "#75766c"], scale: 7, bump: 0.014, accent: 0.2, accentScale: 2.2, roughness: [0.8, 1] },
  /** Concrete cast in a mould and out in the weather for many years, as a well's rings: pale grey, with darker clouds in it. */
  concrete: { colors: ["#a09d94", "#7d7a72", "#b3b0a5"], scale: 9, bump: 0.005, accent: 0.2, accentScale: 1.6, detail: 0.6, roughness: [0.86, 1] },
  /** Big boulders of granite, grey and reddish, fine in the grain, so that no blotch is as wide as a stone. */
  granite: { colors: ["#7a7770", "#716e67", "#838176"], scale: 60, bump: 0.005, accent: 0.14, accentScale: 22, roughness: [0.8, 1] },
  graniteRed: { colors: ["#7c665b", "#725d52", "#857369"], scale: 60, bump: 0.005, accent: 0.14, accentScale: 22, roughness: [0.8, 1] },
  /** Stone that has lain by a fire: grey black, close in colour. */
  stoneBurnt: { colors: ["#696763", "#5f5d5a", "#74716c"], scale: 30, bump: 0.006, accent: 0.12, accentScale: 14, roughness: [0.8, 1] },
  mortar: { colors: ["#7d766a", "#5f594e", "#918a7c"], scale: 12, bump: 0.006, accent: 0.2, accentScale: 2, roughness: [0.95, 1] },
  /** The soft sandstone of south-east Estonia, in its fine level layers: pale, pink, red and yellow. */
  sandstonePale: { colors: ["#a5927e", "#998672", "#b09d89"], scale: 26, stretch: [0.12, 1, 0.12], bump: 0.008, accent: 0.16, accentScale: 3, roughness: [0.9, 1] },
  sandstonePink: { colors: ["#a18570", "#957964", "#ab907b"], scale: 26, stretch: [0.12, 1, 0.12], bump: 0.008, accent: 0.16, accentScale: 3, roughness: [0.9, 1] },
  sandstoneRed: { colors: ["#97705a", "#8b654f", "#a27c65"], scale: 26, stretch: [0.12, 1, 0.12], bump: 0.008, accent: 0.16, accentScale: 3, roughness: [0.9, 1] },
  sandstoneYellow: { colors: ["#a48a69", "#987e5e", "#ae9576"], scale: 26, stretch: [0.12, 1, 0.12], bump: 0.008, accent: 0.16, accentScale: 3, roughness: [0.9, 1] },
  /** Granite dressed to blocks, as a bridge's arch ring. */
  cutStone: { colors: ["#8f8a80", "#6c675e", "#a7a08f"], scale: 11, bump: 0.008, accent: 0.16, accentScale: 2.4, roughness: [0.8, 1] },
  brick: { colors: ["#87513c", "#643a2b", "#a97a62"], scale: 14, bump: 0.005, accent: 0.18, accentScale: 5, roughness: [0.85, 1] },
  /** Red clay thrown on a wheel, under a brown glaze. */
  clayGlazed: { colors: ["#70502c", "#583d22", "#7f6432"], scale: 9, bump: 0.0008, accent: 0.16, accentScale: 4, detail: 0.4, roughness: [0.28, 0.5] },
  /** Clay smoothed over an oven by hand, grey with smoke. */
  clayOven: { colors: ["#857c6e", "#776f62", "#938a7c"], scale: 7, bump: 0.008, accent: 0.14, accentScale: 1.8, roughness: [0.9, 1] },
  /** The clay of an oven fired far too hot, for years: brown black. */
  clayBurnt: { colors: ["#5f534a", "#534840", "#6b5e54"], scale: 9, bump: 0.009, accent: 0.12, accentScale: 3, roughness: [0.88, 1] },
  /** Lime plaster, cracked and stained. */
  plaster: { colors: ["#c8c0ae", "#aaa18d", "#8b8270"], scale: 2.2, bump: 0.006, accent: 0.16, accentScale: 0.9, roughness: [0.9, 1] },
  /** The same outside, limewashed long ago and grey with weather, even in colour, and the raised bands and columns on it, a little paler. */
  plasterWorn: { colors: ["#a39b89", "#978f7d", "#8e8674"], scale: 9, bump: 0.004, accent: 0.14, accentScale: 1.4, detail: 0.8, roughness: [0.92, 1] },
  plasterBand: { colors: ["#b4ad9b", "#a8a08e", "#989080"], scale: 12, bump: 0.003, accent: 0.12, accentScale: 2, detail: 0.7, roughness: [0.9, 1] },
  /** Limewash inside, put on by hand year after year, and a wall painted a dull dark red with glue paint. */
  limewash: { colors: ["#c3bcab", "#b9b2a1", "#aea694"], scale: 6, bump: 0.007, accent: 0.12, accentScale: 1.6, detail: 0.5, roughness: [0.92, 1] },
  gluePaintRed: { colors: ["#834538", "#7a4034", "#713c31"], scale: 7, bump: 0.002, accent: 0.12, accentScale: 1.3, detail: 0.6, roughness: [0.9, 1] },
  /** Where a wall is cut away to look into a room: plain and dark, so that the eye goes past it. */
  wallCut: { colors: ["#5a544a", "#544e45", "#615b50"], scale: 14, bump: 0.003, accent: 0.08, accentScale: 5, roughness: [0.95, 1] },
  /** White glazed stove tiles, their glaze gone dull. */
  tileWhite: { colors: ["#c2bcaa", "#b8b19e", "#ada591"], scale: 5, bump: 0.0008, accent: 0.1, accentScale: 5, detail: 0.3, roughness: [0.34, 0.55] },
  /** Slabs of grey limestone, trodden smooth. */
  flagstone: { colors: ["#85817a", "#7a766f", "#918c82"], scale: 12, bump: 0.005, accent: 0.14, accentScale: 3, detail: 0.7, roughness: [0.7, 0.95] },
  roofTile: { colors: ["#7d4a36", "#5b3527", "#7f7a5c"], scale: 9, bump: 0.006, accent: 0.2, accentScale: 1.4, roughness: [0.8, 1] },
  earth: earth(["#5a4a38", "#3d3226", "#6d5d47"]),
  /** Ash trodden hard. */
  ashTrodden: earth(["#7c7a77", "#71706c", "#898783"], { scale: 22, bump: 0.008, accent: 0.12, accentScale: 5 }),
  /** Sandy earth, trodden or dug, even in colour, and dark topsoil beside it. */
  earthSandy: earth(["#7b6750", "#746049", "#836f57"], { scale: 24, bump: 0.01, accent: 0.09, accentScale: 7 }),
  earthDark: earth(["#4b3e30", "#403528", "#574939"], { scale: 20, bump: 0.012, accent: 0.16, accentScale: 5 }),
  /** Yellow and red sand, cut with a spade. */
  sandDugYellow: earth(["#97794f", "#8a6d45", "#a3855c"], { scale: 22, bump: 0.008, accent: 0.12, accentScale: 5 }),
  sandDugRed: earth(["#85583e", "#794e36", "#92654a"], { scale: 22, bump: 0.008, accent: 0.12, accentScale: 5 }),
  mud: earth(["#443a2e", "#2e271f", "#5b4e3d"], { roughness: [0.5, 0.85] }),
  /** Mud from a pond's bed, dried pale and hard, and the wet dark skin of what lay in it. */
  mudDry: earth(["#6f6351", "#625747", "#7d715d"], { scale: 20, bump: 0.008, accent: 0.14, accentScale: 5 }),
  slick: { colors: ["#23201c", "#181512", "#302b25"], scale: 7, bump: 0.008, accent: 0.16, accentScale: 2, detail: 0.6, roughness: [0.36, 0.62] },
  sand: earth(["#a8977a", "#8a7a5f", "#beb093"], { scale: 9, bump: 0.008 }),
  /** The reddish sand of a wide lake's shore, and the white edge of a wave on it. */
  sandShore: earth(["#9f8468", "#93785c", "#ab9177"], { scale: 26, bump: 0.005, accent: 0.16, accentScale: 7 }),
  foam: { colors: ["#b9c2c1", "#8fa0a3", "#d3d9d6"], scale: 34, bump: 0.008, accent: 0.24, accentScale: 16, roughness: [0.7, 0.95], bothSides: true },
  grass: earth(["#4d5630", "#424b29", "#625f38"], { scale: 26, bump: 0.03 }),
  /** Turf as pale as a level's own meadow (../../world/landscape/groundMaterial.ts), for what lies in one, and the edge of it, which thins out into that meadow. */
  turf: earth(["#7d7743", "#69703b", "#8b7f55"], { scale: 6, bump: 0.02, accent: 0.3, accentScale: 0.5 }),
  turfEdge: earth(["#7d7743", "#69703b", "#8b7f55"], { scale: 6, bump: 0.02, accent: 0.3, accentScale: 0.5, fades: true }),
  moss: earth(["#4d5a2e", "#333e20", "#707339"], { scale: 14, bump: 0.02 }),
  reed: { colors: ["#8f8456", "#6b6640", "#aba073"], scale: 14, stretch: [1, 0.1, 1], bump: 0.003, roughness: [0.8, 1], bothSides: true },
  hay: { colors: ["#a59257", "#7c6b3c", "#7f8148"], scale: 30, stretch: [1, 0.25, 1], bump: 0.02, detail: 1, accent: 0.2, accentScale: 1.5, roughness: [0.9, 1] },
  /** The shade in a hollow pressed into any ground, which shows through it, and the earth pushed up about it. */
  printShade: earth(["#14100c", "#100d0a", "#1a1510"], { scale: 9, bump: 0, accent: 0.1, fades: true, clear: 0.34 }),
  /** Ground a fire has burnt black, passing into what it was round the fire. */
  scorched: earth(["#1b1714", "#120f0d", "#2a231d"], { scale: 12, bump: 0.006, accent: 0.16, fades: true, clear: 0.08 }),
  printRim: earth(["#a3906f", "#927f60", "#b39f7d"], { scale: 14, bump: 0.012, accent: 0.14, accentScale: 4, fades: true, clear: 0.12 }),
  /** Something shaggy by the road at night: old grass, moss and roots, nearly black. */
  shagDark: { colors: ["#35312a", "#211e1a", "#464033"], scale: 30, stretch: [1, 0.2, 1], bump: 0.02, detail: 1, accent: 0.2, accentScale: 1.8, roughness: [0.92, 1] },
  /** Hay from inside a stack, dry and a dull yellow. */
  hayDry: { colors: ["#988a62", "#6f6446", "#87835c"], scale: 26, stretch: [1, 0.12, 1], bump: 0.015, detail: 1, accent: 0.2, accentScale: 1.3, roughness: [0.92, 1] },
  /** Hay that has stood out all winter, grey outside. */
  hayOld: { colors: ["#857b64", "#595240", "#9b9279"], scale: 26, stretch: [1, 0.12, 1], bump: 0.02, detail: 1, accent: 0.2, accentScale: 1.3, roughness: [0.92, 1] },
  straw: { colors: ["#a08c5c", "#776642", "#6c6b47"], scale: 24, stretch: [1, 0.07, 1], bump: 0.012, detail: 1, accent: 0.16, accentScale: 0.9, roughness: [0.88, 1] },
  /** Thatch some years old: rye straw gone grey brown, its stalks lying down the slope. */
  thatchOld: { colors: ["#877d68", "#6d6452", "#989078"], scale: 30, stretch: [1, 0.06, 1], bump: 0.01, detail: 1, accent: 0.12, accentScale: 1.2, roughness: [0.9, 1] },
  /** Thatch that fire has run over: brown black, and greyer where only the ash of it is left. */
  thatchBurnt: { colors: ["#625e59", "#46423e", "#827d75"], scale: 30, stretch: [1, 0.06, 1], bump: 0.012, detail: 1, accent: 0.16, accentScale: 1.6, roughness: [0.9, 1] },
  shingle: wood(["#7c7467", "#565047", "#8d8b72"], { bump: 0.008 }),
  leaves: { colors: ["#5e6c33", "#3c4a20", "#8a8339"], scale: 9, bump: 0.03, accent: 0.18, accentScale: 1.2, roughness: [0.8, 1], bothSides: true },
  /** Broad fresh leaves on a twig that has to be found by lantern light and at dusk: greener than any others here. */
  leavesFresh: { colors: ["#73a846", "#619438", "#8abb58"], scale: 16, bump: 0.002, accent: 0.14, accentScale: 7, roughness: [0.6, 0.85], bothSides: true },
  /** Fireweed's flowers, a dull purple pink. */
  fireweed: { colors: ["#93517a", "#7a3f64", "#a96a90"], scale: 30, bump: 0.001, accent: 0.14, accentScale: 9, roughness: [0.75, 0.95], bothSides: true },
  needles: { colors: ["#2d4430", "#0f1a11", "#5a6232"], scale: 8, bump: 0.05, accent: 0.22, accentScale: 0.9, roughness: [0.8, 0.95], bothSides: true },
  apple: { colors: ["#a83f2e", "#7f2b22", "#b9a24a"], scale: 14, bump: 0.001, accent: 0.22, accentScale: 9, detail: 0.2, roughness: [0.35, 0.55] },

  // Water in its forms.
  snow: { colors: ["#d5dbe2", "#b4bfcb", "#e9edf0"], scale: 2.4, bump: 0.016, accent: 0.2, accentScale: 1.2, detail: 0.8, roughness: [0.75, 0.95] },
  /** Snow over a wide stretch of ground, more even than a heap of it, and the same trodden down. */
  snowField: { colors: ["#d2dae2", "#c0cbd7", "#dee5ea"], scale: 1.3, bump: 0.012, accent: 0.2, accentScale: 0.6, detail: 0.9, roughness: [0.8, 1] },
  snowTrodden: { colors: ["#bac7d5", "#a9b8c8", "#c8d3dd"], scale: 5, bump: 0.012, accent: 0.2, accentScale: 2.4, detail: 0.9, roughness: [0.7, 0.9] },
  /** Hoar frost on hanging twigs, thin enough to be seen from both sides. */
  frost: { colors: ["#cdd7e0", "#a5b4c4", "#e8edf1"], scale: 7, bump: 0.01, accent: 0.2, accentScale: 3, detail: 0.8, roughness: [0.8, 1], bothSides: true },
  water: { colors: ["#33505a", "#223a44", "#567680"], scale: 1.6, bump: 0.012, accent: 0.1, accentScale: 0.8, detail: 0.4, roughness: [0.08, 0.25], clear: 0.22, open: 0.5 },
  /** Water with no bottom to it, black. */
  waterBlack: { colors: ["#0d0f10", "#08090a", "#15181a"], scale: 1.1, bump: 0.003, accent: 0, accentScale: 0.6, detail: 0.2, roughness: [0.2, 0.32], open: 0.3 },
  /** A small pond's water, brown and nearly black. */
  waterPond: { colors: ["#1b2020", "#111514", "#2b322e"], scale: 1.1, bump: 0.006, accent: 0.1, accentScale: 0.6, detail: 0.3, roughness: [0.34, 0.5], open: 0.5 },
  /** A wide lake's water, brown grey, its ripples lying along the waves, x. */
  waterLake: { colors: ["#35474b", "#2a3a3e", "#435659"], scale: 5, stretch: [0.3, 1, 1], bump: 0.014, accent: 0.12, accentScale: 1.4, detail: 0.5, roughness: [0.36, 0.56], clear: 0.16, open: 0.5 },
  /** A forest river's: clear, but brown from the bogs it comes from, its ripples along the current, x. */
  waterRiver: { colors: ["#34332b", "#282922", "#444238"], scale: 6, stretch: [0.22, 1, 1], bump: 0.012, accent: 0.12, accentScale: 1.4, detail: 0.5, roughness: [0.34, 0.54], clear: 0.14, open: 0.5 },
  /** A mill pond's: brown and nearly black, but for the sky on it, and hardly moving. */
  waterMill: { colors: ["#1b241f", "#131a15", "#28322b"], scale: 1.9, stretch: [1, 1, 1.5], bump: 0, accent: 0.1, accentScale: 0.6, detail: 0.3, roughness: [0.2, 0.3], water: { runs: 0.04, chop: 0.16 } },
  /** A brook over its stones, seen through, gone at its edges as its tone says, and the same after a gate has been opened on it. */
  waterBrook: { colors: ["#3a3a2e", "#2b2c23", "#4c4a3b"], scale: 5, stretch: [0.4, 1, 1], bump: 0, accent: 0.1, accentScale: 1.4, detail: 0.6, roughness: [0.2, 0.35], fades: true, clear: 0.2, water: { runs: 0.45, chop: 0.34, broken: 0.1 } },
  waterSpate: { colors: ["#4a4a3d", "#36362b", "#5e5c4c"], scale: 5, stretch: [0.34, 1, 1], bump: 0.012, accent: 0.1, accentScale: 1.4, detail: 0.8, roughness: [0.25, 0.45], fades: true, clear: 0.12, water: { runs: 1.7, chop: 0.6, broken: 0.6 } },
  /** Water that falls or is driven out white: a thin veil over a dam's planks, and what comes from under its gate. */
  waterVeil: { colors: ["#8b9b9a", "#6d7d7d", "#a9b5b3"], scale: 9, stretch: [0.13, 1, 1.4], bump: 0.01, accent: 0.1, accentScale: 3, detail: 0.8, roughness: [0.2, 0.45], fades: true, clear: 0.34, bothSides: true, water: { runs: 1.5, chop: 0.3, broken: 0.45 } },
  waterWhite: { colors: ["#93a19f", "#74827f", "#b6c0bc"], scale: 9, stretch: [0.2, 1, 1], bump: 0.03, accent: 0.14, accentScale: 5, detail: 1, roughness: [0.4, 0.8], fades: true, clear: 0.06, bothSides: true, water: { runs: 2.6, chop: 0.5, broken: 0.95 } },
  waterDeep: { colors: ["#1c2f38", "#122028", "#2f4a55"], scale: 1.2, bump: 0.012, accent: 0.1, accentScale: 0.6, detail: 0.4, roughness: [0.08, 0.25], open: 0.5 },

  glass: { colors: ["#7f8f8f", "#647474", "#a9b8b4"], scale: 2, bump: 0, detail: 0, roughness: [0.1, 0.25], clear: 0.5 },
  /** A window's pane by day, with a dark room behind it, and by night, with a candle in that room. */
  paneDark: { colors: ["#1f2322", "#191d1c", "#2a2e2c"], scale: 1.4, bump: 0.0012, accent: 0.1, accentScale: 0.9, detail: 0.1, roughness: [0.24, 0.42] },
  paneLit: { colors: ["#c98a3f", "#b97a34", "#d79c52"], scale: 0.5, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#e2933a", strength: 0.95 } },
  /** Light from a fire behind it: through a window's panes, and where it falls on snow or a floor. */
  paneGlow: light("#ff8a2a", 0.95),
  lightFallen: light("#ff9a48", 0.4),
  /** Light from snow by night, where it falls in under a roof. */
  snowLightFallen: light("#86a9ea", 0.34),
  /** Fire seen through the cloth it is held in. */
  clothGlow: light("#ff5a1a", 1.5),
  /** The blue of a winter evening, seen through a gap in a wall. */
  gapBlue: light("#6f9ae0", 0.5),
  /** The day, seen from far down through a hole, and its light where it falls through dust. */
  daylight: { colors: ["#aab4b8", "#9eaab0", "#b6bfc1"], scale: 0.6, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#a9bcc6", strength: 0.6 } },
  daylightFall: { colors: ["#aab4b8", "#a2adb2", "#b2bbbe"], scale: 0.6, bump: 0, accent: 0, detail: 0, roughness: [1, 1], glow: { colour: "#a9bcc6", strength: 0.3 }, clear: 0.965, bothSides: true },
  /** Behind a window or down a hole: nothing to see. */
  dark: { colors: ["#14110f", "#0c0a09", "#1c1815"], scale: 4, bump: 0, detail: 0.2, roughness: [1, 1] },
  paper: { colors: ["#cdbf9d", "#b09f7b", "#8f7f5e"], scale: 10, bump: 0.0005, detail: 0.3, roughness: [0.8, 0.95] },
  /** The red signs on playing cards, and the cards' plain backs. */
  cardRed: { colors: ["#8e2f26", "#7c2720", "#9c4035"], scale: 10, bump: 0, detail: 0.2, roughness: [0.8, 0.95] },
  cardBack: { colors: ["#6e4a41", "#613f38", "#7d5a4f"], scale: 12, bump: 0.0004, detail: 0.3, roughness: [0.8, 0.95] },
  /** Chalk rubbed on wood by a finger. */
  chalk: { colors: ["#cfccc2", "#b5b2a8", "#dedcd4"], scale: 30, bump: 0.001, detail: 0.8, roughness: [0.95, 1] },
  /** Signs painted broad on cloth, nearly black. */
  inkSign: { colors: ["#1d1a19", "#171413", "#242020"], scale: 40, bump: 0, detail: 0.3, roughness: [0.8, 0.95], bothSides: true },
  ink: { colors: ["#3a2f2a", "#241d1a", "#6b3a2f"], scale: 10, bump: 0, detail: 0.2, roughness: [0.8, 0.95] },
} satisfies Record<string, SurfaceRecipe>;

export type SurfaceId = keyof typeof recipes;
export const SURFACES: Readonly<Record<SurfaceId, SurfaceRecipe>> = recipes;
