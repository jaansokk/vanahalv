// The feast, and the choice. The guests come in under the rail that the rich brother holds up. When Elli
// goes up to him, the host shows him the fold of his shirt behind the gallery's post. Then he stands by the
// step and tries it, and looks in at the table and out at the fire. Two things settle it, several steps
// apart: his stool, pulled out for him, or the rail, lifted for him (./yard.ts). Nothing else does.
//
// Pending review: that he takes the bread and stays isn't in the telling.

import { type ArrivalDef, type AwayDef, type CompanionChange, type LevelContext, type MomentDef, type Scene } from "@vanahalv/level";
import { BY_THE_FIRE, waitsAt } from "./cast";
import { SEATS } from "./houses";
import { BY_HIS_PLACE, FLOOR, ROOM, STOOL_OUT, TABLE } from "./room";
import { ASH, beforeIt, by, FENCE, near, POOR_DOOR, seatAt, STEP } from "./way";
import { LIFTS } from "./yard";

const YARD = "poor-yard";
const GUESTS_SEAT = seatAt(SEATS.guest);
/** Beside his stool, once she has pulled it out for him. */
const BY_HIS_STOOL = beforeIt(SEATS.guest);
/** Where the bread is held out to him: before his right hand, and his brother stands across from it, on the open side of the table, where he hides neither the guest nor his hand from above. */
const BREAD_AT = { x: GUESTS_SEAT.x + 0.25, z: GUESTS_SEAT.z + 0.3 } as const;
const HE_BRINGS_IT = { x: BREAD_AT.x - 0.26, z: BREAD_AT.z + 0.5, y: FLOOR } as const;
const AT_HIS_END: AwayDef = { location: ROOM, at: { x: GUESTS_SEAT.x + 0.7, z: GUESTS_SEAT.z + 0.4, y: FLOOR + 0.75 }, distance: 0.45 };
/** Where the rich brother waits for her, to one side of the way in, and where the host comes out to him behind the post. */
// In the light of the first window, side by side as they are seen from above.
export const HE_WAITS = { x: STEP.x + 2.36, z: STEP.z + 0.24 } as const;
const THE_HOST = { x: HE_WAITS.x - 0.44, z: HE_WAITS.z + 0.44 } as const;
const THE_TWO: AwayDef = { location: YARD, at: { x: HE_WAITS.x - 0.2, z: HE_WAITS.z + 0.2, y: 1 }, distance: 0.5 };
/** Where his kin gather before they go in, one after the other: behind the bench nobody gets past anybody. */
const BY_THE_STEP = { kinsman: { x: STEP.x - 1.45, z: STEP.z + 0.45 }, kinswoman: { x: STEP.x - 2.4, z: STEP.z + 0.75 } } as const;
/** Whether he is past the front of the table, or behind it already. */
const roundTheTable = (his: { x: number; z: number } | null): boolean => his !== null && his.z < POOR_DOOR.z && (his.x > by(0.4, 0).x || his.z < by(0, -2).z);
const f = (ctx: LevelContext) => ctx.world.facts;
const THE_ASH = { x: ASH.x - 1, z: 0, y: 1.2 } as const;

const seated = (seat: (typeof SEATS)["host" | "guest"] | (typeof SEATS)["bench"][number], does?: string): CompanionChange => waitsAt(beforeIt(seat), { sit: seatAt(seat), ...(does ? { does } : {}) });
const HOST_SITS = seated(SEATS.host);
/** The first in goes along behind the bench to its far place, and the second sits down by its end. Between them is room for one more. They sit down while Elli is outdoors. */
const [FAR, , BY_THE_END] = SEATS.bench;
const KIN = { kinsman: seated(FAR!, "spoon"), kinswoman: seated(BY_THE_END!, "spoon") };

