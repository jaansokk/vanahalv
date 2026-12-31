// The poor brother's yard, seen from above, with the fence at its far side. One rail bars the lane. It
// turns on a pin, and its other end lies in a low fork. A grown man lifts it into the high fork over his
// head. Elli can't reach that from the ground: beside the fork post, on the house's side of the gap that
// only she fits through, stands a stump, and from that she can.
//
// Whoever carries fire has no hand for it, and spills the coals if he stoops. So on the way home she
// goes through first and lifts it from the house's side, and later she lifts it for the rich brother.

import { bound, flat, placeMade, type ArrivalDef, type BeatDef, type LevelContext, type MomentDef, type Outcome, type Scene } from "@vanahalv/level";
import { FOLLOWS, his, ROLLED, waitsAt, type Who } from "./cast";
import { AIR, BEFORE_THEM, FENCE, GAP, near, PUDDLE, RAIL, SEAM, STEP, STUMP } from "./way";

const PLACE = "poor-yard";
export const EDGE = { west: SEAM.poorYard, east: 8, north: -14, south: 9 } as const;

/** Where a grown one stands to lift it, close before it on either side, where he waits before it on the lane, and where he goes to once through. */
export const LIFTS = { house: { x: FENCE + 0.58, z: 0.2 }, lane: { x: FENCE - 0.36, z: 0.2 } } as const;
export const BEFORE_THE_RAIL = { x: FENCE - 1.15, z: 0.35 } as const;
export const THROUGH = { house: { x: FENCE + 2.4, z: -0.3 }, lane: { x: FENCE - 2.6, z: -0.9 } } as const;
/** Round the fence, clear of the turn onto the lane and of the step. */
const AT_THE_FENCE = { x: [-14.4, -5], z: [EDGE.north, EDGE.south] } as const;
const FORK = { x: FENCE, z: RAIL.fork } as const;
/** Clear of the rail as it comes down: Elli on the lane's side, and on the house's. */
const LANE_SIDE = { x: [EDGE.west - 1, FENCE - 0.7], z: [-3, 3] } as const;
const UNDER = { x: [FENCE - 0.6, FENCE + 0.6], z: [RAIL.pin, RAIL.fork] } as const;

const f = (ctx: LevelContext) => ctx.world.facts;
const rail = (ctx: LevelContext) => ctx.world.objects.rail!.state;
export const isLow = (ctx: LevelContext) => rail(ctx) !== "high";
const fromTheHouse = (ctx: LevelContext) => (ctx.at?.x ?? 0) > FENCE;

/** Whether the rail may be lifted for the rich brother: until she has pulled out his stool. */
const forHim = (ctx: LevelContext) => ctx.solved("confided") && !ctx.solved("rail-for-him") && f(ctx).chosen !== "the-stool";
/** Who has to get through now, and which way: out to his brother's, or home with his shirt full, or, later on, out to the travellers. */
const goes = (ctx: LevelContext): { who: Who; to: "lane" | "house"; full: boolean } | null => {
  if (!f(ctx).crossed) return { who: "poor", to: "lane", full: false };
  if (ctx.solved("gift") && !ctx.solved("rail-home")) return { who: "poor", to: "house", full: true };
  if (forHim(ctx)) return { who: "rich", to: "lane", full: false };
  return null;
};

// All of it runs along z, with the rail's forks and the fence's open end towards the gap.
const made = (thing: string, id: string, at: { x: number; z: number }, yaw = 0, state?: string) => placeMade(thing, { id, name: id.replace(/-\d+$/, ""), location: PLACE, at, yaw, ...(state === undefined ? {} : { state }) }).object;
const LENGTH = 2.5;
const railThing = made("lane-rail", "rail", { x: FENCE, z: RAIL.middle }, 90, "low");
const fence = [
  ...Array.from({ length: 5 }, (_, i) => made("pole-fence-snow", `fence-${i}`, { x: FENCE, z: RAIL.pin - 0.1 - LENGTH * (i + 0.5) }, 90)),
  made("pole-fence-end", "fence-5", { x: FENCE, z: GAP.to + LENGTH * 0.5 }, 90),
  ...Array.from({ length: 2 }, (_, i) => made("pole-fence-snow", `fence-${6 + i}`, { x: FENCE, z: GAP.to + LENGTH * (i + 1.5) }, 90)),
];

// ---- What happens at it.

