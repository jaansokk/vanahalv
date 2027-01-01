// The poor brother's yard, seen from above, with the fence at its far side. One rail bars the lane. It
// turns on a pin, and its other end lies in a low fork. A grown man lifts it into the high fork over his
// head. Elli can't reach that from the ground: beside the fork post, on the house's side of the gap that
// only she fits through, stands a stump, and from that she can.
//
// Whoever has his hands free lets it down behind him. Whoever carries fire has no hand for it, and
// spills the coals if he stoops. So on the way home she goes through first and lifts it from the
// house's side, and later she lifts it for the rich brother. Then it slips out of its notch by itself.

import { bound, flat, placeMade, type ArrivalDef, type AwayDef, type InteractionDef, type LevelContext, type MomentDef, type ObjectBox, type ObjectDef, type Outcome, type Scene } from "@vanahalv/level";
import { FOLLOWS, waitsAt, type Who } from "./cast";
import { BY_RAIL } from "../../../figures/houseMoves";
import { LOWERS as LOWERING, RAISES } from "../../../made/railWay";
import { BEFORE_THEM, FENCE, FIELD, GAP, HE_WAITS, near, POOR_DOOR, PUDDLE, RAIL, SEAM, STEP, STUMP } from "./way";

const PLACE = "poor-yard";
export const EDGE = { west: SEAM.poorYard, east: 8, north: -14, south: 9 } as const;

/** Where one of the brothers stands to have it in his hands, on either side, and which way he then faces: as their movements have it before them. */
const toIt = ({ from, ahead }: { from: number; ahead: number }, side: 1 | -1) => ({ x: FENCE + RAIL.before + side * ahead, z: RAIL.pin + from });
export const LIFTS = { house: toIt(BY_RAIL.poor.raises, 1), lane: toIt(BY_RAIL.rich.raises, -1) } as const;
export const LOWERS = { house: { ...toIt(BY_RAIL.rich.lowers, 1), yaw: 270 }, lane: { ...toIt(BY_RAIL.poor.lowers, -1), yaw: 90 } } as const;
/** Where he waits before it on the lane, where he stands back to once it is up, so that both ways through are hers, and where he goes to once through. He passes under it by the forks, where it is high enough for him. */
export const BEFORE_THE_RAIL = { x: FENCE - 1.15, z: 0.1 } as const;
const STANDS_BACK = { x: FENCE + 1.9, z: -0.6 } as const;
export const THROUGH = { house: { x: FENCE + 2.4, z: 0 }, lane: { x: FENCE - 2.6, z: -0.9 } } as const;
/** How far off she may be to be held while he lets it down. */
const NEAR_BY = 6;
/** Round the fence, clear of the turn onto the lane and of the step. */
const AT_THE_FENCE = { x: [-14.4, -5], z: [EDGE.north, EDGE.south] } as const;
/** The two sides of it. */
const INSIDE = { x: [FENCE, EDGE.east], z: [EDGE.north, EDGE.south] } as const;
const OUTSIDE = { x: [EDGE.west, FENCE], z: [EDGE.north, EDGE.south] } as const;
const FORK = { x: FENCE, z: RAIL.fork } as const;
/** Clear of the rail as it comes down: Elli on the lane's side, and on the house's. */
const LANE_SIDE = { x: [EDGE.west - 1, FENCE - 0.7], z: [-3, 3] } as const;
/** Anywhere beyond the fence, as far as the rich brother's yard and the forest: she may have run on. */
const BEYOND = { x: [-47, FENCE - 0.7], z: [FIELD.back, 9] } as const;
/** What a grown one looks at as he has it in his hands. */
const itFrom = ({ z }: { z: number }) => ({ x: FENCE + RAIL.before, z });
const UNDER = { x: [FENCE - 0.6, FENCE + 0.6], z: [RAIL.pin, RAIL.fork] } as const;

