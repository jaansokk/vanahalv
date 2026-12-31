// The rich brother's yard, seen from above. He opens once, with bread in his hand, and shuts the door
// again. In the end he stands before it himself with his arms full, and only Elli can lift the latch.
// The light from the door comes just as far as the chopping block both times.

import { bound, flat, placeBuilding, placeMade, type ArrivalDef, type AwayDef, type MomentDef, type Scene, type ShapeDef } from "@vanahalv/level";
import { AWAY, BY_THE_FIRE, comesTo, FOLLOWS, waitsAt } from "./cast";
import { doorStands, richHousePlan, windowsAre } from "./houses";
import { LATCH_AT } from "../../../made/things/richHouse";
import { ASH, BLOCK, near, RICH, RICH_DOOR, SEAM } from "./way";

const PLACE = "rich-yard";
const EDGE = { west: -47, east: SEAM.richYard, north: -19, south: 8 } as const;
/** The hollow between the lane and the house's warm end: only looked at. */
const HOLLOW = "before-the-house";
const HALL = "rich-hall";
const D = RICH_DOOR;
/** Before the door: whoever asks, with room for Elli beside him, and the master of the house just inside, clear of the door as it swings in to his left. */
const ASKS = { x: D.x - 0.65, z: D.z + 0.8, y: D.floor } as const;
const INSIDE = { x: D.x - 0.3, z: D.z - 1.1, y: D.floor } as const;
/** Down the path a little way, where he stops and sees the fire. */
const TURNED_AWAY = { x: D.x - 1.6, z: D.z + 4.6 } as const;
/** Where the rich brother waits for her before his own door, clear of the latch, and where he tips out his shirt inside. */
export const BEFORE_HIS_DOOR = { x: D.x + 0.38, z: D.z + 0.8, y: D.floor } as const;
const TIPS_IT = { x: D.x - 0.42, z: D.z - 1.25, y: D.floor } as const;
const FALLS_AT = { x: D.x + 0.12, z: D.z - 1.25, y: D.floor } as const;
export const LATCH = { x: D.x + LATCH_AT[0], z: D.z + LATCH_AT[2], y: D.floor + LATCH_AT[1] } as const;

// Its rooms aren't entered. The west one with all that hangs in it stays dark and shut.
const SNOW = { snow: { lies: "thick" } } as const;
const house = richHousePlan({ id: "rich-house", at: RICH, outside: PLACE, hall: HALL, eastOf: { x: EDGE.east, location: HOLLOW }, names: { door: "rich-door", light: "windows", hall: "rich-hall" } });
const barn = placeBuilding("hay_barn", { id: "hay-barn", at: { x: -60, z: 1 }, yaw: 90, outside: PLACE, ...SNOW });
const smithy = placeBuilding("smithy_fieldstone", { id: "smithy", at: { x: -50.5, z: -10 }, yaw: 0, outside: PLACE, ...SNOW });

/** A wall that nobody sees, up against the house. */
const ofTheHouse = (shape: ShapeDef): ShapeDef => ({ ...shape, of: { building: "rich-house" } });

// ---- What happens.

