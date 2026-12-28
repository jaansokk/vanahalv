// From the valley to the lake, and along its shore to the smithy. Nothing has to be done here. The
// road crosses a wet meadow, where something huge has gone through the alders, and comes down onto the
// sand. Prints follow the water, and there is a knocking in one of them. A book lies on a stone. Far off,
// where the shore bends, stands the smithy, with smoke over it and its door lit.
//
// The flats go on from the valley's at FLATS, down to the SAND, from x 171 to 181, and up to the yard's 0
// by x 187. The lake lies behind the lane, from z -2.6 on, and again before it, with reeds in both.

import { placeBook, placeMade, ramp, type ActorDef, type ShapeDef } from "@vanahalv/level";
import { FLATS, FOOTPRINTS, footprint, SHORE } from "./forest";
import type { Scene } from "./scene";
import { ROAD, SEAM } from "./way";

const PLACE = "shore";
const SAND = -1.1;
const LAKE = -1.24;
const WIDE = [-3, 3] as const;
const EARTH = "#5e5643";
const level = (id: string, x: readonly [number, number], top: number): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, top - 0.5, 0], size: [x[1] - x[0], 1, WIDE[1] - WIDE[0]], colour: EARTH });
const slope = (id: string, foot: { at: number; y: number }, top: { at: number; y: number }): ShapeDef => ({ id, ...ramp("x", WIDE, foot, top), colour: EARTH });

/** The prints, one foot and then the other, along the water. */
const TROD = [
  { x: 165.2, z: -0.45, y: FLATS, yaw: 82 },
  { x: 172.2, z: 0.4, y: SAND, yaw: 96 },
  { x: 175, z: -0.55, y: SAND, yaw: 84 },
  { x: 177.8, z: 0.4, y: SAND, yaw: 93 },
  { x: 180.4, z: -0.5, y: SAND, yaw: 88 },
] as const;
/** The one with the knocking in it. */
const KNOCKS = TROD[2];

const stone = placeMade("stone-seat", { id: "shore-stone", name: "shore-stone", location: PLACE, at: { x: 178.6, z: -0.74, y: SAND }, yaw: 8, state: "seat" });
const book = placeBook({ id: "shore-book", name: "book", location: PLACE, at: { x: 178.6, z: -0.66, y: SAND + 0.43 }, yaw: 174, passages: ["into-a-lake", "the-ruffe"] });
const spruce = placeMade("uprooted-spruce", { id: "shore-spruce", name: "shore-spruce", location: PLACE, at: { x: 167, z: -4.6, y: FLATS }, yaw: 14 });
const willow = placeMade("old-willow", { id: "shore-willow", name: "shore-willow", location: PLACE, at: { x: 174.6, z: -5.2, y: LAKE - 0.25 } });
const pebbles = placeMade("five-pebbles", { id: "shore-pebbles", name: "shore-pebbles", location: PLACE, at: { x: KNOCKS.x, z: KNOCKS.z, y: SAND + 0.02 }, solidIn: [] });
/** The smithy as it shows from here, small and far off. The next scene has the one she comes to. */
const FAR_OFF = { x: 186, z: -38, y: 0.95 };
const smithy = placeMade("far-smithy", { id: "shore-far-smithy", name: "shore-far-smithy", location: PLACE, at: FAR_OFF });
const ruffe: ActorDef = { id: "shore-ruffe", name: "shore-ruffe", asset: "library:animal_ruffe", location: PLACE, at: { x: 177.1, z: -4.7, y: LAKE - 0.05 }, height: 0.214, yaw: 12 };