const f = (ctx: LevelContext) => ctx.world.facts;
export const isLow = (ctx: LevelContext) => ctx.world.objects.rail!.state !== "high";
/** It takes both her hands. With something in them it isn't hers to lift. */
export const canLift = (ctx: LevelContext) => isLow(ctx) && ctx.world.carrying === null;
/** By itself, a while after nobody is by it any more. */
const SLIPS: Outcome["objects"] = { rail: { state: "slipped" } };

/** Whether the rail may be lifted for the rich brother: until she has pulled out his stool. */
const forHim = (ctx: LevelContext) => ctx.solved("confided") && !ctx.solved("rail-for-him") && f(ctx).chosen !== "the-stool";
/** Who has to get through now, and which way: home with his shirt full, whatever came before, out to his brother's, or, later on, the other one out to the travellers. */
const goes = (ctx: LevelContext): { who: Who; to: "lane" | "house"; full: boolean } | null => {
  if (ctx.solved("gift") && !ctx.solved("rail-home")) return { who: "poor", to: "house", full: true };
  if (!ctx.solved("gift") && !f(ctx).crossed) return { who: "poor", to: "lane", full: false };
  if (forHim(ctx)) return { who: "rich", to: "lane", full: false };
  return null;
};
/** While he makes up his mind he hasn't set off yet, though it might be for him. */
const undecided = (ctx: LevelContext) => goes(ctx)?.who === "rich" && f(ctx).chosen !== "the-rail";

// All of it runs along z, with the rail's forks and the fence's open end towards the gap.
const made = (thing: string, id: string, at: { x: number; z: number }, yaw = 0, state?: string) => placeMade(thing, { id, name: id.replace(/-\d+$/, ""), location: PLACE, at, yaw, ...(state === undefined ? {} : { state }) }).object;
const LENGTH = 2.5;
/** Where she has hold of it, near its end: over the stump, and lower down from the ground. It hangs a hand's breadth on the house's side of the posts. */
const GRIP = { x: FENCE + 0.14, z: RAIL.middle + 0.9, y: 0.836 } as const;
const itself = made("lane-rail", "rail", { x: FENCE, z: RAIL.middle }, 90, "low");
/**
 * Nothing holds her on the lane between the rail, where that is too low for her, and the post with its forks: while
 * the rail is down she is kept off it a little, and the further from the gap the more, so that whoever pushes on
 * goes along it to the gap, or under the rail beyond. The grown ones who have hold of it stand further along, and
 * once it is up the way is clear for them.
 */
const TO_THE_GAP = { z: [0.1, 1.2], steps: 28, y: [0.1, 0.8], in: ["low", "low-marked", "lowered", "slipped"] } as const;
/** How far out from the fence that is: least where the post ends, and from there on more and more. */
const keptOff = (z: number) => 0.09 + 0.2 * (1.2 - z) + 0.17 * Math.max(0, 1.01 - z);
/** Before its far end a slant by the fence leads in under the rail where that is just high enough for her: without it there is a nook between the two that holds her. No wider, for him who stands before it to let the rail down. */
const SLANT = { z: [0.03, 0.1], steps: 7, out: (z: number) => 0.25 - 4.7 * (0.1 - z) } as const;
const pieces = ({ z: [from, to], steps }: { z: readonly [number, number]; steps: number }, out: (z: number) => number): ObjectBox[] =>
  Array.from({ length: steps }, (_, i) => {
    const { y: [low, top] } = TO_THE_GAP;
    const long = (to - from) / steps;
    const z = from + long * (i + 0.5);
    // In the rail's own space: along the lane is its z, and across it, towards the pin, its x.
    const [far, near] = [-out(z), RAIL.before - 0.06];
    return { at: [RAIL.middle - z, (low + top) / 2, (far + near) / 2], size: [long, top - low, near - far], in: TO_THE_GAP.in };
  });