const FROM_THE_LANE: AwayDef = { location: "lane", at: { x: ASH.x - 1.4, z: 0, y: 1.6 }, distance: 0.8, wide: 9 };
/** The whole front from before it, the door and both windows. From above, the porch hides whoever stands in the doorway. */
const HIS_FRONT: AwayDef = { location: HOLLOW, at: { x: EDGE.east + 0.4, z: -10, y: 1.7 }, distance: 0.8, wide: 7.6 };
const HIS_PORCH: AwayDef = { location: HOLLOW, at: { x: EDGE.east + 0.05, z: -10, y: 1.5 }, distance: 0.45, wide: 5.8 };
const AT_THE_DOOR = { x: D.x, z: D.z, y: 1.3 } as const;
const moments: MomentDef[] = [
  {
    // He opens, and the light falls out to the block. One holds out his hands, and the other puts his bread behind him.
    id: "refusal",
    beats: [
      { seconds: 0.6, waits: 4, walk: { poor: ASKS }, elli: { face: AT_THE_DOOR, leaves: { x: [ASKS.x - 0.5, D.x + 0.2], z: [D.z, D.z + 2.4] } } },
      { seconds: 0.6, objects: doorStands("latch-up"), face: { poor: AT_THE_DOOR }, away: HIS_FRONT },
      { seconds: 1, enter: { rich: INSIDE }, objects: doorStands("open"), does: { rich: "hide-bread" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 4.8, quote: "to-his-brother", does: { poor: "ask-fire" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 3.2, quote: "i-wont", does: { rich: "hide-bread", poor: "ask-fire" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 1.4, objects: doorStands("shut"), vanish: ["rich"], walk: { poor: TURNED_AWAY }, elli: { face: { ...TURNED_AWAY, y: 1 } } },
      // Far down the lane a second light has come up.
      { seconds: 2.6, away: FROM_THE_LANE, objects: { "ash-fire": { state: "burning" } } },
    ],
  },
  { id: "knock-again", beats: [{ seconds: 1.2, objects: doorStands("shaken"), elli: { face: AT_THE_DOOR } }] },
  {
    // The two of them wait before his own door, and he looks at her.
    id: "nobody-in",
    beats: [
      { seconds: 1, objects: doorStands("shaken"), elli: { face: AT_THE_DOOR } },
      { seconds: 1.8, elli: { face: { ...BEFORE_HIS_DOOR, y: D.floor + 1.5 } } },
    ],
  },
  { id: "elbow", beats: [{ seconds: 1, away: HIS_PORCH, elli: { face: LATCH } }, { seconds: 3.6, does: { rich: "elbow-latch" }, face: { rich: LATCH }, elli: { face: LATCH } }] },
  {
    // In he goes sideways, and tips it out in the cold hall. The windows light up as they were, and his palm stays empty.
    id: "his-own-fire",
    beats: [
      // She steps aside while it is still shut, to the left, where she hides nothing of him from the front.
      { seconds: 0.6, waits: 2, objects: doorStands("latch-up"), elli: { leaves: { x: [D.x - 0.5, D.x + 1.2], z: [D.z, D.z + 2.6] }, face: LATCH } },
      { seconds: 1, objects: doorStands("open"), elli: { face: AT_THE_DOOR }, away: HIS_FRONT },
      { seconds: 0.6, waits: 2, walk: { rich: { x: D.x - 0.1, z: D.z + 0.55, y: D.floor } } },
      { seconds: 1.4, waits: 2, walk: { rich: TIPS_IT } },
      { seconds: 0.9, does: { rich: "tip-out" }, face: { rich: FALLS_AT } },
      { seconds: 1.9, does: { rich: "tip-out" }, face: { rich: FALLS_AT }, objects: { "his-shirt": { state: "tipped", at: FALLS_AT }, "hall-coals": { state: "rolling" } } },
      { seconds: 2, objects: windowsAre("lit") },
      { seconds: 4, does: { rich: "empty-palm" }, face: { rich: { x: D.x, z: D.z + 3 } } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    // He stands out in the yard until she comes down to him from the porch.
    id: "back-to-the-lane",
    area: { x: [EDGE.west, EDGE.east], z: [D.z + 2.2, EDGE.south] },
    active: (ctx) => ctx.solved("refused") && !ctx.solved("asked") && near(ctx, "poor", TURNED_AWAY, 0.6),
    act: () => ({ companions: { poor: FOLLOWS } }),
  },
  {
    // As she comes up to the porch, and not from the end of the lane, where she couldn't see what he does.
    id: "he-tries-the-latch",
    area: { x: [D.x - 5, D.x + 1.8], z: [D.z, D.z + 6] },
    active: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 0.6),
    act: () => ({ stage: "elbow" }),
  },
];

export const richScene: Scene = {
  text: {
    "rich-yard": ["The rich brother’s yard", "Rikka venna õu"],
    "rich-door": ["the rich brother’s door", "rikka venna uks"],
    "rich-hall": ["The rich brother’s house", "Rikka venna maja"],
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
    // Seen straight from before it, and only looked at.
    { id: HOLLOW, name: "rich-yard", kind: "exterior", view: "side", lane: -10, area: { x: [EDGE.east, -22.6], z: [EDGE.north, -3] } },
    ...house.locations,
  ],
  turns: [{ id: "into-the-rich-yard", from: "lane", to: PLACE, area: { x: [-36, -31.2], z: [-4, 1.5] }, begins: { x: -31.3, z: 0 }, settles: { x: -34.8, z: -3.2 } }],
  sources: house.sources,
  buildings: [...house.buildings.map((b) => ({ ...b, ...SNOW })), ...barn.buildings, ...smithy.buildings],
  shapes: [
    flat("rich-yard-ground", [EDGE.west, EDGE.east], [EDGE.north, EDGE.south]),
    flat("hollow-ground", [EDGE.east, -22.6], [EDGE.north, -3]),
    ...house.shapes,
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
    placeMade("coal-runners", { id: "hall-coals", name: "hall-coals", location: HALL, at: FALLS_AT, state: "waiting", hiddenIn: ["waiting"], solidIn: [] }).object,
    placeMade("chopping-block", { id: "block", name: "block", location: PLACE, at: BLOCK, yaw: 25 }).object,
    placeMade("woodpile-snow", { id: "woodpile", name: "woodpile", location: PLACE, at: { x: BLOCK.x - 4.6, z: BLOCK.z - 1.4 }, yaw: 0 }).object,
  ],
  encounters: [
    { id: "refused", area: { x: [EDGE.west, EDGE.east], z: [-12, -4.2] } },
  ],
  interactions: [
    {
      id: "knock-at-the-rich-door",
      target: { place: { location: PLACE, x: D.x + 0.05, z: D.z + 0.15, y: D.floor + 0.8 } },
      prompt: "knock",
      reach: 1.6,
      // Not from the corner to the left of it: that is where whoever asks stands.
      from: { x: [D.x - 0.45, D.x + 1.3], z: [D.z, D.z + 3] },
      gesture: "knock",
      // With him beside her there is only the latch.
      offered: (ctx) => !(ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 0.8)),
      act: (ctx) =>
        !ctx.solved("refused") && near(ctx, "poor", D, 9)
          ? { stage: "refusal", objects: { "ash-fire": { state: "burning" } }, companions: { poor: waitsAt(TURNED_AWAY), rich: AWAY, tall: comesTo(BY_THE_FIRE.tall), bent: comesTo(BY_THE_FIRE.bent, { does: "warm-hands" }) }, solve: "refused", checkpoint: "in-the-rich-yard" }
          : ctx.solved("second-gift")
            ? { stage: "nobody-in" }
            : { stage: "knock-again" },
    },
    {
      id: "lift-the-latch",
      target: { place: { location: PLACE, x: LATCH.x, z: LATCH.z, y: LATCH.y } },
      prompt: "latch",
      // From anywhere on the porch before the door, past him where he stands.
      reach: 2.1,
      from: { x: [D.x - 1, D.x + 1.2], z: [D.z, D.z + 2] },
      consequential: true,
      offered: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 0.8),
      act: () => ({ stage: "his-own-fire", objects: { ...doorStands("open"), ...windowsAre("lit"), "his-shirt": { state: "spilt" } }, end: "own-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [{ id: "in-the-rich-yard", location: PLACE, at: { x: D.x + 1, z: D.z + 4 }, yaw: 60 }],
  endings: [{ id: "own-fire", text: "ending-own-fire" }],
};
