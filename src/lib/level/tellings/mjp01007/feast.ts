// The feast, and the choice. The guests come in under the rail that the rich brother holds up. When Elli
// goes up to him, the host shows him the fold of his shirt behind the gallery's post. Then he stands by the
// step and tries it, and looks in at the table and out at the fire. Two things settle it, several steps
// apart: his stool, pulled out for him, or the rail, lifted for him (./yard.ts). Nothing else does.
//
// Pending review: that he takes the bread and stays isn't in the telling.

import { type ArrivalDef, type AwayDef, type BeatDef, type CompanionChange, type HoldsDef, type LevelContext, type MomentDef, type Outcome, type Place, type Scene } from "@vanahalv/level";
import { BY_THE_FIRE, KEEPING, KEEPS_THE_FIRE, waitsAt } from "./cast";
import { CLOSINGS } from "./closings";
import { POOR as HOUSE, SEATS } from "./houses";
import { BY_HIS_PLACE, COALS, FLOOR, HIS_WAY_IN, ROOM, STOOL_OUT, TABLE } from "./room";
import { RAISES } from "../../../made/railWay";
import { beforeIt, by, FENCE, HE_WAITS, near, POOR_DOOR, RAIL, seatAt, STEP, THE_HOST, THEIR_FIRE } from "./way";
import { canLift, EDGE, fromTheStump, isLow, LIFTS } from "./yard";

const YARD = "poor-yard";
const GUESTS_SEAT = seatAt(SEATS.guest);
/** Beside his stool, once she has pulled it out for him. */
const BY_HIS_STOOL = beforeIt(SEATS.guest);
/** Where the bread is held out to him: before his right hand, and his brother stands across from it, on the open side of the table, where he hides neither the guest nor his hand from above. */
const BREAD_AT = { x: GUESTS_SEAT.x + 0.25, z: GUESTS_SEAT.z + 0.3 } as const;
const HE_BRINGS_IT = { x: BREAD_AT.x - 0.26, z: BREAD_AT.z + 0.5, y: FLOOR } as const;
/** The two of them at the guest's end, near enough for their hands to show. */
const AT_HIS_END: AwayDef = { location: ROOM, at: { x: GUESTS_SEAT.x + 0.35, z: GUESTS_SEAT.z + 0.35, y: FLOOR + 0.85 }, distance: 0.25 };
/** From end to end of the table, as he comes along it. */
const ALONG_THE_TABLE: AwayDef = { location: ROOM, at: { ...by(0.2, TABLE.z + 0.4), y: FLOOR + 0.7 }, distance: 0.55 };
/** The host at his end of the table, his half loaf before him. */
const AT_THE_HOSTS_END: AwayDef = { location: ROOM, at: { ...by(HOUSE.host.x - 0.45, HOUSE.host.z + 0.2), y: FLOOR + 0.8 }, distance: 0.3 };
/** The place that nobody has: a full bowl and half a loaf, and the stool under the table. */
const THE_FREE_END: AwayDef = { location: ROOM, at: { ...by(HOUSE.guest.half.x + 0.3, HOUSE.guest.half.z), y: FLOOR + 0.45 }, distance: 0.19 };
const THE_TWO: AwayDef = { location: YARD, at: { x: HE_WAITS.x - 0.2, z: HE_WAITS.z + 0.2, y: 1 }, distance: 0.36 };
/** Side by side with him, near enough for his ear, both with their faces to the open yard. */
const BY_HIS_EAR = { x: HE_WAITS.x - 0.39, z: HE_WAITS.z + 0.39 } as const;
const THE_YARD = { x: HE_WAITS.x + 4, z: HE_WAITS.z + 4 } as const;
/** She has the stool by the sides of its seat, and goes backwards with it. */
const BY_ITS_SEAT: HoldsDef = { object: "guest-stool", elli: { stand: [-0.42, 0], yaw: 90, l: [-0.05, 0.385, -0.165], r: [-0.05, 0.385, 0.165] } };
/** The way in: over the snow before the gallery, the gallery, and inside the door. Nobody goes in while she stands there. */
const THE_WAY_IN = { x: [POOR_DOOR.x - 0.8, STEP.x + 0.8], z: [POOR_DOOR.z - 1.1, STEP.z + 0.5] } as const;
const leavesTheWay = ({ at }: LevelContext): boolean => at === null || at.x < THE_WAY_IN.x[0] || at.x > THE_WAY_IN.x[1] || at.z < THE_WAY_IN.z[0] || at.z > THE_WAY_IN.z[1];
/** Anywhere outside but on the lane. */
const OUT_THERE = { x: [EDGE.west, EDGE.east], z: [EDGE.north, EDGE.south] } as const;
/** What his kin and the rich one cross on their way in and to the window. She steps out of it towards the yard, no further than she has to. */
const BEFORE_THE_STEP = { x: [-3, THE_HOST.x + 0.5], z: [-4.6, -0.2] } as const;
/** Where his kin gather before they go in, one after the other: behind the bench nobody gets past anybody. */
const BY_THE_STEP = { kinsman: { x: STEP.x - 1.45, z: STEP.z + 0.45 }, kinswoman: { x: STEP.x - 2.4, z: STEP.z + 0.75 } } as const;
/** How long before the rail lies in its fork they set off, so that they come to it as it is up. */
const THEY_SET_OFF = 0.9;
/** The first is so far ahead of the second, or in already, that she comes in close behind him and not past him. */
const heGoesFirst = (ctx: LevelContext): boolean => {
  const [he, she] = [ctx.companion("kinsman"), ctx.companion("kinswoman")];
  const toTheDoor = (p: Place) => Math.hypot(p.x - POOR_DOOR.x, p.z - POOR_DOOR.z);
  return he !== null && she !== null && (he.location === ROOM || toTheDoor(he) + 0.7 < toTheDoor(she));
};
/** How near he is as his brother begins to talk: he comes up to him in the picture. */
const COMES_UP = 2.8;
const f = (ctx: LevelContext) => ctx.world.facts;
const IN_THE_HOUSE = { x: [by(-4.7, 0).x, by(4.7, 0).x], z: [by(0, -2.8).z, by(0, 1.3).z] } as const;
/** What the rich one looks at from the yard: the open door. */
const IN_AT_THE_DOOR = { x: POOR_DOOR.x, z: POOR_DOOR.z } as const;
/** What she looks at as they come. */
const OUT_TO_THEM = { x: FENCE, z: 0, y: 1.4 } as const;
/** Where the picture goes as they come, and the rail before the one who lifts it. */
const [AT_THE_RAIL, THE_RAIL] = [{ x: FENCE + 1, z: 0 }, { x: FENCE + RAIL.before, z: LIFTS.lane.z }] as const;