const toTheGap: ObjectBox[] = [...pieces(SLANT, SLANT.out), ...pieces(TO_THE_GAP, keptOff)];
/** What she reaches for from up on the stump: right at the post, which then never stands before it, and near enough for her to take hold of the rail. */
const FROM_THE_STUMP = { x: FENCE + 0.1, z: RAIL.fork - 0.07, y: GRIP.y } as const;
const railThing: ObjectDef = { ...itself, boxes: [...itself.boxes!, ...toTheGap], hoisted: { part: ["rail", "strip"], pin: [1.15, 1.5, 0.14], grip: [-0.9, GRIP.y, 0.14] } };
/** It goes on past where anybody can walk, out of the picture. */
const fence = [
  ...Array.from({ length: 5 }, (_, i) => made("pole-fence-snow", `fence-${i}`, { x: FENCE, z: RAIL.pin - 0.1 - LENGTH * (i + 0.5) }, 90)),
  made("pole-fence-end", "fence-5", { x: FENCE, z: GAP.to + LENGTH * 0.5 }, 90),
  ...Array.from({ length: 6 }, (_, i) => made("pole-fence-snow", `fence-${6 + i}`, { x: FENCE, z: GAP.to + LENGTH * (i + 1.5) }, 90)),
];

// ---- What happens at it.

/** Near enough to tell hands on it, from the forks to its pin. */
const BY_THEIR_HANDS: AwayDef = { location: PLACE, at: { x: FENCE, z: 0.2, y: 1 }, distance: 0.38 };

const moments: MomentDef[] = [
  {
    // She has heaved it over her head, strains, and can't hold it there. He steps up and walks it into the high fork.
    id: "together",
    beats: [
      { seconds: 1.5, waits: 5, away: BY_THEIR_HANDS, walk: { poor: LIFTS.house }, elli: { face: { ...FORK, y: 1 }, leaves: { x: [LIFTS.house.x - 0.5, LIFTS.house.x + 0.5], z: [LIFTS.house.z - 0.5, LIFTS.house.z + 0.5] } } },
      { seconds: 0.4, face: { poor: itFrom(LIFTS.house) } },
      // It goes up in his hands, and lies in the fork before he lets go.
      { seconds: RAISES.seconds, does: { poor: "raise-rail" }, face: { poor: itFrom(LIFTS.house) }, objects: { rail: { state: "raised" } }, elli: { face: { ...FORK, y: 1.9 } } },
      { seconds: 1.1, does: { poor: "leave-rail" }, face: { poor: itFrom(LIFTS.house) }, objects: { rail: { state: "high" } } },
    ],
  },
  {
    // Through after her, he turns and lets it down again.
    id: "lets-it-down",
    beats: [
      // She makes room for him, and where it comes down: back from him as he comes, so onto the lane also from under it.
      { seconds: 0.2, waits: 3, away: BY_THEIR_HANDS, walk: { poor: LOWERS.lane }, elli: { face: { x: FENCE + 1.5, z: 0, y: 1.3 }, leaves: { x: [LOWERS.lane.x - 0.5, FENCE + 0.2], z: [LOWERS.lane.z - 0.5, RAIL.fork] } } },
      { seconds: 0.4, face: { poor: itFrom(LOWERS.lane) }, elli: { face: { ...FORK, y: 1.6 } } },
      { seconds: LOWERING.seconds, does: { poor: "lower-rail" }, face: { poor: itFrom(LOWERS.lane) }, objects: { rail: { state: "lowered" } }, elli: { face: { ...FORK, y: 1 } } },
      { seconds: 0.4, objects: { rail: { state: "low-marked" } } },
    ],
  },
  {
    // He begins to stoop under it, the coals roll, and he straightens. She is held for it, so it is looked at.
    id: "coals-roll",
    beats: [{ seconds: 0.9, away: BY_THEIR_HANDS, face: { poor: { x: FENCE + 1, z: 0.1 } }, elli: { face: { ...BEFORE_THE_RAIL, y: 1 } } }, { seconds: 3.2, does: { poor: "coals-roll" }, face: { poor: { x: FENCE + 1, z: 0.1 } }, objects: { shirt: { state: "rolled" } }, elli: { face: { ...BEFORE_THE_RAIL, y: 1 } } }, { seconds: 0.6, objects: { shirt: { state: "full" } } }],
  },
];

