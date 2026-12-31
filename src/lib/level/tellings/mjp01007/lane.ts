// The lane between the two houses, seen from the side, with the long ice across it and the ash behind it.
// Two travellers have a fire between its roots. They fill the poor brother's shirt, and later the rich
// one's in just the same way. That time the two windows behind him go dark as his shirt lights up, and
// both are in one steady picture from before he asks until he turns for home.

import { bound, flat, placeMade, type ArrivalDef, type AwayDef, type MomentDef, type ObjectDef, type Scene } from "@vanahalv/level";
import { BY_THE_FIRE, his, ROLLED, TIPPING, waitsAt } from "./cast";
import { thing } from "./standin";
import { AIR, ASH, BEFORE_THEM, FIRE, LONG_ICE, near, SEAM } from "./way";
import { BEFORE_THE_RAIL } from "./yard";
import { BEFORE_HIS_DOOR } from "./rich";

const PLACE = "lane";
const { tall: TALL, bent: BENT, asks: ASKS } = BY_THE_FIRE;
/** The fire as somebody looks at it. */
const THE_FIRE = { x: FIRE.x, z: FIRE.z, y: 0.3 } as const;
/** On the lane, level with the fire: from here on either side she is with them. */
const BY_THEM = { x: [FIRE.x - 3.4, FIRE.x + 3.6], z: [-1.4, 1.4] } as const;
/** The shirt and both windows, at once: also on a phone held upright, where 4.6 m of the lane show, and 8.5 m of the house behind it. */
const SHIRT_AND_WINDOWS: AwayDef = { location: PLACE, at: { x: -25.7, z: 0, y: 1.35 }, distance: 1.25 };
const NEARER: AwayDef = { location: PLACE, at: { x: FIRE.x - 0.1, z: 0, y: 0.95 }, distance: 0.45 };

/** A thing that somebody else has in his hands, and Elli never. */
const borne = ({ carry: _, hands: __, ...rest }: ObjectDef): ObjectDef => rest;