/** She lifts it as high as she can stretch, and it comes down again. */
const TRIED: BeatDef[] = [
  { seconds: 0.5, objects: { rail: { state: "out" } }, elli: { face: { ...FORK, y: 1 } } },
  { seconds: 1.3, objects: { rail: { state: "tried" } }, elli: { face: { ...FORK, y: 1.9 } } },
  { seconds: 1.2, objects: { rail: { state: "low-marked" } }, elli: { face: { ...FORK, y: 1.9 } } },
];
/** From the stump she lays it in the high fork. */
const PROPPED: BeatDef[] = [
  { seconds: 0.6, elli: { onto: { area: { x: [STUMP.x - 0.22, STUMP.x + 0.22], z: [STUMP.z - 0.22, STUMP.z + 0.22] }, y: STUMP.high } } },
  { seconds: 0.5, objects: { rail: { state: "out" } }, elli: { face: { ...FORK, y: 1.2 } } },
  { seconds: 1.9, objects: { rail: { state: "high" } }, elli: { face: { ...FORK, y: 1.9 } } },
];
const moments: MomentDef[] = [
  {
    // She heaves, and he takes it from her and walks it up.
    id: "together",
    beats: [
      { seconds: 0.4, waits: 4, walk: { poor: LIFTS.house }, objects: { rail: { state: "out" } }, elli: { face: { ...FORK, y: 1 }, leaves: { x: [LIFTS.house.x - 0.45, LIFTS.house.x + 0.5], z: [-0.4, 0.85] } } },
      { seconds: 1.1, objects: { rail: { state: "tried" } }, face: { poor: FORK }, elli: { face: { ...FORK, y: 1.6 } } },
      { seconds: 1.8, does: { poor: his("poor", "raise-rail") }, objects: { rail: { state: "high" } }, face: { poor: FORK }, elli: { face: { ...FORK, y: 1.9 } } },
    ],
  },
  { id: "too-high", beats: TRIED },
  { id: "propped", beats: PROPPED },
  {
    // He begins to stoop under it, the coals roll, and he straightens.
    id: "coals-roll",
    beats: [{ seconds: 3.2, does: { poor: his("poor", "coals-roll") }, face: { poor: { x: FENCE + 1, z: 0.3 } }, objects: { shirt: { state: ROLLED } }, elli: { face: { ...BEFORE_THE_RAIL, y: 1 } } }],
  },
];

const lift = (ctx: LevelContext): Outcome => {
  const who = goes(ctx);
  // With somebody whose hands are free, they do it together, from whichever side she takes hold.
  if (who?.who === "poor" && !who.full) return { stage: "together", facts: { "rail-tried": true }, objects: { rail: { state: "high" } }, companions: { poor: waitsAt(LIFTS.house, { does: his("poor", "stand") }) }, solve: "rail-up", checkpoint: "at-the-rail" };
  if (!fromTheHouse(ctx)) return { stage: "too-high", objects: { rail: { state: "low-marked" } } };
  if (!who) return { stage: "propped", objects: { rail: { state: "high" } } };
  if (who.who === "poor") return { stage: "propped", objects: { rail: { state: "high" } }, companions: { poor: waitsAt(THROUGH.house) } };
  return { stage: "propped", objects: { rail: { state: "high" } }, companions: { rich: waitsAt(THROUGH.lane) }, facts: { chosen: "the-rail" } };
};

const arrivals: ArrivalDef[] = [
  { id: "out-of-doors", area: { x: [-14, EDGE.east], z: [-3.3, EDGE.south] }, act: () => ({ facts: { out: true } }) },
  // Out: he holds it for her, and comes after her once she is through.
  { id: "she-is-through", area: LANE_SIDE, active: (ctx) => ctx.solved("rail-up") && !f(ctx).crossed, act: () => ({ companions: { poor: waitsAt(THROUGH.lane) }, facts: { crossing: true } }) },
  {
    id: "he-lowers-it",
    area: LANE_SIDE,
    active: (ctx) => f(ctx).crossing === true && near(ctx, "poor", THROUGH.lane, 0.6),
    act: () => ({ objects: { rail: { state: "low-marked" } }, companions: { poor: FOLLOWS }, facts: { crossed: true }, checkpoint: "beyond-the-rail" }),
  },
  // Home: he waits before it with his shirt full.
  {
    id: "he-cant-stoop",
    area: { x: [EDGE.west, FENCE + 4], z: [-6, 6] },
    active: (ctx) => ctx.solved("gift") && !ctx.solved("rail-home") && isLow(ctx) && near(ctx, "poor", BEFORE_THE_RAIL, 0.6),
    act: () => ({ stage: "coals-roll" }),
  },
  {
    id: "home-through-the-rail",
    area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] },
    active: (ctx) => ctx.solved("gift") && !ctx.solved("rail-home") && near(ctx, "poor", THROUGH.house, 0.6) && clear(ctx),
    act: () => ({ objects: { rail: { state: "low-marked" } }, companions: { poor: FOLLOWS }, solve: "rail-home", checkpoint: "in-the-yard" }),
  },
  // Out again, with the other one.
  {
    id: "out-through-the-rail",
    area: { x: [EDGE.west - 14, EDGE.east], z: [EDGE.north, EDGE.south] },
    active: (ctx) => ctx.solved("confided") && !ctx.solved("rail-for-him") && f(ctx).chosen === "the-rail" && near(ctx, "rich", THROUGH.lane, 0.6) && clear(ctx),
    act: () => ({ objects: { rail: { state: "low-marked" } }, companions: { rich: waitsAt(BEFORE_THEM) }, solve: "rail-for-him", checkpoint: "in-the-yard" }),
  },
  // Nobody has to get through any more, or yet, and she has propped it for the fun of it: it rocks out of its notch.
  { id: "it-drops", area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] }, after: 6, active: (ctx) => !isLow(ctx) && goes(ctx) === null && clear(ctx), act: () => ({ objects: { rail: { state: "low-marked" } } }) },
];
function clear(ctx: LevelContext): boolean {
  const at = ctx.at;
  return !at || at.x < UNDER.x[0] || at.x > UNDER.x[1] || at.z > UNDER.z[1] + 0.05 || at.z < UNDER.z[0] - 0.05;
}

