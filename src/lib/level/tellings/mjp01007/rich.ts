// The rich brother's yard, seen from above. He opens once, with bread in his hand, and shuts the door
// again. In the end he stands before it himself with his arms full, and only Elli can lift the latch.
// The light from the door comes just as far as the chopping block both times.

import { bound, flat, placeBuilding, placeMade, without, type ArrivalDef, type AwayDef, type MomentDef, type Scene, type ShapeDef } from "@vanahalv/level";
import { AWAY, BY_THE_FIRE, comesTo, FOLLOWS, his } from "./cast";
import { thing } from "./standin";
import { AIR, ASH, BLOCK, near, RICH, RICH_DOOR, SEAM, WINDOWS } from "./way";

const PLACE = "rich-yard";
const EDGE = { west: -47, east: SEAM.richYard, north: -19, south: 8 } as const;
/** The hollow between the lane and the house's warm end: only looked at. */
const HOLLOW = "before-the-house";
const D = RICH_DOOR;
/** Before the door: whoever asks, Elli beside him, and the master of the house just inside. */
const ASKS = { x: D.x - 0.65, z: D.z + 0.8, y: D.floor } as const;
const INSIDE = { x: D.x, z: D.z - 1.4, y: D.floor } as const;
const ON_THE_SILL = { x: D.x, z: D.z - 0.55, y: D.floor } as const;
/** Down the path a little way, where he stops and sees the fire. */
const TURNED_AWAY = { x: D.x - 1.6, z: D.z + 4.6 } as const;
/** Where the rich brother waits for her before his own door, clear of the latch. */
export const BEFORE_HIS_DOOR = { x: D.x - 0.65, z: D.z + 0.85, y: D.floor } as const;
const LATCH = { x: D.x + 0.34, z: D.z + 0.16, y: D.floor + 1.05 } as const;

// Its rooms aren't entered. The west one with all that hangs in it stays dark and shut.
const house = placeBuilding("house_two_rooms", { id: "rich-house", at: RICH, yaw: 0, outside: PLACE });
const barn = placeBuilding("hay_barn", { id: "hay-barn", at: { x: -60, z: 1 }, yaw: 90, outside: PLACE });
const smithy = placeBuilding("smithy_fieldstone", { id: "smithy", at: { x: -50.5, z: -10 }, yaw: 0, outside: PLACE });

const door = thing(
  "latch-door",
  { id: "rich-door", name: "rich-door", location: PLACE, at: { x: D.x, z: D.z, y: D.floor }, yaw: 0, state: "shut", solidIn: ["shut", "shaken", "latch-up"] },
  [
    { at: [0, 0.95, 0], size: [1, 1.9, 0.08], colour: "#5d5244", in: ["shut", "shaken", "latch-up"] },
    { at: [0.34, 1.05, 0.08], size: [0.16, 0.05, 0.05], colour: "#cbb98f", in: ["shut", "shaken"] },
    { at: [0.34, 1.16, 0.08], size: [0.16, 0.05, 0.05], colour: "#cbb98f", in: ["latch-up"] },
    { at: [-0.5, 0.95, -0.5], size: [0.08, 1.9, 1], colour: "#5d5244", in: ["open"] },
  ],
);
const windows = thing(
  "rich-windows",
  { id: "windows", name: "windows", location: HOLLOW, at: { x: (WINDOWS.x[0] + WINDOWS.x[1]) / 2, z: WINDOWS.z, y: 1.3 }, yaw: 0, state: "lit", solidIn: [] },
  WINDOWS.x.flatMap((x) => {
    const dx = x - (WINDOWS.x[0] + WINDOWS.x[1]) / 2;
    return [
      { at: [dx, 0.57, 0] as const, size: [0.76, 1.08, 0.03] as const, colour: "#ffb75a", glow: "#ffb75a", in: ["lit"] },
      { at: [dx, 0.57, 0] as const, size: [0.76, 1.08, 0.03] as const, colour: "#141a22", in: ["dark"] },
    ];
  }),
);

/** A wall that nobody sees, up against the house. */
const ofTheHouse = (shape: ShapeDef): ShapeDef => ({ ...shape, of: { building: "rich-house" } });

// ---- What happens.