const moments: MomentDef[] = [
  {
    // The one who shut his door holds the rail for the others.
    id: "they-come",
    beats: [
      { seconds: 1.6, waits: 3, quote: "all-his-kin", elli: { face: { x: FENCE, z: 0, y: 1.4 }, leaves: { x: [-3, THE_HOST.x + 0.5], z: [-4.6, THE_HOST.z + 0.5] } }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 2, waits: 2, walk: { rich: LIFTS.lane }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 0.8, does: { rich: "raise-rail" }, face: { rich: { x: FENCE + 0.14, z: LIFTS.lane.z } }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 1.8, does: { rich: "raise-rail" }, objects: { rail: { state: "high" } }, face: { rich: { x: FENCE + 0.14, z: LIFTS.lane.z } }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 1.8, waits: 4.5, does: { rich: "hold-rail" }, walk: { kinsman: { x: FENCE + 3, z: -0.05 }, kinswoman: { x: FENCE + 1.8, z: 0 } }, face: { rich: { x: FENCE + 0.14, z: LIFTS.lane.z } }, camera: { x: FENCE + 2, z: 0 } },
    ],
  },
  {
    // Behind the post he bends to his ear, and shows him the two corners. The fire is there again.
    id: "confidence",
    beats: [
      // Neither stands before the other, and she before neither.
      { seconds: 0.8, waits: 3, walk: { poor: THE_HOST, rich: HE_WAITS }, elli: { face: { ...HE_WAITS, y: 1.4 }, leaves: { x: [THE_HOST.x - 0.5, HE_WAITS.x + 1.5], z: [HE_WAITS.z - 0.6, THE_HOST.z + 1.5] } }, away: THE_TWO },
      { seconds: 2.2, does: { poor: "whisper" }, face: { poor: HE_WAITS, rich: THE_HOST } },
      { seconds: 2.4, does: { poor: "show-fold" }, face: { poor: HE_WAITS, rich: THE_HOST } },
      { seconds: 2.4, away: { location: "lane", at: THE_ASH, distance: 0.8 }, objects: { "ash-fire": { state: "burning" } }, enter: { tall: BY_THE_FIRE.tall, bent: BY_THE_FIRE.bent } },
      { seconds: 4.2, away: THE_TWO, quote: "the-same", does: { rich: "try-fold" }, face: { rich: { x: FENCE, z: 0 } } },
    ],
  },
  // Out from under the table's end it comes, and she leaves him the way to it from the door.
  { id: "a-place-for-him", beats: [{ seconds: 0.3, waits: 2, elli: { face: { ...STOOL_OUT, y: FLOOR + 0.4 }, leaves: { x: [BY_HIS_STOOL.x - 0.5, by(TABLE.left + 0.4, 0).x], z: [STOOL_OUT.z - 0.3, POOR_DOOR.z + 0.2] } } }, { seconds: 1.1, glides: { "guest-stool": { to: STOOL_OUT } } }] },
  {
    // By his stool he lets go of his shirt, and sits. His brother comes round the table with bread, and holds it out.
    id: "his-stool",
    beats: [
      { seconds: 0.1, waits: 2, elli: { leaves: { x: [BY_HIS_PLACE.x - 0.45, BY_HIS_PLACE.x + 0.45], z: [BY_HIS_PLACE.z - 0.45, BY_HIS_PLACE.z + 0.45] } } },
      { seconds: 0.6, waits: 3, walk: { rich: BY_HIS_STOOL }, elli: { face: { ...by(TABLE.left, TABLE.z), y: 1 }, leaves: { x: [POOR_DOOR.x - 0.75, GUESTS_SEAT.x + 2.4], z: [GUESTS_SEAT.z - 0.4, POOR_DOOR.z + 0.2] } } },
      { seconds: 2, sit: { rich: GUESTS_SEAT }, walk: { poor: BY_HIS_PLACE }, away: AT_HIS_END },
      { seconds: 2.2, does: { rich: "bowl-up", poor: "tear-bread" }, face: { poor: GUESTS_SEAT }, objects: { "at-guest": { state: "none" }, "host-bread": { state: "torn" } } },
      { seconds: 1.6, waits: 3, walk: { poor: HE_BRINGS_IT } },
      { seconds: 1.6, does: { poor: "give-bread", rich: "bowl-down" }, face: { poor: BREAD_AT } },
      { seconds: 3.4, does: { poor: "give-bread", rich: "take-bread" }, objects: { "at-guest": { state: "full" } }, face: { poor: BREAD_AT } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  // The host comes out after her, to greet them.
  { id: "the-host-comes-out", area: { x: [-14, 8], z: [-3.2, 9] }, active: (ctx) => ctx.solved("enough") && !ctx.solved("guests-in"), act: () => ({ companions: { poor: waitsAt(THE_HOST) } }) },
  // Once they are past him he comes in under it himself, and it falls behind the last of them.
  {
    id: "he-comes-in-after-them",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !f(ctx)["he-is-in"] && (ctx.companion("rich")?.x ?? -99) > FENCE + 1.1 && (["kinsman", "kinswoman"] as const).every((id) => (ctx.companion(id)?.x ?? 0) > FENCE + 0.8),
    act: () => ({ objects: { rail: { state: "low-marked" } }, facts: { "he-is-in": true }, checkpoint: "on-the-step" }),
  },
  {
    id: "the-first-goes-in",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !ctx.solved("confided") && near(ctx, "kinsman", BY_THE_STEP.kinsman, 1.4),
    act: () => ({ companions: { kinsman: waitsAt(beforeIt(FAR!)) } }),
  },
  {
    id: "the-second-goes-in",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !ctx.solved("confided") && near(ctx, "kinswoman", BY_THE_STEP.kinswoman, 1.4) && roundTheTable(ctx.companion("kinsman")),
    act: () => ({ companions: { kinswoman: waitsAt(beforeIt(BY_THE_END!)) } }),
  },
  {
    id: "the-confidence",
    area: { x: [HE_WAITS.x - 2.6, HE_WAITS.x + 2.2], z: [-3.6, HE_WAITS.z + 2.4] },
    active: (ctx) => f(ctx)["he-is-in"] === true && !ctx.solved("confided") && ctx.companion("kinsman")?.location === ROOM && ctx.companion("kinswoman")?.location === ROOM && near(ctx, "poor", THE_HOST, 2) && near(ctx, "rich", HE_WAITS, 1.6),
    act: () => ({
      stage: "confidence",
      companions: {
        ...KIN,
        poor: HOST_SITS,
        rich: waitsAt(HE_WAITS, { does: "try-fold" }),
        tall: waitsAt(BY_THE_FIRE.tall),
        bent: waitsAt(BY_THE_FIRE.bent, { does: "warm-hands" }),
      },
      objects: { "ash-fire": { state: "burning" } },
      solve: "confided",
      checkpoint: "on-the-step",
    }),
  },
  // He sees his stool standing out, and comes in to it. Over the sill he is as good as there: she may stand in his way, and steps out of it.
  {
    id: "he-comes-to-the-table",
    area: { x: [by(-4.7, 0).x, by(4.7, 0).x], z: [by(0, -2.8).z, by(0, 1.3).z] },
    active: (ctx) => f(ctx).chosen === "the-stool" && ctx.companion("rich")?.location === ROOM,
    act: () => ({ stage: "his-stool", end: "shared-table" }),
  },
];

export const feastScene: Scene = {
  text: {
    beckon: ["Beckon them in", "Viipa nad sisse"],
    "pull-stool": ["Pull out his stool", "Tõmba talle järi välja"],
    "ending-shared-table": ["The end", "Lõpp"],
  },
  facts: { "he-is-in": null },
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
      offered: (ctx) => ctx.solved("enough") && !ctx.solved("guests-in") && ctx.world.carrying === null,
      act: () => ({
        stage: "they-come",
        objects: { rail: { state: "high" } },
        companions: { kinsman: waitsAt(BY_THE_STEP.kinsman), kinswoman: waitsAt(BY_THE_STEP.kinswoman), rich: waitsAt(HE_WAITS), poor: waitsAt(THE_HOST) },
        solve: "guests-in",
        checkpoint: "on-the-step",
      }),
    },
    {
      id: "pull-out-the-stool",
      target: { place: { location: ROOM, ...by(TABLE.left - 0.05, TABLE.z + 0.28, FLOOR + 0.45) } },
      prompt: "pull-stool",
      reach: 1.2,
      consequential: true,
      offered: (ctx) => ctx.solved("confided") && f(ctx).chosen === null && ctx.world.carrying === null,
      act: () => ({ stage: "a-place-for-him", objects: { "guest-stool": { place: { location: ROOM, ...STOOL_OUT } } }, companions: { rich: waitsAt(BY_HIS_STOOL) }, facts: { chosen: "the-stool" } }),
    },
  ],
  arrivals,
  moments,
  endings: [{ id: "shared-table", text: "ending-shared-table" }],
};