export const yardScene: Scene = {
  text: {
    "poor-yard": ["The poor brother’s yard", "Vaese venna õu"],
    rail: ["the rail", "latt"],
    "lift-rail": ["Lift the rail", "Tõsta latt üles"],
    "lift-rail-for-him": ["Lift the rail for him", "Tõsta talle latt üles"],
    stump: ["the stump", "känd"],
    fence: ["the fence", "aed"],
    "apple-tree": ["the apple tree", "õunapuu"],
  },
  facts: { out: null, crossing: null, crossed: null, "rail-tried": null, chosen: null },
  locations: [{ id: PLACE, name: "poor-yard", kind: "exterior", view: "iso", area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] } }],
  turns: [{ id: "onto-the-lane", from: PLACE, to: "lane", area: { x: [-18, -14.5], z: [-2.5, 2.5] }, begins: { x: -14.6, z: 0 }, settles: { x: -17.8, z: 0 } }],
  shapes: [
    flat("poor-yard-ground", [EDGE.west, EDGE.east], [EDGE.north, EDGE.south]),
    { ...flat("puddle", PUDDLE.x, PUDDLE.z, 0.015, 0.03), ice: true },
    bound("poor-yard-north", [EDGE.west, EDGE.east], [EDGE.north - 0.2, EDGE.north]),
    bound("poor-yard-south", [EDGE.west, EDGE.east], [EDGE.south, EDGE.south + 0.2]),
    bound("poor-yard-east", [EDGE.east, EDGE.east + 0.2], [EDGE.north, EDGE.south]),
    // Beyond the fence she keeps to the lane, but for a few steps.
    bound("beyond-the-fence-north", [EDGE.west, FENCE], [-3.2, -3]),
    bound("beyond-the-fence-south", [EDGE.west, FENCE], [3, 3.2]),
    // The fence can't be climbed: there is a gap for her.
    bound("over-the-fence-north", [FENCE - 0.08, FENCE + 0.08], [EDGE.north, RAIL.pin], [0.9, 4]),
    bound("over-the-fence-south", [FENCE - 0.08, FENCE + 0.08], [GAP.to, EDGE.south], [0.9, 4]),
  ],
  objects: [
    railThing,
    ...fence,
    made("stump-snow", "stump", STUMP),
    // The apple trees, either side of the little puddle and before it.
    made("apple-tree-winter-bent", "apple-tree-0", { x: -8.9, z: 5.6 }, 30),
    made("apple-tree-winter", "apple-tree-1", { x: -2.9, z: 6.9 }, 200),
    made("apple-tree-winter", "apple-tree-2", { x: 3.6, z: 5.2 }, 80),
  ],
  encounters: [
    { id: "rail-up", area: AT_THE_FENCE },
    { id: "rail-home", area: AT_THE_FENCE },
    { id: "rail-for-him", area: AT_THE_FENCE },
  ],
  interactions: [
    {
      id: "lift-the-rail",
      target: { place: { location: PLACE, x: FENCE, z: RAIL.fork, y: 0.7 } },
      prompt: "lift-rail",
      reach: 1.7,
      offered: (ctx) => isLow(ctx) && !(forHim(ctx) && fromTheHouse(ctx)) && (goes(ctx)?.full !== false || goes(ctx)?.who !== "poor" || ctx.solved("door-open")),
      act: lift,
    },
    // The choice has words of its own, and a place of its own: only from the house's side.
    { id: "lift-the-rail-for-him", target: { place: { location: PLACE, x: FENCE + 0.2, z: RAIL.fork, y: 0.7 } }, prompt: "lift-rail-for-him", reach: 1.5, consequential: true, offered: (ctx) => isLow(ctx) && forHim(ctx) && fromTheHouse(ctx), act: lift },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "at-the-rail", location: PLACE, at: { x: FENCE + 1.9, z: 1.6 }, yaw: 270 },
    { id: "beyond-the-rail", location: PLACE, at: { x: FENCE - 1.6, z: 0.6 }, yaw: 270 },
    { id: "in-the-yard", location: PLACE, at: { x: FENCE + 3.4, z: 0.8 }, yaw: 90 },
    { id: "on-the-step", location: PLACE, at: { x: STEP.x + 0.4, z: STEP.z + 1.4 }, yaw: 270 },
  ],
  land: {
    ground: [{ shapes: ["poor-yard-ground"], of: "snow" }],
    bounds: ["poor-yard-north", "poor-yard-south", "poor-yard-east", "beyond-the-fence-north", "beyond-the-fence-south", "over-the-fence-north", "over-the-fence-south"],
    places: { [PLACE]: { ...AIR, light: 3 } },
  },
};