const seated = (seat: (typeof SEATS)["host" | "guest"] | (typeof SEATS)["bench"][number], does?: string): CompanionChange => waitsAt(beforeIt(seat), { sit: seatAt(seat), ...(does ? { does } : {}) });
const HOST_SITS = seated(SEATS.host);
/** The first in goes along behind the bench to its far place, and the second sits down by its end. Between them is room for one more. */
const [FAR, , BY_THE_END] = SEATS.bench;
const GUESTS = ["kinsman", "kinswoman"] as const;
type Guest = (typeof GUESTS)[number];
const SITS_ON = { kinsman: FAR!, kinswoman: BY_THE_END! } as const;
const EATS = { kinsman: "spoon", kinswoman: "spoon" } as const;
const KIN = { kinsman: seated(FAR!, EATS.kinsman), kinswoman: seated(BY_THE_END!, EATS.kinswoman) };
/** Their bowls, which have no spoon in them once they have that in their hands. */
const THEIRS = { kinsman: "at-fourth", kinswoman: "at-second" } as const;
const EATING = { [THEIRS.kinsman]: { state: "eating" }, [THEIRS.kinswoman]: { state: "eating" } } as const;
/** Both of them are in at the door. */
const bothIn = (ctx: LevelContext) => GUESTS.every((id) => ctx.companion(id)?.location === ROOM);