const FROM_THE_LANE: AwayDef = { location: "lane", at: { x: ASH.x - 1.4, z: 0, y: 1.6 }, distance: 0.8 };
const AT_THE_DOOR = { x: D.x, z: D.z, y: 1.3 } as const;
const moments: MomentDef[] = [
  {
    // He opens, and the light falls out to the block. One holds out his hands, and the other puts his bread behind him.
    id: "refusal",
    beats: [
      { seconds: 0.8, waits: 5, walk: { poor: ASKS }, elli: { face: AT_THE_DOOR, leaves: { x: [ASKS.x - 0.5, ASKS.x + 0.6], z: [D.z, D.z + 2.2] } } },
      { seconds: 1.2, enter: { rich: INSIDE }, walk: { rich: ON_THE_SILL }, objects: { "rich-door": { state: "latch-up" } }, face: { poor: AT_THE_DOOR } },
      { seconds: 4.8, objects: { "rich-door": { state: "open" } }, quote: "to-his-brother", does: { poor: his("poor", "ask-fire") }, face: { poor: ON_THE_SILL, rich: ASKS } },
      { seconds: 3.4, quote: "i-wont", does: { rich: his("rich", "hide-bread"), poor: his("poor", "ask-fire") }, face: { poor: ON_THE_SILL, rich: ASKS } },
      { seconds: 1.6, objects: { "rich-door": { state: "shut" } }, vanish: ["rich"], walk: { poor: TURNED_AWAY }, elli: { face: { ...TURNED_AWAY, y: 1 } } },
      // Far down the lane a second light has come up.
      { seconds: 2.6, away: FROM_THE_LANE, objects: { "ash-fire": { state: "burning" } } },
    ],
  },
  { id: "knock-again", beats: [{ seconds: 1.2, objects: { "rich-door": { state: "shaken" } }, elli: { face: AT_THE_DOOR } }] },
  {
    // The two of them wait before his own door, and he looks at her.
    id: "nobody-in",
    beats: [
      { seconds: 1, objects: { "rich-door": { state: "shaken" } }, elli: { face: AT_THE_DOOR } },
      { seconds: 1.8, elli: { face: { ...BEFORE_HIS_DOOR, y: D.floor + 1.5 } } },
    ],
  },
  { id: "elbow", beats: [{ seconds: 3, does: { rich: his("rich", "elbow-latch") }, face: { rich: LATCH }, elli: { face: LATCH } }] },
  {
    // In he goes sideways, and tips it out in the cold hall. The windows light up as they were, and his palm stays empty.
    id: "his-own-fire",
    beats: [
      // She steps aside while it is still shut, or she would back into his hall.
      { seconds: 0.9, waits: 2, objects: { "rich-door": { state: "latch-up" } }, elli: { leaves: { x: [D.x - 0.9, D.x + 0.4], z: [D.z, D.z + 2.6] }, face: LATCH } },
      { seconds: 1, objects: { "rich-door": { state: "open" } }, elli: { face: AT_THE_DOOR }, away: { location: HOLLOW, at: { x: -30.4, z: -10.2, y: 0.9 }, distance: 1 } },
      { seconds: 0.8, waits: 2, walk: { rich: { x: D.x, z: D.z + 0.55, y: D.floor } } },
      { seconds: 1.6, waits: 2, walk: { rich: INSIDE } },
      { seconds: 2.4, does: { rich: his("rich", "tip-out") }, face: { rich: { x: D.x, z: D.z + 3 } }, objects: { shirt: { state: "spilt" }, "hall-coals": { state: "rolling" } } },
      { seconds: 2.2, objects: { windows: { state: "lit" }, "hall-coals": { state: "gone" } } },
      { seconds: 4.5, does: { rich: his("rich", "empty-palm") }, face: { rich: { x: D.x, z: D.z + 3 } } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    id: "he-tries-the-latch",
    area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] },
    active: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 0.6),
    act: () => ({ stage: "elbow" }),
  },
];