/** From the stump she lays it in the high fork, for whoever has to get through. */
const propped = (ctx: LevelContext): Outcome => {
  const who = goes(ctx)?.who;
  return {
    objects: { rail: { state: "high" } },
    ...(who === "poor" ? { companions: { poor: waitsAt(THROUGH.house) }, checkpoint: "by-the-stump" } : who === "rich" ? { companions: { rich: waitsAt(THROUGH.lane) }, facts: { chosen: "the-rail" }, checkpoint: "by-the-stump" } : {}),
  };
};
/** His hands are free, and he hasn't been through yet. */
const together = (ctx: LevelContext) => goes(ctx)?.full === false && goes(ctx)?.who === "poor" && !ctx.solved("rail-up");
/** From anywhere on the house's side by the forks or the stump, whichever way she faces: she goes up to it, and up onto it. */
export const fromTheStump = { target: { place: { location: PLACE, ...FROM_THE_STUMP } }, reach: 2.6, from: INSIDE, gesture: "hoist", onto: { area: { x: [STUMP.x - 0.21, STUMP.x + 0.21], z: [STUMP.z - 0.21, STUMP.z + 0.21] }, y: STUMP.high } } as const;

const [KIN, ANYWHERE] = [["kinsman", "kinswoman"], { x: [-47, EDGE.east], z: [FIELD.back, EDGE.south] }] as const;
/** How long nobody has been by it before it slips, in seconds. */
const SLIPS_AFTER = 1;
/** Where he waits on the house's side while she has gone on without him. */
export const BY_THE_RAIL = { x: FENCE + 0.95, z: 0.1 } as const;
/** Where the rich one stops who has come along with her, a few steps before it, clear of the way to it and through it. */
export const COMES_ALONG = { x: FENCE + 3.1, z: -0.7 } as const;
/** He is on his way out after her, and the rail still up behind them. */
const goesOut = (ctx: LevelContext) => f(ctx).crossing === true && !f(ctx).crossed;
const crossed: Outcome = { objects: { rail: { state: "low-marked" } }, companions: { poor: FOLLOWS }, facts: { crossed: true }, checkpoint: "beyond-the-rail" };
/** She stands where he is to let it down from, and he stops under it, short of her. */
const isInHisPlace = ({ at }: LevelContext): boolean => at !== null && Math.hypot(at.x - LOWERS.lane.x, at.z - LOWERS.lane.z) < 0.6;
/** She has called them in, and he isn't through with it yet. */
const guestsCome = (ctx: LevelContext) => ctx.solved("guests-in") && f(ctx)["he-is-in"] !== true;
/** From the last bowl until the two have talked it is the guests', who come in under it (./feast.ts). */
const isTheirs = (ctx: LevelContext) => ctx.solved("enough") && !ctx.solved("confided");
/** One of them, stood before it already, lets it down in play: it takes as long as his movement. */
const letsDown = (who: Who, { yaw, ...at }: { x: number; z: number; yaw: number }): Outcome => ({ objects: { rail: { state: "lowered" } }, companions: { [who]: waitsAt(at, { does: "lower-rail", yaw }) } });