/** Behind the bench, and round its open end, where one goes in there. Nobody gets past anybody in it. */
const BEHIND_THE_BENCH = { x: [by(-0.5, 0).x, by(2.95, 0).x], z: [by(0, -2.8).z, by(0, -1.85).z] } as const;
/** How far along it from the bed she may stand and still leave each of them room to sit down. */
const LEAVES_ROOM = { kinsman: by(-0.19, 0).x, kinswoman: by(0.95, 0).x } as const;
/** Where they wait for her to come out, in file by its open end: clear of her way, and of the corner she goes to. */
const BY_THE_BENCH = { kinsman: by(3.35, -1.25, FLOOR), kinswoman: by(3.5, -0.3, FLOOR) } as const;
const isBehindIt = ({ x, z }: Place): boolean => x > BEHIND_THE_BENCH.x[0] && x < BEHIND_THE_BENCH.x[1] && z > BEHIND_THE_BENCH.z[0] && z < BEHIND_THE_BENCH.z[1];
/** One of them is out of there again, or not in yet: then her way out is clear. */
const isOffHerWay = (ctx: LevelContext, who: Guest): boolean => (ctx.companion(who)?.z ?? 0) > BY_THE_BENCH.kinsman.z - 0.35;
/** Whether one of them is told to go `to` somewhere, and not to stay seated there. */
const goesTo = (ctx: LevelContext, who: Guest, to: { x: number }): boolean => {
  const told = ctx.world.companions?.[who];
  return told?.place?.x === to.x && !told.stays;
};
/** Those of them who are told to wait by the bench, and how they go on from there. */
const waiting = (ctx: LevelContext): Guest[] => GUESTS.filter((who) => goesTo(ctx, who, BY_THE_BENCH[who]));
const goOn = (ctx: LevelContext) => Object.fromEntries(waiting(ctx).map((who) => [who, waitsAt(beforeIt(SITS_ON[who]))]));
/** Those of them who are told to go to their places, `beside` them by so much. */
const goingIn = (ctx: LevelContext, beside: number): Guest[] =>
  GUESTS.filter((who) => goesTo(ctx, who, beforeIt(SITS_ON[who])) && Math.abs(ctx.world.companions![who]!.place!.z - beforeIt(SITS_ON[who]).z - beside) < 1e-3);
/**
 * Whether she stands behind the bench, on its floor, before one of them: whoever is further in goes on. The
 * second waits for as long as the first has to, or the one would stand in the other's way out, and in hers.
 */
const keepsOut = (ctx: LevelContext, who: Guest): boolean => {
  const { at } = ctx;
  if (at === null || !isBehindIt(at) || (at.y ?? 0) > FLOOR + 0.2) return false;
  if (who === "kinswoman" && waiting(ctx).includes("kinsman")) return true;
  const theirs = ctx.companion(who);
  return at.x > LEAVES_ROOM[who] && !(theirs && isBehindIt(theirs) && theirs.x < at.x);
};

/** Between the table and what stands along the front wall, and round its end to the bench: where his kin go in to their places. */
const PAST_THE_TABLE = { x: [by(-1.2, 0).x, by(4.7, 0).x], z: [by(0, -1.2).z, by(0, 0.55).z] } as const;
/** He is by the step, on the gallery or just inside the door. */
const isAtTheDoor = (ctx: LevelContext, who: Guest): boolean => near(ctx, who, STEP, 1.6) || near(ctx, who, POOR_DOOR, 1.2);
/** One of them is on his way in at the door, or right beside her. */
const comesPastHer = (ctx: LevelContext): boolean =>
  ctx.solved("guests-in") && !ctx.solved("confided") && GUESTS.some((who) => !ctx.world.companions?.[who]?.stays && (isAtTheDoor(ctx, who) || near(ctx, who, ctx.at!, 1)));

/** The ground from inside the door out to him, so wide that the nearest way off it for her is in at the door. */
const BEFORE_THE_HOUSE = { x: [POOR_DOOR.x - 3, STEP.x + 3], z: [POOR_DOOR.z - 0.75, STEP.z + 3] } as const;
/** From the door to his stool, and on over the coals, to the hearth and far out before the house, so that she ends by the shutter's wall: not among the coals, nor behind his head, nor out of the house. */
const HIS_WAY = { x: [by(COALS.x - 0.45, 0).x, by(TABLE.right, 0).x], z: [GUESTS_SEAT.z - 1.4, POOR_DOOR.z + 3.5] } as const;
/** He goes to his stool, with her out of his way, and sits down on it. */
const sitsDown = (waits: number): BeatDef[] => [
  { seconds: 0.6, waits, walk: { rich: BY_HIS_STOOL }, elli: { face: { ...by(TABLE.left, TABLE.z), y: 1 }, leaves: HIS_WAY } },
  { seconds: 2.4, sit: { rich: GUESTS_SEAT }, away: AT_HIS_END },
];