export const richScene: Scene = {
  text: {
    "rich-yard": ["The rich brother’s yard", "Rikka venna õu"],
    "rich-door": ["the rich brother’s door", "rikka venna uks"],
    windows: ["the lit windows", "valged aknad"],
    "hall-coals": ["the coals", "söed"],
    block: ["the chopping block", "raiepakk"],
    woodpile: ["the woodpile", "puuriit"],
    knock: ["Knock", "Koputa"],
    latch: ["Lift the latch", "Tõsta riiv üles"],
    "ending-own-fire": ["The end", "Lõpp"],
  },
  locations: [
    { id: PLACE, name: "rich-yard", kind: "exterior", view: "iso", area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] } },
    { id: HOLLOW, name: "rich-yard", kind: "exterior", view: "iso", area: { x: [EDGE.east, -22.6], z: [EDGE.north, -3] } },
  ],
  turns: [{ id: "into-the-rich-yard", from: "lane", to: PLACE, area: { x: [-36, -31.2], z: [-4, 1.5] }, begins: { x: -31.3, z: 0 }, settles: { x: -34.8, z: -3.2 } }],
  sources: [
    { id: "windows-light", object: "windows", at: { x: (WINDOWS.x[0] + WINDOWS.x[1]) / 2, z: WINDOWS.z + 1, y: 1.6 }, colour: "#ffb75a", strength: 4, reach: 6, states: { dark: 0 } },
    { id: "door-light", object: "rich-door", at: { x: D.x, z: D.z + 0.7, y: 1.3 }, colour: "#ffb75a", strength: 5, reach: 5, states: { shut: 0, shaken: 0, "latch-up": 0.1 }, active: (ctx) => ctx.world.objects.windows!.state === "lit" },
  ],
  buildings: [...house.buildings, ...barn.buildings, ...smithy.buildings],
  shapes: [
    flat("rich-yard-ground", [EDGE.west, EDGE.east], [EDGE.north, EDGE.south]),
    flat("hollow-ground", [EDGE.east, -22.6], [EDGE.north, -3]),
    ...without(house.shapes, "loom"),
    ...barn.shapes,
    ...smithy.shapes,
    bound("rich-yard-west", [EDGE.west - 0.2, EDGE.west], [EDGE.north, EDGE.south]),
    ofTheHouse(bound("rich-yard-north", [EDGE.west, -41.9], [-12.2, -12])),
    // The porch's rails and its roof are no way up onto the house.
    ofTheHouse(bound("porch-rail-west", [D.x - 1.35, D.x - 1.2], [D.z, D.z + 1.55], [1.2, 5])),
    ofTheHouse(bound("porch-rail-east", [D.x + 1.2, D.x + 1.35], [D.z, D.z + 1.55], [1.2, 5])),
    bound("over-the-porch", [-43.3, -23.1], [D.z + 0.38, D.z + 0.5], [2.7, 8]),
    bound("behind-the-house", [EDGE.west, -22.6], [EDGE.north, EDGE.north + 0.2], [0, 8]),
    bound("rich-yard-south", [EDGE.west, EDGE.east], [EDGE.south, EDGE.south + 0.2]),
    ofTheHouse(bound("rich-yard-east-north", [EDGE.east - 0.2, EDGE.east], [-12, -3])),
    bound("beyond-the-hollow", [-22.8, -22.6], [EDGE.north, -3], [0, 8]),
    bound("rich-yard-east-south", [EDGE.east - 0.2, EDGE.east], [3, EDGE.south]),
  ],
  objects: [
    ...house.objects,
    door,
    windows,
    placeMade("coal-runners", { id: "hall-coals", name: "hall-coals", location: PLACE, at: { x: D.x, z: D.z - 1, y: D.floor }, yaw: 0, state: "waiting", hiddenIn: ["waiting", "gone"], solidIn: [] }).object,
    placeMade("chopping-block", { id: "block", name: "block", location: PLACE, at: BLOCK, yaw: 25 }).object,
    placeMade("woodpile-snow", { id: "woodpile", name: "woodpile", location: PLACE, at: { x: BLOCK.x - 4.6, z: BLOCK.z - 1.4 }, yaw: 0 }).object,
  ],
  encounters: [
    { id: "refused", area: { x: [EDGE.west, EDGE.east], z: [-12, -4.2] } },
  ],
  interactions: [
    {
      id: "knock-at-the-rich-door",
      target: { place: { location: PLACE, x: D.x - 0.1, z: D.z + 0.15, y: D.floor + 0.8 } },
      prompt: "knock",
      reach: 1.6,
      act: (ctx) =>
        !ctx.solved("refused") && near(ctx, "poor", D, 9)
          ? { stage: "refusal", objects: { "ash-fire": { state: "burning" } }, companions: { poor: FOLLOWS, rich: AWAY, tall: comesTo(BY_THE_FIRE.tall), bent: comesTo(BY_THE_FIRE.bent, { does: his("bent", "warm-hands") }) }, solve: "refused", checkpoint: "in-the-rich-yard" }
          : ctx.solved("second-gift")
            ? { stage: "nobody-in" }
            : { stage: "knock-again" },
    },
    {
      id: "lift-the-latch",
      target: { place: { location: PLACE, x: LATCH.x, z: LATCH.z, y: LATCH.y } },
      prompt: "latch",
      reach: 1.3,
      consequential: true,
      offered: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 0.8),
      act: () => ({ stage: "his-own-fire", objects: { "rich-door": { state: "open" }, windows: { state: "lit" }, shirt: { state: "spilt" } }, end: "own-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [{ id: "in-the-rich-yard", location: PLACE, at: { x: D.x + 1, z: D.z + 4 }, yaw: 60 }],
  endings: [{ id: "own-fire", text: "ending-own-fire" }],
  land: {
    ground: [{ shapes: ["rich-yard-ground", "hollow-ground"], of: "meadow" }],
    bounds: ["beyond-the-hollow", "behind-the-house", "porch-rail-west", "porch-rail-east", "over-the-porch", "rich-yard-west", "rich-yard-north", "rich-yard-south", "rich-yard-east-north", "rich-yard-east-south"],
    places: { [PLACE]: { ...AIR, light: 3 }, [HOLLOW]: { ...AIR, light: 3 } },
  },
};