const moments: MomentDef[] = [
  {
    // He comes up to them and asks for one ember. The tall one lifts a whole shovelful, and he snatches his shirt away.
    id: "asks",
    beats: [
      { seconds: 1, waits: 3, walk: { poor: ASKS }, does: { tall: his("tall", "shovel-rest") }, elli: { face: THE_FIRE }, away: NEARER },
      { seconds: 5.8, quote: "angels", face: { poor: TALL, tall: ASKS, bent: ASKS } },
      { seconds: 4, quote: "one-ember", does: { poor: his("poor", "one-finger") }, face: { poor: TALL, tall: ASKS, bent: ASKS } },
      { seconds: 2.4, does: { tall: his("tall", "scoop"), poor: his("poor", "one-finger") }, objects: { shovel: { state: "coals" } }, face: { tall: THE_FIRE, poor: TALL } },
      { seconds: 2.6, does: { poor: his("poor", "spare-shirt"), tall: his("tall", "shovel-rest") }, face: { poor: TALL, tall: ASKS } },
    ],
  },
  {
    // Elli holds hers out. He looks from her to the shovel, and gathers up his own.
    id: "the-gift",
    beats: [
      { seconds: 1.4, face: { poor: { x: FIRE.x, z: 0.4 }, tall: ASKS }, away: NEARER },
      { seconds: 1.8, does: { poor: his("poor", "gather-shirt") }, face: { poor: TALL, tall: ASKS } },
      { seconds: 1.6, does: { tall: his("tall", "tip-shovel") }, objects: { shovel: { state: TIPPING }, shirt: { state: "full" } }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.6, does: { poor: his("poor", "arms-length"), tall: his("tall", "shovel-rest") }, objects: { shovel: { state: "empty" } }, face: { poor: TALL, tall: ASKS } },
      { seconds: 1.6, away: null, does: { bent: his("bent", "sit-down"), tall: his("tall", "sit-down") }, face: { poor: { x: 0, z: 0 } } },
    ],
  },
  {
    // The same once more. The camera is there before he steps up, and doesn't move again.
    id: "his-turn",
    beats: [
      { seconds: 1.6, waits: 5.5, walk: { rich: ASKS }, away: SHIRT_AND_WINDOWS, does: { tall: his("tall", "shovel-rest") } },
      { seconds: 4, quote: "me-too", does: { rich: his("rich", "gather-shirt") }, face: { rich: TALL, tall: ASKS }, objects: { shirt: { state: "empty" } } },
      { seconds: 2, does: { tall: his("tall", "scoop") }, objects: { shovel: { state: "coals" } }, face: { tall: THE_FIRE, rich: TALL } },
      // As they fall into his shirt the windows go out.
      { seconds: 2, does: { tall: his("tall", "tip-shovel") }, objects: { shovel: { state: TIPPING }, shirt: { state: "full" }, windows: { state: "dark" } }, face: { rich: TALL, tall: ASKS } },
      { seconds: 2.4, does: { rich: his("rich", "arms-length"), tall: his("tall", "bank-fire") }, objects: { shovel: { state: "empty" }, "ash-fire": { state: "banked" } }, face: { rich: TALL, tall: THE_FIRE } },
      { seconds: 2, face: { rich: { x: BEFORE_HIS_DOOR.x, z: 0 } } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    id: "by-the-ash",
    area: BY_THEM,
    active: (ctx) => ctx.solved("refused") && !ctx.solved("asked") && near(ctx, "poor", { x: ctx.at!.x, z: 0 }, 3),
    act: () => ({ stage: "asks", companions: { poor: waitsAt(ASKS, { does: his("poor", "spare-shirt") }), bent: waitsAt(BENT, { does: his("bent", "hold-corners") }), tall: waitsAt(TALL, { does: his("tall", "shovel-rest") }) }, objects: { shovel: { state: "coals" } }, solve: "asked", checkpoint: "by-the-fire" }),
  },
  {
    id: "he-steps-up",
    area: BY_THEM,
    active: (ctx) => ctx.solved("rail-for-him") && !ctx.solved("second-gift") && near(ctx, "rich", BEFORE_THEM, 0.7),
    act: () => ({
      stage: "his-turn",
      companions: { rich: waitsAt(BEFORE_HIS_DOOR), tall: waitsAt(TALL), bent: waitsAt(BENT) },
      objects: { shirt: { state: "full" }, windows: { state: "dark" }, "ash-fire": { state: "banked" }, shovel: { state: "empty" } },
      solve: "second-gift",
      checkpoint: "by-the-fire-again",
    }),
  },
];

export const laneScene: Scene = {
  text: {
    lane: ["The lane", "Tee"],
    ash: ["the old ash", "vana saar"],
    "ash-fire": ["the fire", "lõke"],
    shovel: ["the shovel", "kühvel"],
    shirt: ["the shirt", "särk"],
    "hold-out-hem": ["Hold out your hem", "Hoia särgisaba välja"],
  },
  locations: [{ id: PLACE, name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.richYard, SEAM.poorYard], z: [-3, 3] } }],
  sources: [
    { id: "fire-light", object: "ash-fire", at: { x: FIRE.x, z: FIRE.z + 0.2, y: 0.5 }, colour: "#ff8a3c", strength: 6, reach: 5.5, states: { out: 0, banked: 0.08, scooped: 0.85 } },
    { id: "shirt-light", object: "shirt", colour: "#ff7a30", strength: 6, reach: 4.5, states: { empty: 0, spilt: 0, worn: 0, [ROLLED]: 1 } },
  ],
  shapes: [
    flat("lane-ground", [SEAM.richYard, SEAM.poorYard], [-3, 3]),
    { ...flat("long-ice", LONG_ICE.x, LONG_ICE.z, 0.015, 0.03), ice: { mirrors: ["windows-light", "shirt-light", "fire-light"] } },
    bound("lane-north", [SEAM.richYard, SEAM.poorYard], [-3.2, -3]),
    bound("lane-south", [SEAM.richYard, SEAM.poorYard], [3, 3.2]),
  ],
  objects: [
    thing("ash-by-the-lane-snow", { id: "ash", name: "ash", location: PLACE, at: ASH, yaw: 0, state: "rest", solidIn: ["rest"] }, [
      { at: [0, 1.4, -1.7], size: [1, 2.8, 1], colour: "#6d6a66" },
      { at: [0.4, 3.6, -1.5], size: [4.5, 1.2, 1.6], colour: "#87878a" },
    ]),
    thing("traveller-fire", { id: "ash-fire", name: "ash-fire", location: PLACE, at: FIRE, yaw: 0, state: "out", solidIn: ["out", "burning", "scooped", "banked"] }, [
      { at: [0, 0.06, 0], size: [0.6, 0.12, 0.6], colour: "#2c2a28" },
      { at: [0, 0.22, 0], size: [0.42, 0.3, 0.42], colour: "#ff8a3c", glow: "#ff8a3c", in: ["burning", "scooped"] },
      { at: [0, 0.13, 0], size: [0.3, 0.04, 0.3], colour: "#a33a1a", glow: "#7a2410", in: ["banked"] },
    ]),
    // The tall one has it in his hands. Until he can, it lies by him.
    borne(placeMade("fire-shovel", { id: "shovel", name: "shovel", location: PLACE, at: { x: TALL.x - 0.4, z: TALL.z + 0.15, y: 0.8 }, yaw: 0, state: "empty", solidIn: [] }).object),
    borne(placeMade("shirt-of-coals", { id: "shirt", name: "shirt", location: PLACE, at: { ...ASKS, y: 0.8 }, yaw: 90, state: "worn", hiddenIn: ["worn", "spilt"], solidIn: [] }).object),
  ],
  encounters: [
    { id: "asked", area: BY_THEM },
    { id: "gift", area: BY_THEM },
    { id: "second-gift", area: BY_THEM },
  ],
  interactions: [
    {
      id: "hold-out-the-hem",
      target: { place: { location: PLACE, x: FIRE.x - 0.2, z: -0.45, y: 0.6 } },
      prompt: "hold-out-hem",
      reach: 2.4,
      offered: (ctx) => ctx.solved("asked") && !ctx.solved("gift"),
      act: () => ({ stage: "the-gift", companions: { poor: waitsAt(BEFORE_THE_RAIL), bent: waitsAt(BENT), tall: waitsAt(TALL) }, objects: { shirt: { state: "full" }, shovel: { state: "empty" } }, solve: "gift", checkpoint: "by-the-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "by-the-fire", location: PLACE, at: { x: FIRE.x + 0.4, z: 0 }, yaw: 270 },
    { id: "by-the-fire-again", location: PLACE, at: { x: FIRE.x + 1.9, z: 0 }, yaw: 270 },
  ],
  land: {
    ground: [{ shapes: ["lane-ground"], of: "snow" }],
    roads: [{ line: [{ x: -9, z: 0 }, { x: SEAM.richYard, z: 0 }, { x: -38, z: -1.6 }, { x: -60, z: -1 }], width: 2.2 }],
    bounds: ["lane-north", "lane-south"],
    keepClear: [{ line: [{ x: -26, z: -3 }, { x: -27.5, z: -12 }], width: 9 }],
    places: { [PLACE]: { ...AIR, backdrop: "village-edge", light: 3 } },
  },
};