/** Under the rail and round it, where they go through: from the stump she needn't get down. */
const THROUGH_IT = { x: [FENCE - 1, FENCE + 2.5], z: [RAIL.pin, 0.6] } as const;
/** The last of them steps through, and the rail rocks in its notch and falls behind him. */
const HE_COMES_LAST: readonly BeatDef[] = [
  { seconds: 1.2, waits: 2.5, walk: { rich: { x: FENCE + 1.3, z: -0.15 } }, camera: AT_THE_RAIL },
  { seconds: 2.7, walk: { rich: HE_WAITS }, objects: { rail: { state: "slipped" } }, camera: AT_THE_RAIL },
];

const moments: MomentDef[] = [
  {
    // The one who shut his door holds the rail for the others.
    id: "they-come",
    beats: [
      { seconds: 0.4, waits: 2, quote: "all-his-kin", walk: { rich: LIFTS.lane }, elli: { face: OUT_TO_THEM }, camera: AT_THE_RAIL },
      // It goes up in his hands, and she steps out of the way in.
      { seconds: RAISES.seconds - THEY_SET_OFF, does: { rich: "raise-rail" }, objects: { rail: { state: "raised" } }, face: { rich: THE_RAIL }, elli: { face: OUT_TO_THEM, leaves: BEFORE_THE_STEP }, camera: AT_THE_RAIL },
      // He holds it there while they go through beside him, one close behind the other, and on to the house.
      { seconds: THEY_SET_OFF, does: { rich: "raise-rail" }, face: { rich: THE_RAIL }, walk: BY_THE_STEP, camera: AT_THE_RAIL },
      { seconds: 1.7, does: { rich: "hold-rail" }, objects: { rail: { state: "high" } }, face: { rich: THE_RAIL }, camera: AT_THE_RAIL },
      { seconds: 1.1, does: { rich: "leave-rail" }, face: { rich: THE_RAIL }, camera: AT_THE_RAIL },
      ...HE_COMES_LAST,
    ],
  },
  {
    // She has laid it up for them herself, and that is an invitation too: his kin first, he behind them.
    id: "they-come-under-it",
    beats: [
      { seconds: 0.4, quote: "all-his-kin", elli: { face: OUT_TO_THEM, leaves: THROUGH_IT } },
      { seconds: 3.2, walk: BY_THE_STEP },
      ...HE_COMES_LAST,
    ],
  },
  {
    id: "out-of-their-way",
    beats: [{ seconds: 0.5, waits: 3.5, elli: { face: { x: STEP.x - 2, z: STEP.z + 0.6, y: 1.2 }, leaves: { x: [HIS_WAY_IN.x[0], STEP.x + 1.2], z: [HIS_WAY_IN.z[0], -0.6] } } }],
  },
  {
    // The two stand by the window. She goes out at the door, and down the step to the yard.
    id: "out-to-the-two",
    beats: [
      { seconds: 0.1, waits: 3, elli: { face: { ...THE_HOST, y: 1.4 }, leaves: { x: IN_THE_HOUSE.x, z: [IN_THE_HOUSE.z[0], POOR_DOOR.z + 0.2] } } },
      { seconds: 0.1, waits: 4, elli: { leaves: { x: IN_THE_HOUSE.x, z: [IN_THE_HOUSE.z[0], THE_WAY_IN.z[1]] } } },
    ],
  },
  {
    // She backs off from the table to the front wall, so that they get by.
    id: "back-to-the-front-wall",
    beats: [{ seconds: 0.3, waits: 3, elli: { face: { ...by(0.4, TABLE.z), y: FLOOR + 1 }, leaves: PAST_THE_TABLE } }],
  },
  {
    // They wait by the end of the bench. She comes out from behind it, and into the corner, past their way in.
    id: "out-from-behind-the-bench",
    beats: [{ seconds: 0.5, waits: 4.5, elli: { face: { ...BY_THE_BENCH.kinsman, y: FLOOR + 1.3 }, leaves: { x: [BEHIND_THE_BENCH.x[0], by(3, 0).x], z: [BEHIND_THE_BENCH.z[0], by(0, -0.9).z] } } }],
  },
  {
    // Out by the window he bends to his ear, and shows him the two corners. Then both are there to see: the free place at the table, and the fire.
    id: "confidence",
    beats: [
      // His kin go on in.
      { seconds: 0.1, walk: { kinsman: beforeIt(FAR!), kinswoman: beforeIt(BY_THE_END!) } },
      // Neither stands before the other, and she before neither.
      { seconds: 0.8, waits: 3, walk: { poor: THE_HOST, rich: HE_WAITS }, elli: { face: { ...HE_WAITS, y: 1.4 }, leaves: { x: [THE_HOST.x - 0.5, HE_WAITS.x + 1.5], z: [HE_WAITS.z - 0.6, THE_HOST.z + 1.5] } }, away: THE_TWO },
      // Under the roof nobody sees how they get to their places: by the time the picture goes in there they have long been eating.
      { seconds: 0.4, waits: 0.6, walk: { poor: BY_HIS_EAR }, face: { rich: THE_YARD }, vanish: ["kinsman", "kinswoman"] },
      { seconds: 2.5, does: { poor: "whisper", ...EATS }, face: { poor: THE_YARD, rich: THE_YARD }, enter: { kinsman: beforeIt(FAR!), kinswoman: beforeIt(BY_THE_END!) }, sit: { kinsman: seatAt(FAR!), kinswoman: seatAt(BY_THE_END!) }, objects: EATING },
      { seconds: 0.4, waits: 0.6, walk: { poor: THE_HOST }, face: { rich: THE_HOST } },
      { seconds: 2.7, does: { poor: "show-fold" }, face: { poor: HE_WAITS, rich: THE_HOST } },
      // In at the door he looks, and out along the lane.
      { seconds: 0.7, face: { rich: IN_AT_THE_DOOR, poor: IN_AT_THE_DOOR } },
      { seconds: 2, away: THE_FREE_END },
      { seconds: 2, away: THEIR_FIRE, objects: { "travellers-fire": { state: "burning" } }, enter: { tall: BY_THE_FIRE.tall, bent: BY_THE_FIRE.bent }, does: KEEPING.does, face: { ...KEEPING.face, rich: { x: FENCE, z: 0 } } },
      { seconds: 4.2, away: THE_TWO, quote: "the-same", does: { rich: "try-fold" }, face: { rich: { x: FENCE, z: 0 } } },
    ],
  },
  {
    // Out from under the table's end it comes, her hands on its seat.
    id: "a-place-for-him",
    beats: [
      { seconds: 0.2, waits: 4, holds: BY_ITS_SEAT },
      { seconds: 0.95 },
      { seconds: 1.5, glides: { "guest-stool": { to: STOOL_OUT } } },
      { seconds: 0.6, holds: null },
    ],
  },
  {
    // By his stool he lets go of his shirt, and sits.
    id: "his-stool",
    beats: [{ seconds: 0.1, waits: 2, elli: { leaves: { x: [BY_HIS_PLACE.x - 0.45, BY_HIS_PLACE.x + 0.45], z: [BY_HIS_PLACE.z - 0.45, BY_HIS_PLACE.z + 0.45] } } }, ...sitsDown(3)],
  },
  {
    // She stands in the door and looks out for him. She backs in before him, and he comes after her.
    id: "his-stool-past-her",
    beats: [{ seconds: 0.6, waits: 4, elli: { face: { x: HE_WAITS.x, z: HE_WAITS.z + 2, y: 1.2 }, leaves: BEFORE_THE_HOUSE } }, ...sitsDown(8)],
  },
  {
    // His brother tears a piece off his half, and comes round the table with it. He sets the bowl down, and takes it from his hand.
    id: "the-bread",
    beats: [
      { seconds: 1.3, does: { poor: "tear-bread" }, away: AT_THE_HOSTS_END },
      { seconds: 1.3, does: { poor: "tear-bread" }, objects: { "host-bread": { state: "torn" } } },
      { seconds: 0.64, walk: { poor: HE_BRINGS_IT }, does: { rich: "bowl-up", poor: "bring-bread" }, away: ALONG_THE_TABLE },
      { seconds: 2, waits: 4.5, walk: { poor: HE_BRINGS_IT }, does: { rich: "bowl-up", poor: "bring-bread" }, objects: { "at-guest": { state: "brought" } } },
      { seconds: 0.8, does: { rich: "bowl-down", poor: "bring-bread" }, face: { poor: BREAD_AT }, away: AT_HIS_END },
      { seconds: 0.8, does: { rich: "bowl-down", poor: "bring-bread" }, objects: { "at-guest": { state: "full" } }, face: { poor: BREAD_AT } },
      { seconds: 1.3, does: { rich: "take-bread", poor: "give-bread" }, face: { poor: BREAD_AT } },
      { seconds: 1.3, does: { rich: "take-bread", poor: "watch" }, face: { poor: GUESTS_SEAT } },
      { seconds: 2.5, does: { rich: "take-bread", poor: "watch" }, face: { poor: GUESTS_SEAT } },
    ],
  },
];