const arrivals: ArrivalDef[] = [
  { id: "out-of-doors", area: { x: [-14, EDGE.east], z: [-3.3, EDGE.south] }, act: () => ({ facts: { out: true } }) },
  // She has it over her head and can't hold it there: he comes up to it, wherever he is.
  {
    id: "he-helps-her",
    area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] },
    active: (ctx) => f(ctx).heaves === true && !ctx.solved("rail-up"),
    act: () => ({ stage: "together", objects: { rail: { state: "high" } }, companions: { poor: waitsAt(STANDS_BACK) }, facts: { heaves: false }, solve: "rail-up", checkpoint: "at-the-rail" }),
  },
  // Out: she goes first, and he comes after her, turns and lets it down behind them.
  { id: "she-is-through", area: LANE_SIDE, active: (ctx) => ctx.solved("rail-up") && !f(ctx).crossed, act: () => ({ companions: { poor: waitsAt(LOWERS.lane, { does: "stand", yaw: LOWERS.lane.yaw }) }, facts: { crossing: true } }) },
  // Wherever she is on that side, close by the fence and under the rail too. Where she is in his place he needn't be out from under it himself: she steps off it, and he comes.
  {
    id: "he-lets-it-down",
    area: { x: [FENCE - NEAR_BY, FENCE + 0.2], z: BEYOND.z },
    active: (ctx) => goesOut(ctx) && (isInHisPlace(ctx) ? near(ctx, "poor", LOWERS.lane, 1.2) : near(ctx, "poor", LOWERS.lane, 0.9) && (ctx.companion("poor")?.x ?? 0) < FENCE - 0.2),
    act: () => ({ stage: "lets-it-down", objects: { rail: { state: "low-marked" } }, ...crossed }),
  },
  // With her further off he does it all the same, and she isn't held for it.
  { id: "he-lets-it-down-alone", area: { x: [BEYOND.x[0], FENCE - NEAR_BY], z: BEYOND.z }, active: (ctx) => goesOut(ctx) && near(ctx, "poor", LOWERS.lane, 0.25), act: () => ({ ...letsDown("poor", LOWERS.lane), facts: { crossing: "lowers" } }) },
  { id: "he-has-let-it-down", area: ANYWHERE, after: LOWERING.seconds, active: (ctx) => f(ctx).crossing === "lowers" && !f(ctx).crossed, act: () => crossed },
  // Out past it by herself: he can't come under it, and waits by it until she is back or helps him from there.
  { id: "she-goes-ahead", area: { ...BEYOND, x: [BEYOND.x[0], FENCE + 0.1] }, again: true, active: (ctx) => ctx.solved("door-open") && !ctx.solved("rail-up") && f(ctx).ahead !== true, act: () => ({ companions: { poor: waitsAt(BY_THE_RAIL) }, facts: { ahead: true } }) },
  { id: "she-comes-back", area: { x: [FENCE + 0.7, EDGE.east], z: [EDGE.north, EDGE.south] }, again: true, active: (ctx) => f(ctx).ahead === true && !ctx.solved("rail-up"), act: () => ({ companions: { poor: FOLLOWS }, facts: { ahead: false } }) },
  // Home: he waits before it with his shirt full.
  {
    id: "he-cant-stoop",
    area: { x: [EDGE.west, FENCE + 4], z: [-5, 5] },
    active: (ctx) => ctx.solved("gift") && !ctx.solved("rail-home") && isLow(ctx) && near(ctx, "poor", BEFORE_THE_RAIL, 1.2),
    act: () => ({ stage: "coals-roll" }),
  },
  // She has propped it already, before he came to it.
  { id: "it-is-up-for-him", area: ANYWHERE, active: (ctx) => ctx.solved("gift") && !ctx.solved("rail-home") && !isLow(ctx) && ctx.world.companions?.poor?.place?.x === BEFORE_THE_RAIL.x, act: () => ({ companions: { poor: waitsAt(THROUGH.house) } }) },
  // Once he is through, and nobody is by it, it rocks in its notch and falls.
  {
    id: "home-through-the-rail",
    area: ANYWHERE,
    after: SLIPS_AFTER,
    active: (ctx) => ctx.solved("gift") && !ctx.solved("rail-home") && !isLow(ctx) && (ctx.companion("poor")?.x ?? -99) > FENCE + 1.1 && clear(ctx),
    act: () => ({ objects: SLIPS, companions: { poor: FOLLOWS }, solve: "rail-home", checkpoint: "in-the-yard" }),
  },
  // Out again, with the other one.
  {
    id: "out-through-the-rail",
    area: ANYWHERE,
    after: SLIPS_AFTER,
    active: (ctx) => ctx.solved("confided") && !ctx.solved("rail-for-him") && f(ctx).chosen === "the-rail" && (ctx.companion("rich")?.x ?? 0) < FENCE - 1.1 && clear(ctx),
    act: () => ({ objects: SLIPS, companions: { rich: waitsAt(BEFORE_THEM) }, solve: "rail-for-him", checkpoint: "in-the-yard" }),
  },
  // Nobody has to get through any more, or yet, and she has propped it for the fun of it.
  { id: "it-slips", area: ANYWHERE, again: true, after: 6, active: (ctx) => !isLow(ctx) && (goes(ctx) === null || undecided(ctx)) && !isTheirs(ctx) && clear(ctx), act: () => ({ objects: SLIPS }) },
  // While the choice is open he comes along as she sets off for the lane, and goes back as she does. It decides nothing.
  { id: "he-comes-along", area: { x: [ANYWHERE.x[0], FENCE + 5], z: ANYWHERE.z }, again: true, active: (ctx) => undecided(ctx) && f(ctx).along !== true, act: () => ({ companions: { rich: waitsAt(COMES_ALONG) }, facts: { along: true } }) },
  { id: "he-goes-back", area: { x: [FENCE + 7.5, EDGE.east], z: ANYWHERE.z }, again: true, active: (ctx) => undecided(ctx) && f(ctx).along === true, act: () => ({ companions: { rich: waitsAt(HE_WAITS, { does: "try-fold" }) }, facts: { along: false } }) },
  // They come in under it within a staged moment (./feast.ts), which leaves it down. Whoever left before he had let it down himself finds him here, before it, on their return.
  { id: "he-is-in", area: ANYWHERE, active: (ctx) => guestsCome(ctx) && near(ctx, "rich", LOWERS.house, 0.25) && KIN.every((id) => (ctx.companion(id)?.x ?? 0) > FENCE + 1.6), act: () => ({ objects: SLIPS, companions: { rich: waitsAt(HE_WAITS) }, facts: { "he-is-in": true }, checkpoint: "on-the-step" }) },
];
function clear(ctx: LevelContext): boolean {
  const at = ctx.at;
  return !at || at.x < UNDER.x[0] || at.x > UNDER.x[1] || at.z > UNDER.z[1] + 0.05 || at.z < UNDER.z[0] - 0.05;
}

