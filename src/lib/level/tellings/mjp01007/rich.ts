// The rich brother's yard, seen from above. He opens once, with bread in his hand, and shuts the door
// again. In the end he stands before it himself with his arms full, and only Elli can lift the latch.
// The light from the door comes just as far as the chopping block both times.

import { bound, flat, placeBuilding, placeMade, type ArrivalDef, type AwayDef, type MomentDef, type Outcome, type Scene, type ShapeDef } from "@vanahalv/level";
import { AWAY, BY_THE_FIRE, KEEPING, KEEPS_THE_FIRE, comesTo, FOLLOWS, waitsAt } from "./cast";
import { doorIs, doorLightIs, doorStands, RICH_IDS, richHousePlan, windowsAre } from "./houses";
import { AT_HIS_DOOR } from "../../../figures/houseMoves";
import { LATCH_AT } from "../../../made/things/richHouse";
import { ASH, BLOCK, near, RICH, RICH_DOOR, SEAM } from "./way";
import { BY_THE_RAIL } from "./yard";

const PLACE = "rich-yard";
const EDGE = { west: -47, east: SEAM.richYard, north: -19, south: 8 } as const;
/** The hollow between the lane and the house's warm end: only looked at, and so is the porch from there. */
const HOLLOW = "before-the-house";
/** The dark rooms behind his door, looked at through it from before the porch: a place only for the camera, which stands as far off as their depth. */
const BEHIND = "behind-his-door";
const HALL = "rich-hall";
const D = RICH_DOOR;
/** Before the door: whoever asks, with room for Elli beside him, and the master of the house just inside, clear of the door as it swings in to his left. */
const ASKS = { x: D.x - 0.65, z: D.z + 0.8, y: D.floor } as const;
const INSIDE = { x: D.x + AT_HIS_DOOR.x, z: D.z + AT_HIS_DOOR.z, y: D.floor } as const;
/** Down the path a little way, where he stops and sees the fire. */
const TURNED_AWAY = { x: D.x - 1.6, z: D.z + 4.6 } as const;
/** Where the rich brother waits for her before his own door, clear of the latch, and where he tips out his shirt inside. */
export const BEFORE_HIS_DOOR = { x: D.x + 0.38, z: D.z + 0.8, y: D.floor } as const;
const TIPS_IT = { x: D.x - 0.62, z: D.z - 1.25, y: D.floor } as const;
const FALLS_AT = { x: D.x - 0.1, z: D.z - 1.25, y: D.floor } as const;
export const LATCH = { x: D.x + LATCH_AT[0], z: D.z + LATCH_AT[2], y: D.floor + LATCH_AT[1] } as const;
/** Where he tries it with his elbow, square to the door, and where she stands to lift it, to the left of it, so that her hand is seen past her. */
const HIS_ELBOW = { x: D.x - 0.02, z: D.z + 0.5, y: D.floor } as const;
/** Where she stands to knock: to the right of the middle, with room beside her for whoever asks. */
const KNOCKS_AT = { x: D.x + 0.45, z: D.z + 0.5, y: D.floor } as const;
export const HER_HAND = { x: D.x - 0.68, z: D.z + 0.42, y: D.floor } as const;

// Its rooms aren't entered. The west one with all that hangs in it stays dark and shut.
const SNOW = { snow: { lies: "thick" } } as const;
const house = richHousePlan({ id: "rich-house", at: RICH, outside: PLACE, hall: HALL, eastOf: { x: EDGE.east, location: HOLLOW }, names: { door: "rich-door", light: "windows", hall: "rich-hall" } });
const barn = placeBuilding("hay_barn", { id: "hay-barn", at: { x: -60, z: 1 }, yaw: 90, outside: PLACE, doors: { gate: { id: "barn-gate", name: "barn-gate" } }, ...SNOW });
const smithy = placeBuilding("smithy_fieldstone", { id: "smithy", at: { x: -50.5, z: -10 }, yaw: 0, outside: PLACE, doors: { entrance: { id: "smithy-door", name: "smithy-door" } }, ...SNOW });

/** The low fence that shuts the yard in: along the lane from behind the ash, up to the porch, where the woodpile fills the last of it, and on the far side from the house's corner. */
const GARDEN = { front: -3.35, east: EDGE.east - 0.1, west: -42.75 } as const;
/** How long each of its pieces is. */
const PIECE = 5;
const fence = [
  ...[0, 1].map((i) => ({ x: GARDEN.east + PIECE * (i + 0.5), z: GARDEN.front, yaw: 0, location: HOLLOW })),
  { x: GARDEN.east, z: GARDEN.front - PIECE / 2, yaw: 90, location: PLACE },
  ...[0, 1, 2, 3].map((i) => ({ x: GARDEN.west, z: D.z + PIECE * (i + 0.5), yaw: 90, location: PLACE })),
].map(({ x, z, yaw, location }, i) => placeMade("garden-fence-snow", { id: `garden-fence-${i}`, name: "garden-fence", location, at: { x, z }, yaw }).object);