/**
 * Where she is, from the new house on, for the hints and for what she may put down: neither is asked where
 * she stands, and what stirs out by the rail is lost on somebody at the table. By the rail begins and ends with some ground between,
 * so that walking to and fro there doesn't start the hint over.
 */
export type Whereabouts = "in" | "yard" | "rail";
const whereabouts: ArrivalDef[] = (
  [
    { id: "she-is-in-the-house", to: "in", from: ["yard", "rail"], area: { x: [by(-4.7, 0).x, by(4.7, 0).x], z: [by(0, -2.8).z, by(0, 1.2).z] } },
    { id: "she-is-out-of-the-house", to: "yard", from: ["in"], area: { x: [FENCE + 4, 8], z: [POOR_DOOR.z + 0.5, 9] } },
    { id: "she-is-by-the-rail", to: "rail", from: ["in", "yard"], area: { x: [-16.2, FENCE + 4], z: [-14, 9] } },
    { id: "she-is-back-from-the-rail", to: "yard", from: ["rail"], area: { x: [FENCE + 6, 8], z: [-14, 9] } },
  ] as const satisfies readonly { id: string; to: Whereabouts; from: readonly Whereabouts[]; area: ArrivalDef["area"] }[]
).map(({ id, to, from, area }) => ({ id, area, again: true, active: (ctx) => from.some((w) => w === f(ctx).where), act: () => ({ facts: { where: to } }) }));