export const shoreScene: Scene = {
  text: {
    shore: ["Lake shore", "Järve kallas"],
    "shore-stone": ["a stone", "kivi"],
    "shore-spruce": ["a fallen spruce", "maha murtud kuusk"],
    "shore-willow": ["an old willow", "vana paju"],
    "shore-pebbles": ["five pebbles", "viis kivikest"],
    "shore-far-smithy": ["a smithy far off", "sepikoda kaugel"],
    "shore-ruffe": ["a ruffe", "kiisk"],
    "shore-nobody": ["The lake is still. There is nobody here.", "Järv on vaikne. Siin ei ole kedagi."],
    "shore-knocking": ["There is a faint knocking in the footprint.", "Jalajälje seest kostab tasast koputamist."],
    "shore-knock": ["Knock back", "Koputa vastu"],
    "shore-five-knocks": ["Five knocks come back. The footprints go on along the shore.", "Vastu tuleb viis koputust. Jäljed lähevad mööda kallast edasi."],
  },
  locations: [{ id: PLACE, name: "shore", kind: "exterior", view: "side", lane: 0, area: { x: [SHORE, SEAM.yard], z: [-54, 3] } }],
  turns: [{ id: "shore-turn", from: PLACE, to: "smithy-yard", area: { x: [188, 196], z: [-3, 3] }, begins: { x: 188.5, z: 0 }, settles: { x: 195.5, z: 0 } }],
  shapes: [
    level("shore-flats", [SHORE, 167], FLATS),
    slope("shore-down", { at: 171, y: SAND }, { at: 167, y: FLATS }),
    level("shore-sand", [171, 181], SAND),
    slope("shore-up", { at: 181, y: SAND }, { at: 187, y: 0 }),
    level("shore-end", [187, SEAM.yard], 0),
  ],
  // The last of the evening on the pages: its stone is one of many here.
  sources: [{ id: "shore-book-glow", at: { x: 178.6, z: -0.3, y: SAND + 1.1 }, colour: "#d9c7ff", strength: 5, reach: 2.4 }],
  objects: [...FOOTPRINTS.filter((id) => id.startsWith("shore")).map((id, i) => footprint(id, PLACE, TROD[i]!.x, TROD[i]!.z, TROD[i]!.y, TROD[i]!.yaw)), stone.object, book.object, spruce.object, willow.object, pebbles.object, smithy.object],
  books: [book.book],
  actors: [ruffe],
  interactions: [
    {
      id: "shore-knock",
      target: { place: { location: PLACE, x: KNOCKS.x, z: KNOCKS.z, y: SAND } },
      prompt: "shore-knock",
      reach: 1.9,
      // For as long as they are in there.
      offered: (ctx) => ctx.solved("forest-crossed") && !ctx.solved("brothers-out"),
      act: () => ({ say: "shore-five-knocks" }),
    },
  ],
  arrivals: [
    { id: "at-the-shore", area: { x: [170.4, SEAM.yard], z: [-3, 3] }, act: () => ({ say: "shore-nobody", checkpoint: "shore-first" }) },
    { id: "shore-knocking", area: { x: [KNOCKS.x - 0.9, KNOCKS.x + 1.4], z: [-3, 3] }, active: (ctx) => ctx.solved("forest-crossed") && !ctx.solved("brothers-out"), act: () => ({ say: "shore-knocking" }) },
    // Once only: whoever comes back this way from the smithy is still put back in the smithy.
    { id: "leaves-the-shore", area: { x: [187, 188.4], z: [-3, 3] }, act: () => ({ checkpoint: "shore-last" }) },
  ],
  checkpoints: [
    { id: "shore-first", location: PLACE, at: { x: 171.6, z: 0, y: SAND } },
    { id: "shore-last", location: PLACE, at: { x: 187.4, z: 0 } },
  ],
  land: {
    ground: [
      { shapes: ["shore-flats"], of: "meadow" },
      { shapes: ["shore-down", "shore-sand", "shore-up"], of: "sand" },
      { shapes: ["shore-end"], of: "meadow" },
    ],
    roads: [
      { line: [{ x: SHORE, z: 0.1 }, { x: 167, z: -0.2 }, { x: 171, z: 0 }], width: ROAD },
      { line: [{ x: 184.5, z: 0 }, { x: SEAM.yard, z: 0 }], width: ROAD },
    ],
    water: [
      { in: { x: [169, 189], z: [-13, -2.4] }, y: LAKE, shore: "sand" },
      { in: { x: [160, 190], z: [-30, -16] }, y: LAKE, shore: "mud" },
      { in: { x: [173, 185], z: [4, 18] }, y: LAKE, shore: "sand" },
    ],
    rises: [
      { line: [{ x: 162, z: -14.5, y: LAKE - 0.1 }, { x: 190, z: -14.5, y: LAKE - 0.1 }], spread: 6 },
      { line: [{ x: 168, z: -33, y: LAKE - 0.3 }, { x: 178, z: -33, y: LAKE - 0.1 }], spread: 6 },
      { line: [{ x: 170, z: -40, y: -3 }, { x: 178, z: -40, y: -1.2 }, { x: 185, z: -40, y: 0.5 }, { x: 202, z: -40, y: 1.2 }], spread: 10 },
    ],
    planting: [
      { in: [{ x: [158, 170], z: [-12, -3.2] }, { x: [186, 191], z: [-13, -4.5] }], density: 9, mix: { alder: 4, bush: 3 } },
      { in: [{ x: [SHORE, 170], z: [-7, -1.4] }, { x: [SHORE, 171], z: [1.9, 8] }, { x: [185, 192], z: [-7, -1.4] }, { x: [184, 192], z: [1.9, 8] }], density: 45, mix: { "tall-grass": 1 } },
      { in: [{ x: [168, 190], z: [-6, -2] }, { x: [172, 187], z: [3, 8] }], density: 60, mix: { reeds: 1 }, size: [1, 1.7] },
      { in: { x: [160, 192], z: [-17, -12] }, density: 60, mix: { reeds: 1 }, size: [1.4, 2] },
      { in: { x: [171, 184], z: [-3.4, -1.9] }, density: 9, mix: { stone: 1 }, size: [0.4, 1] },
    ],
    places: { [PLACE]: { backdrop: "reed-shore", open: true, fog: 0.6, foreground: true, light: 1.5 } },
  },
};