/** Snow banked up beside the porch's steps and as steep, so that whoever comes at them from the side walks up it and isn't held there. */
const banked = (id: string, x: readonly [number, number]): ShapeDef => {
  const run = 0.89;
  const long = Math.hypot(run, D.floor);
  // Its top goes from the foot of the steps to the edge of the porch's floor, and it is 0.3 m thick under that.
  const at = [(x[0] + x[1]) / 2, D.floor / 2 - (0.15 * run) / long, D.z + 1.47 + run / 2 - (0.15 * D.floor) / long] as const;
  return { id, at, size: [x[1] - x[0], 0.3, long], colour: "#dfe6ee", slope: { down: "+z", degrees: (Math.atan2(D.floor, run) * 180) / Math.PI } };
};

/** A wall that nobody sees, up against the house. */
const ofTheHouse = (shape: ShapeDef): ShapeDef => ({ ...shape, of: { building: "rich-house" } });

// ---- What happens.

const FROM_THE_LANE: AwayDef = { location: "lane", at: { x: ASH.x - 1.4, z: 0, y: 1.6 }, distance: 0.8 };
/** The whole front from before it, the door and both windows. From above, the porch hides whoever stands in the doorway. */
const HIS_FRONT: AwayDef = { location: HOLLOW, at: { x: EDGE.east + 0.4, z: -10, y: 1.7 }, distance: 0.8 };
const HIS_PORCH: AwayDef = { location: BEHIND, at: { x: D.x + 0.08, z: -16.5, y: 1.5 }, distance: 0.98 };
const AT_THE_DOOR = { x: D.x, z: D.z, y: 1.3 } as const;
/** Straight at whoever looks on from there. */
const OUT_TO_US = { x: D.x + 1.2, z: D.z + 5 } as const;
/** He stands at the rail, with it down before him. */
const AT_THE_RAIL: AwayDef = { location: "poor-yard", at: { ...BY_THE_RAIL, y: 1 }, distance: 0.6 };
/** The whole porch is his as he comes and goes. */
const THE_PORCH = { x: [D.x - 1.2, D.x + 1.2], z: [D.z, D.z + 1.7] } as const;
/** A knock that nobody answers: snow comes off the lintel, seen from before the house, since the porch hides it from above. */
const KNOCKS = { shaken: "nobody-opens", "shaken-again": "nobody-opens-again" } as const;
const HE_IS_THERE = { shaken: "he-stands-at-the-rail", "shaken-again": "he-stands-there-still" } as const;
const moments: MomentDef[] = [
  {
    // He opens, and the light falls out to the block. One holds out his hands, and the other puts his bread behind him.
    id: "refusal",
    beats: [
      // She makes room first, or the two would stand in each other's way on the steps.
      { seconds: 0.3, waits: 1.3, objects: doorIs("shaken"), elli: { face: AT_THE_DOOR, leaves: { x: [ASKS.x - 0.5, D.x + 0.2], z: [D.z, D.z + 2.4] } } },
      { seconds: 0.3, waits: 2.7, walk: { poor: ASKS }, elli: { face: AT_THE_DOOR } },
      // He is behind it before it moves, and has it in his hand until it is shut again.
      { seconds: 0.4, objects: doorStands("latch-up"), enter: { rich: INSIDE }, face: { poor: AT_THE_DOOR, rich: ASKS }, away: HIS_PORCH },
      { seconds: 0.8, objects: doorIs("held"), does: { rich: "open-latch" }, face: { poor: AT_THE_DOOR, rich: ASKS } },
      { seconds: 1.5, objects: doorLightIs("open"), does: { rich: "open-latch" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 4.8, quote: "to-his-brother", does: { poor: "ask-fire", rich: "hide-bread" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 2.4, quote: "i-wont", does: { rich: "hide-bread", poor: "ask-fire" }, face: { poor: INSIDE, rich: ASKS } },
      { seconds: 1.1, objects: doorIs("slammed"), does: { rich: "pull-shut" }, face: { poor: INSIDE, rich: ASKS }, elli: { leaves: { x: [D.x - 0.9, D.x + 0.9], z: [D.z + 0.8, D.z + 2.4] } } },
      // As it comes to, he turns and goes.
      { seconds: 1.1, objects: doorLightIs("shut"), does: { rich: "pull-shut" }, face: { rich: ASKS }, walk: { poor: TURNED_AWAY } },
      { seconds: 0.8, vanish: ["rich"], walk: { poor: TURNED_AWAY }, elli: { face: { ...TURNED_AWAY, y: 1 } } },
      // Far down the lane a second light has come up.
      { seconds: 2.4, away: FROM_THE_LANE, objects: { "ash-fire": { state: "burning" } }, enter: { tall: BY_THE_FIRE.tall, bent: BY_THE_FIRE.bent }, ...KEEPING },
    ],
  },
  ...(["shaken", "shaken-again"] as const).flatMap((state): MomentDef[] => [
    { id: KNOCKS[state], beats: [{ seconds: 2.4, objects: doorIs(state), elli: { face: AT_THE_DOOR }, away: HIS_PORCH }] },
    { id: HE_IS_THERE[state], beats: [{ seconds: 1.6, objects: doorIs(state), elli: { face: AT_THE_DOOR }, away: HIS_PORCH }, { seconds: 2.6, elli: { face: AT_THE_DOOR }, away: AT_THE_RAIL }] },
  ]),
  {
    id: "elbow",
    beats: [
      { seconds: 0.6, waits: 2, walk: { rich: HIS_ELBOW }, elli: { face: LATCH, leaves: THE_PORCH }, away: HIS_PORCH },
      { seconds: 3.6, does: { rich: "elbow-latch" }, face: { rich: { x: HIS_ELBOW.x, z: D.z - 1 } }, elli: { face: LATCH } },
      { seconds: 0.6, waits: 1.5, walk: { rich: BEFORE_HIS_DOOR }, elli: { face: LATCH } },
    ],
  },
  {
    // In he goes, and tips it out in the cold hall. The windows light up as they were, and his palm stays empty.
    id: "his-own-fire",
    beats: [
      // Her hand is under the latch already. She lifts it, and pushes the door from her.
      { seconds: 0.8, elli: { face: LATCH }, away: HIS_PORCH },
      { seconds: 0.25, objects: doorStands("latch-up"), elli: { face: LATCH } },
      { seconds: 0.9, objects: doorStands("open"), elli: { face: AT_THE_DOOR } },
      { seconds: 0.6, waits: 2, walk: { rich: { x: D.x - 0.1, z: D.z + 0.55, y: D.floor } }, elli: { face: AT_THE_DOOR, leaves: { x: [D.x - 0.4, D.x + 1.2], z: [D.z, D.z + 2.6] } } },
      { seconds: 1.4, waits: 2, walk: { rich: TIPS_IT } },
      // To his right, between him and the open door: they fall where they are seen, and roll away past it.
      { seconds: 0.9, does: { rich: "tip-out" }, face: { rich: FALLS_AT } },
      { seconds: 0.35, does: { rich: "tip-out" }, face: { rich: FALLS_AT }, objects: { "his-shirt": { state: "tipped", at: FALLS_AT } } },
      { seconds: 1.6, does: { rich: "tip-out" }, face: { rich: FALLS_AT }, objects: { "hall-coals": { state: "rolling" } } },
      { seconds: 1.6, waits: 1, walk: { rich: { x: D.x, z: D.z - 0.95, y: D.floor } }, objects: { ...windowsAre("lit"), "his-shirt": { state: "spilt" } }, away: HIS_FRONT },
      { seconds: 6.4, does: { rich: "empty-palm" }, face: { rich: OUT_TO_US }, away: HIS_PORCH },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    // He stands out in the yard until she comes down from the porch, and then he is with her, also where she has run on.
    id: "back-to-the-lane",
    area: { x: [EDGE.west, 8], z: [D.z + 2.2, EDGE.south] },
    active: (ctx) => ctx.solved("refused") && !ctx.solved("asked") && near(ctx, "poor", TURNED_AWAY, 2),
    act: () => ({ companions: { poor: FOLLOWS } }),
  },
  {
    // As she comes up to the porch, and not from the end of the lane, where she couldn't see what he does.
    id: "he-tries-the-latch",
    area: { x: [D.x - 5, D.x + 1.8], z: [D.z, D.z + 6] },
    active: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 1.2),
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
    "garden-fence": ["the garden fence", "aiaaed"],
    "barn-gate": ["the barn’s gate", "küüni värav"],
    "smithy-door": ["the smithy’s door", "sepikoja uks"],
    knock: ["Knock", "Koputa"],
    latch: ["Lift the latch", "Tõsta riiv üles"],
    "ending-own-fire": ["The end", "Lõpp"],
  },
  locations: [
    { id: PLACE, name: "rich-yard", kind: "exterior", view: "iso", area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] } },
    // Seen straight from before it, and only looked at.
    { id: HOLLOW, name: "rich-yard", kind: "exterior", view: "side", lane: -10, area: { x: [EDGE.east, -22.6], z: [EDGE.north, -3] } },
    { id: BEHIND, name: "rich-yard", kind: "exterior", view: "side", lane: -16.5, area: { x: [D.x - 1, D.x + 1], z: [-17, -16] } },
    ...house.locations,
  ],
  // Far enough up into the yard that wherever she leaves it there, by the garden's fence too, it has all turned.
  turns: [{ id: "into-the-rich-yard", from: "lane", to: PLACE, area: { x: [-36, -31.2], z: [-7, 1.5] }, begins: { x: -31.3, z: 0 }, settles: { x: -34.8, z: -3.2 } }],
  sources: house.sources,
  buildings: [...house.buildings.map((b) => ({ ...b, ...SNOW })), ...barn.buildings, ...smithy.buildings],
  shapes: [
    flat("rich-yard-ground", [EDGE.west, EDGE.east], [EDGE.north, EDGE.south]),
    flat("hollow-ground", [EDGE.east, -22.6], [EDGE.north, -3]),
    ...house.shapes,
    banked("snow-by-the-steps", [D.x - 1.35, D.x - 0.74]),
    banked("snow-by-the-woodpile", [D.x + 0.74, D.x + 1.35]),
    ...barn.shapes,
    ...smithy.shapes,
    ofTheHouse(bound("rich-yard-west", [GARDEN.west - 0.1, GARDEN.west + 0.1], [EDGE.north, EDGE.south])),
    ofTheHouse(bound("rich-yard-north", [GARDEN.west, -41.9], [-12.2, -12])),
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
    placeMade("coal-runners", { id: "hall-coals", name: "hall-coals", location: HALL, at: FALLS_AT, yaw: 73, state: "waiting", solidIn: [] }).object,
    placeMade("chopping-block", { id: "block", name: "block", location: PLACE, at: BLOCK, yaw: 25 }).object,
    placeMade("woodpile-snow", { id: "woodpile", name: "woodpile", location: PLACE, at: { x: GARDEN.east + 0.05, z: D.z + 2.65 }, yaw: 90 }).object,
    ...fence,
    ...barn.objects,
    ...smithy.objects,
  ],
  encounters: [
    { id: "refused", area: { x: [EDGE.west, EDGE.east], z: [-12, -7.1] } },
  ],
  interactions: [
    {
      id: "knock-at-the-rich-door",
      target: { place: { location: PLACE, x: D.x + 0.05, z: D.z + 0.15, y: D.floor + 0.8 } },
      prompt: "knock",
      reach: 1.6,
      // Not from the corner to the left of it: that is where whoever asks stands.
      from: { x: [D.x - 0.45, D.x + 1.3], z: [D.z, D.z + 3] },
      stands: KNOCKS_AT,
      gesture: "knock",
      // With him beside her there is only the latch.
      offered: (ctx) => !(ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 1.4)),
      act: (ctx): Outcome => {
        if (!ctx.solved("refused") && near(ctx, "poor", D, 5))
          return {
            stage: "refusal",
            objects: { ...doorStands("slammed"), "ash-fire": { state: "burning" } },
            companions: { poor: waitsAt(TURNED_AWAY), rich: AWAY, tall: comesTo(BY_THE_FIRE.tall, KEEPS_THE_FIRE.tall), bent: comesTo(BY_THE_FIRE.bent, KEEPS_THE_FIRE.bent) },
            solve: "refused",
            checkpoint: "in-the-rich-yard",
          };
        // Nobody opens. Before he has been refused, he comes up to the door by himself, and if the rail is still before him, he is seen to stand there.
        const state = ctx.world.objects[RICH_IDS.door]!.state === "shaken" ? "shaken-again" : "shaken";
        const [asks, comes] = [!ctx.solved("refused"), ctx.world.facts.crossed === true];
        return { stage: (asks && !comes ? HE_IS_THERE : KNOCKS)[state], objects: doorIs(state), ...(asks && comes && { companions: { poor: waitsAt(ASKS) } }) };
      },
    },
    {
      id: "lift-the-latch",
      target: { place: { location: PLACE, x: LATCH.x, z: LATCH.z, y: LATCH.y } },
      prompt: "latch",
      // From anywhere on the porch before the door, past him where he stands: she goes to it by herself.
      reach: 2.1,
      stands: HER_HAND,
      gesture: "latch",
      from: { x: [D.x - 1, D.x + 1.2], z: [D.z, D.z + 2] },
      consequential: true,
      offered: (ctx) => ctx.solved("second-gift") && near(ctx, "rich", BEFORE_HIS_DOOR, 1.4),
      act: () => ({ stage: "his-own-fire", objects: { ...doorStands("open"), ...windowsAre("lit"), "his-shirt": { state: "spilt" }, "hall-coals": { state: "rolling" } }, end: "own-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [{ id: "in-the-rich-yard", location: PLACE, at: { x: D.x + 1, z: D.z + 4 }, yaw: 60 }],
  endings: [{ id: "own-fire", text: "ending-own-fire" }],
};