/** They are asked in, by her hand from the step or by the rail laid up for them, and come. */
const asksThemIn = (stage: "they-come" | "they-come-under-it", where: Whereabouts, checkpoint: string): Outcome => ({
  stage,
  // What stands there has had time to cool, but for the place that is still free.
  objects: { rail: { state: "slipped" }, "at-host": { state: "full" }, "at-third": { state: "full" } },
  companions: { kinsman: waitsAt(BY_THE_STEP.kinsman), kinswoman: waitsAt(BY_THE_STEP.kinswoman), rich: waitsAt(HE_WAITS), poor: waitsAt(THE_HOST) },
  facts: { where, "he-is-in": true },
  solve: "guests-in",
  checkpoint,
});
const HE_SITS = { companions: { rich: seated(SEATS.guest) }, facts: { "he-sits": true } } as const;
/** One of his kin can't get in at the door for her, who stands in the way. */
const waitsForHer = (ctx: LevelContext): boolean =>
  ctx.solved("guests-in") && !ctx.solved("confided") && !bothIn(ctx) && (near(ctx, "kinsman", BY_THE_STEP.kinsman, 0.6) || near(ctx, "kinswoman", BY_THE_STEP.kinswoman, 0.6));
/** One of them comes in just now, or can't get on for her. */
const meetsHer = (ctx: LevelContext): boolean => ctx.solved("guests-in") && !ctx.solved("confided") && GUESTS.some((who) => isAtTheDoor(ctx, who));
/** Both of them are in and past the door, and the host is out there with his brother: they talk once she is out in the yard, and then he comes in. In the room she is in his way right by the door only. */
const waitsOutside = (ctx: LevelContext): boolean =>
  ctx.solved("guests-in") && !ctx.solved("confided") && bothIn(ctx) && !meetsHer(ctx) && near(ctx, "poor", THE_HOST, 2) && (ctx.at!.location === YARD || ctx.at!.x < POOR_DOOR.x + 0.8);