/** She heaves, and it is too heavy for her: he sees it, comes up and raises it ("he-helps-her"). */
const withHim = {
  target: { place: { location: PLACE, x: GRIP.x, z: 0.45, y: 0.95 } },
  prompt: "lift-rail",
  reach: 1.7,
  gesture: "hoist",
  act: (): Outcome => ({ objects: { rail: { state: "low-marked" } }, facts: { heaves: true } }),
} as const;

/** In the gap, on either side of the fence. There the post stands between her and the rail, and she reaches for that and goes round it. */
const IN_THE_GAP = { house: { x: [FENCE, FENCE + 0.45], z: [1.1, GAP.to + 0.2] }, lane: { x: [FENCE - 0.45, FENCE], z: [1.1, GAP.to + 0.2] } } as const;
const THE_POST = { x: FENCE + 0.02, z: RAIL.fork - 0.05, y: GRIP.y } as const;
const alsoInTheGap = (def: InteractionDef, side: keyof typeof IN_THE_GAP, stands: { x: number; z: number }): InteractionDef[] => [def, { ...def, id: `${def.id}-by-the-gap`, target: { place: { location: PLACE, ...THE_POST } }, from: IN_THE_GAP[side], reach: 1.2, stands }];
/** Square to the rail, where she does it from. */
const SQUARE = { house: { x: FENCE + 0.42, z: 0.44 }, lane: { x: FENCE - 0.34, z: 0.8 } } as const;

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
  facts: { out: null, heaves: null, ahead: null, along: null, crossing: null, crossed: null, chosen: null },
  // The fence goes on in it beyond where she can.
  locations: [{ id: PLACE, name: "poor-yard", kind: "exterior", view: "iso", area: { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south + 11] } }],
  turns: [{ id: "onto-the-lane", from: PLACE, to: "lane", area: { x: [-19.6, -16.1], z: [-2.5, 2.5] }, begins: { x: -16.2, z: 0 }, settles: { x: -19.4, z: 0 } }],
  shapes: [
    flat("poor-yard-ground", [EDGE.west, EDGE.east], [EDGE.north, EDGE.south]),
    { ...flat("puddle", PUDDLE.x, PUDDLE.z, 0.015, 0.03), ice: true },
    // Along the back of the house: behind it the roof would hide her.
    bound("poor-yard-north", [FENCE, EDGE.east], [-8.9, -8.7]),
    bound("poor-yard-south", [EDGE.west, EDGE.east], [EDGE.south, EDGE.south + 0.2]),
    bound("poor-yard-east", [EDGE.east, EDGE.east + 0.2], [EDGE.north, EDGE.south]),
    // Beyond the fence she keeps to the lane, but for a few steps. On its other side she can go into the field.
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
    // From the yard, he beside her. From the lane, once he waits there for her.
    ...alsoInTheGap({ id: "lift-it-together", ...withHim, from: INSIDE, offered: (ctx) => canLift(ctx) && together(ctx) && ctx.solved("door-open") }, "house", SQUARE.house),
    ...alsoInTheGap({ id: "lift-it-from-the-lane", ...withHim, from: OUTSIDE, offered: (ctx) => canLift(ctx) && together(ctx) && f(ctx).ahead === true }, "lane", SQUARE.lane),
    // From the ground on the lane's side it is too high for her, and it comes down again.
    ...alsoInTheGap(
      {
        id: "try-the-rail",
        target: { place: { location: PLACE, x: GRIP.x, z: 0.7, y: GRIP.y } },
        prompt: "lift-rail",
        reach: 1.5,
        from: OUTSIDE,
        gesture: "hoist",
        offered: (ctx) => canLift(ctx) && !(together(ctx) && f(ctx).ahead === true),
        act: () => ({ objects: { rail: { state: "low-marked" } } }),
      },
      "lane",
      SQUARE.lane,
    ),
    { id: "lift-the-rail", prompt: "lift-rail", ...fromTheStump, offered: (ctx) => canLift(ctx) && !together(ctx) && !forHim(ctx) && !isTheirs(ctx), act: propped },
    // The choice has words of its own, and a place of its own: only from the house's side.
    { id: "lift-the-rail-for-him", prompt: "lift-rail-for-him", ...fromTheStump, offered: (ctx) => canLift(ctx) && forHim(ctx), act: propped },
  ],
  arrivals,
  moments,
  checkpoints: [
    // Whoever leaves within a moment comes back to where it began: so it is saved as she comes to either side of the rail, into the yard and before the house.
    { id: "at-the-rail", location: PLACE, at: { x: FENCE + 1.9, z: 1.6 }, yaw: 270, reach: { x: [FENCE + 0.3, FENCE + 4.2], z: [-4, 4.5] } },
    { id: "beyond-the-rail", location: PLACE, at: { x: FENCE - 1.6, z: 0.6 }, yaw: 270, reach: { x: [EDGE.west, FENCE - 0.3], z: [-3, 3] } },
    { id: "by-the-stump", location: PLACE, at: { x: FENCE + 1.5, z: 2 }, yaw: 270 },
    { id: "in-the-yard", location: PLACE, at: { x: FENCE + 3.4, z: 0.8 }, yaw: 90, reach: { x: [FENCE + 4.5, STEP.x - 3.2], z: [EDGE.north, EDGE.south] } },
    { id: "on-the-step", location: PLACE, at: { x: STEP.x + 0.4, z: STEP.z + 1.4 }, yaw: 270, reach: { x: [STEP.x - 3, EDGE.east], z: [POOR_DOOR.z + 0.4, EDGE.south] } },
  ],
};