const arrivals: ArrivalDef[] = [
  { id: "she-laid-it-up-for-them", area: OUT_THERE, active: (ctx) => ctx.at?.location === YARD && ctx.solved("enough") && !ctx.solved("guests-in") && !isLow(ctx), act: () => asksThemIn("they-come-under-it", "rail", "by-the-stump") },
  // She sees after a moment that they wait for her, and steps aside.
  { id: "she-lets-them-by", area: THE_WAY_IN, after: 1.5, again: true, active: waitsForHer, act: () => ({ stage: "out-of-their-way" }) },
  // So she does where they meet at the door, she on her way out and they in. On her own way in before them she is through by then.
  { id: "she-goes-back-in-for-them", area: THE_WAY_IN, after: 4, again: true, active: meetsHer, act: () => ({ stage: "out-of-their-way" }) },
  // From the door to the yard she needs less than that on foot. If she stays there for longer she is in the host's way, and goes on out to the two.
  { id: "she-goes-out-to-them", area: THE_WAY_IN, after: 5, again: true, active: waitsOutside, act: () => ({ stage: "out-to-the-two" }) },
  // In the middle between the table and the shelf there is no room to get by her on either side. She makes some as they come in, unless she only runs through.
  { id: "she-lets-them-past-the-table", area: PAST_THE_TABLE, after: 2.5, active: comesPastHer, act: () => ({ stage: "back-to-the-front-wall" }) },
  {
    id: "the-first-goes-in",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !ctx.solved("confided") && near(ctx, "kinsman", BY_THE_STEP.kinsman, 1.4) && leavesTheWay(ctx),
    act: () => ({ companions: { kinsman: waitsAt(beforeIt(FAR!)) } }),
  },
  {
    id: "the-second-goes-in",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.world.arrived?.includes("the-first-goes-in") === true && !ctx.solved("confided") && near(ctx, "kinswoman", BY_THE_STEP.kinswoman, 1.4) && heGoesFirst(ctx) && leavesTheWay(ctx),
    act: () => ({ companions: { kinswoman: waitsAt(beforeIt(BY_THE_END!)) } }),
  },
  // Behind the bench each sits down to a full bowl.
  ...GUESTS.map((who): ArrivalDef => ({
    id: `${who}-sits`,
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !ctx.solved("confided") && near(ctx, who, beforeIt(SITS_ON[who]), 0.4),
    act: () => ({ companions: { [who]: KIN[who] }, objects: { [THEIRS[who]]: { state: "eating" } } }),
  })),
  // With her behind it they stop by its end, or go back to it if she got in there just before them.
  ...GUESTS.map((who): ArrivalDef => ({
    id: `${who}-waits-by-the-bench`,
    area: IN_THE_HOUSE,
    again: true,
    active: (ctx) => !ctx.solved("confided") && goesTo(ctx, who, beforeIt(SITS_ON[who])) && keepsOut(ctx, who),
    act: () => ({ companions: { [who]: waitsAt(BY_THE_BENCH[who]) } }),
  })),
  // She sees after a moment that they wait for her, and comes out.
  {
    id: "she-comes-out-for-them",
    area: IN_THE_HOUSE,
    after: 1,
    again: true,
    active: (ctx) => !ctx.solved("confided") && waiting(ctx).some((who) => keepsOut(ctx, who) && near(ctx, who, BY_THE_BENCH[who], 0.3)) && waiting(ctx).every((who) => isOffHerWay(ctx, who)),
    act: (ctx) => ({ stage: "out-from-behind-the-bench", companions: goOn(ctx) }),
  },
  // One who got stuck between her and the furniture has given up, though there is a way round her. If they don't sit after the time it takes to walk in, they are sent on to a finger's breadth beside their places, and later to the places themselves: each time they try again.
  ...([["they-try-again", 14, 0, 0.01], ["they-try-once-more", 8, 0.01, 0]] as const).map(([id, after, from, to]): ArrivalDef => ({
    id,
    area: { x: [-16.2, 8], z: [-14, 9] },
    after,
    again: true,
    active: (ctx) => !ctx.solved("confided") && goingIn(ctx, from).length > 0,
    act: (ctx) => ({ companions: Object.fromEntries(goingIn(ctx, from).map((who) => [who, waitsAt({ ...beforeIt(SITS_ON[who]), z: beforeIt(SITS_ON[who]).z + to })])) }),
  })),
  // Or she has come out by herself.
  {
    id: "they-go-in-behind-it",
    area: { x: [-16.2, 8], z: [-14, 9] },
    again: true,
    active: (ctx) => !ctx.solved("confided") && waiting(ctx).length > 0 && !waiting(ctx).some((who) => keepsOut(ctx, who)),
    act: (ctx) => ({ companions: goOn(ctx) }),
  },
  {
    id: "the-confidence",
    // Wherever she is out there, beside him against the wall too, or far off: the picture goes to them by itself. Only on the porch or the step she would stand in the host's way in.
    area: OUT_THERE,
    active: (ctx) => ctx.at?.location === YARD && leavesTheWay(ctx) && f(ctx)["he-is-in"] === true && !ctx.solved("confided") && bothIn(ctx) && near(ctx, "poor", THE_HOST, 2) && near(ctx, "rich", HE_WAITS, COMES_UP),
    act: () => ({
      stage: "confidence",
      companions: {
        ...KIN,
        poor: HOST_SITS,
        rich: waitsAt(HE_WAITS, { does: "try-fold" }),
        tall: waitsAt(BY_THE_FIRE.tall, KEEPS_THE_FIRE.tall),
        bent: waitsAt(BY_THE_FIRE.bent, KEEPS_THE_FIRE.bent),
      },
      // The fire is there to see all the while, and so is his place, with its steam.
      objects: { "travellers-fire": { state: "burning" }, ...EATING },
      solve: "confided",
      checkpoint: "on-the-step",
    }),
  },
  // He sees his stool standing out, and comes in to it. Over the sill he is as good as there: she may stand in his way, and steps out of it.
  {
    id: "he-comes-to-the-table",
    area: IN_THE_HOUSE,
    active: (ctx) => f(ctx).chosen === "the-stool" && !f(ctx)["he-sits"] && ctx.companion("rich")?.location === ROOM,
    act: () => ({ stage: "his-stool", ...HE_SITS }),
  },
  // Outside he waits for as long as she stands in his way, as she may to see whether he comes. So it goes on by itself, and where he has got by her too.
  {
    id: "he-comes-past-her",
    area: THE_WAY_IN,
    after: 3,
    active: (ctx) => f(ctx).chosen === "the-stool" && !f(ctx)["he-sits"] && (ctx.companion("rich")?.location === ROOM || near(ctx, "rich", STEP, 3)),
    act: () => ({ stage: "his-stool-past-her", ...HE_SITS }),
  },
  { id: "the-bread-goes-round", area: IN_THE_HOUSE, active: (ctx) => f(ctx)["he-sits"] === true, act: () => ({ stage: "the-bread", objects: { "host-bread": { state: "torn" }, "at-guest": { state: "full" } }, end: "shared-table" }) },
  ...whereabouts,
];

export const feastScene: Scene = {
  text: {
    beckon: ["Beckon them in", "Viipa nad sisse"],
    "pull-stool": ["Pull out his stool", "Tõmba talle järi välja"],
    "ending-shared-table": CLOSINGS["shared-table"],
  },
  facts: { "he-is-in": null, "he-sits": null, where: null },
  encounters: [
    { id: "guests-in", area: { x: [-14, 8], z: [-8, 9] } },
    { id: "confided", area: { x: [-6, 4], z: [-8, 4] } },
  ],
  interactions: [
    {
      id: "beckon",
      target: { place: { location: YARD, x: POOR_DOOR.x + 0.3, z: STEP.z + 0.3, y: 0.6 } },
      prompt: "beckon",
      reach: 2.6,
      gesture: "beckon",
      // They wait beyond the rail.
      calls: OUT_TO_THEM,
      offered: (ctx) => ctx.solved("enough") && !ctx.solved("guests-in") && ctx.world.carrying === null,
      act: () => asksThemIn("they-come", "yard", "on-the-step"),
    },
    { id: "lift-the-rail-for-them", prompt: "lift-rail", ...fromTheStump, offered: (ctx) => canLift(ctx) && ctx.solved("enough") && !ctx.solved("guests-in"), act: () => ({ objects: { rail: { state: "high" } } }) },
    {
      id: "pull-out-the-stool",
      target: { place: { location: ROOM, ...by(TABLE.left - 0.05, TABLE.z + 0.28, FLOOR + 0.45) } },
      prompt: "pull-stool",
      reach: 1.6,
      consequential: true,
      offered: (ctx) => ctx.solved("confided") && f(ctx).chosen === null && ctx.world.carrying === null,
      act: () => ({ stage: "a-place-for-him", objects: { "guest-stool": { place: { location: ROOM, ...STOOL_OUT } } }, companions: { rich: waitsAt(BY_HIS_STOOL) }, facts: { chosen: "the-stool" } }),
    },
  ],
  arrivals,
  moments,
  endings: [{ id: "shared-table", text: "ending-shared-table" }],
};
