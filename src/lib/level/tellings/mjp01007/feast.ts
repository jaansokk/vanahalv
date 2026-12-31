// The feast, and the choice. The guests come in under the rail that the rich brother holds up. When Elli
// goes up to him, the host shows him the fold of his shirt behind the gallery's post. Then he stands by the
// step and tries it, and looks in at the table and out at the fire. Two things settle it, several steps
// apart: his stool, pulled out for him, or the rail, lifted for him (./yard.ts). Nothing else does.
//
// Pending review: that he takes the bread and stays isn't in the telling.

import { type ArrivalDef, type CompanionChange, type LevelContext, type MomentDef, type Scene, type SeatDef } from "@vanahalv/level";
import { BY_THE_FIRE, his, waitsAt } from "./cast";
import { BENCH, BY_HIS_PLACE, FLOOR, PLACES, ROOM, STOOLS, TABLE } from "./room";
import { ASH, by, FENCE, near, POOR_DOOR, STEP } from "./way";
import { AT_THE_RAIL } from "./yard";

const YARD = "poor-yard";
const seatOf = ({ x, z, y }: { x: number; z: number; y: number }, yaw: number, ahead: number): SeatDef => ({ x: x + ahead * Math.sin((yaw * Math.PI) / 180), z: z + ahead * Math.cos((yaw * Math.PI) / 180), y: y + 0.42, yaw });
const HOSTS_SEAT = seatOf(STOOLS.host, 270, 0.16);
const GUESTS_SEAT = seatOf(STOOLS.out, 90, 0.16);
const onBench = (x: number): SeatDef => ({ ...by(TABLE.left + x, BENCH.z + 0.14), y: FLOOR + 0.42, yaw: 0 });
const SECOND = onBench(PLACES.second.x);
const THIRD = onBench(PLACES.third.x);
/** Where each stands before sitting down on the bench: in the narrow way between it and the table's far side they come from its end. */
const BY_THE_BENCH = { kinsman: by(TABLE.left + PLACES.second.x, BENCH.z + 0.42, FLOOR), kinswoman: by(TABLE.left + PLACES.third.x, BENCH.z + 0.42, FLOOR) } as const;

/** Where the rich brother waits for her, to one side of the way in, and where the host comes out to him behind the post. */
export const HE_WAITS = { x: STEP.x + 1.15, z: STEP.z + 0.75 } as const;
const THE_HOST = { x: STEP.x + 0.55, z: STEP.z + 0.6 } as const;
const f = (ctx: LevelContext) => ctx.world.facts;
const THE_ASH = { x: ASH.x - 1, z: 0, y: 1.2 } as const;

const seated = (at: { x: number; z: number }, sit: SeatDef, does?: string): CompanionChange => waitsAt(at, { sit, ...(does ? { does } : {}) });
const HOST_SITS = seated(BY_HIS_PLACE, HOSTS_SEAT);
const KIN = { kinsman: seated(BY_THE_BENCH.kinsman, SECOND, his("kinsman", "spoon", "sit")), kinswoman: seated(BY_THE_BENCH.kinswoman, THIRD, his("kinswoman", "spoon", "sit")) };

const moments: MomentDef[] = [
  {
    // The one who shut his door holds the rail for the others.
    id: "they-come",
    beats: [
      { seconds: 1.6, quote: "all-his-kin", elli: { face: { x: FENCE, z: 0, y: 1.4 }, leaves: { x: [-3, -0.6], z: [-4.6, -1.1] } }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 2, waits: 2, walk: { rich: AT_THE_RAIL.lane }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 1.6, does: { rich: his("rich", "raise-rail") }, objects: { rail: { state: "high" } }, face: { rich: { x: FENCE, z: 1.1 } }, camera: { x: FENCE + 1, z: 0 } },
      { seconds: 3.4, does: { rich: his("rich", "hold-rail") }, walk: { kinsman: { x: FENCE + 3, z: -0.4 }, kinswoman: { x: FENCE + 1.8, z: -0.1 } }, face: { rich: { x: FENCE, z: 1.1 } }, camera: { x: FENCE + 2, z: 0 } },
    ],
  },
  {
    // Behind the post he bends to his ear, and shows him the two corners. The fire is there again.
    id: "confidence",
    beats: [
      { seconds: 0.8, waits: 6, walk: { poor: THE_HOST, kinsman: BY_THE_BENCH.kinsman, kinswoman: BY_THE_BENCH.kinswoman }, elli: { face: { ...HE_WAITS, y: 1.4 }, leaves: { x: [STEP.x - 0.4, HE_WAITS.x + 0.5], z: [STEP.z - 0.5, HE_WAITS.z + 0.4] } } },
      { seconds: 2.2, does: { poor: his("poor", "whisper") }, face: { poor: HE_WAITS, rich: THE_HOST } },
      { seconds: 2.4, does: { poor: his("poor", "show-fold") }, face: { poor: HE_WAITS, rich: THE_HOST } },
      { seconds: 2.4, away: { location: "lane", at: THE_ASH, distance: 0.8 }, objects: { "ash-fire": { state: "burning" } }, enter: { tall: BY_THE_FIRE.tall, bent: BY_THE_FIRE.bent } },
      { seconds: 4.2, away: null, quote: "the-same", does: { rich: his("rich", "try-fold") }, face: { rich: { x: FENCE, z: 0 } }, walk: { poor: BY_HIS_PLACE } },
    ],
  },
  {
    // He lets go of his shirt and sits. His brother comes round the table with bread, and holds it out.
    id: "his-stool",
    beats: [
      { seconds: 0.8, objects: { "guest-stool": { state: "rest", at: STOOLS.out } }, elli: { face: { ...by(TABLE.left, TABLE.z), y: 1 }, leaves: { x: [by(TABLE.left - 0.95, 0).x, by(TABLE.left, 0).x], z: [by(0, TABLE.z - 0.5).z, by(0, TABLE.z + 1).z] } } },
      { seconds: 2, waits: 3, walk: { rich: by(TABLE.left - 0.35, TABLE.z + 0.6, FLOOR) } },
      { seconds: 2, sit: { rich: GUESTS_SEAT } },
      { seconds: 1.8, sit: { rich: GUESTS_SEAT }, does: { rich: his("rich", "bowl-up", "sit"), poor: his("poor", "tear-bread") } },
      { seconds: 2, waits: 2.5, walk: { poor: by(TABLE.left + 0.35, TABLE.z + 0.75, FLOOR) } },
      { seconds: 2.4, does: { poor: his("poor", "give-bread"), rich: his("rich", "bowl-down", "sit") }, face: { poor: by(TABLE.left - 0.3, TABLE.z) } },
      { seconds: 3.4, does: { poor: his("poor", "give-bread"), rich: his("rich", "take-bread", "sit") }, face: { poor: by(TABLE.left - 0.3, TABLE.z) } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  // Once they are past him he comes in under it himself, and it falls behind him.
  {
    id: "he-comes-in-after-them",
    area: { x: [-16.2, 8], z: [-14, 9] },
    active: (ctx) => ctx.solved("guests-in") && !f(ctx)["he-is-in"] && near(ctx, "rich", HE_WAITS, 0.6),
    act: () => ({ objects: { rail: { state: "low-marked" } }, facts: { "he-is-in": true }, checkpoint: "on-the-step" }),
  },
  {
    id: "the-confidence",
    area: { x: [HE_WAITS.x - 2.6, HE_WAITS.x + 2.2], z: [-3.6, HE_WAITS.z + 2.4] },
    active: (ctx) => f(ctx)["he-is-in"] === true && !ctx.solved("confided") && ctx.companion("kinsman")?.location === ROOM && ctx.companion("kinswoman")?.location === ROOM,
    act: () => ({
      stage: "confidence",
      companions: {
        ...KIN,
        poor: HOST_SITS,
        rich: waitsAt(HE_WAITS, { does: his("rich", "try-fold") }),
        tall: waitsAt(BY_THE_FIRE.tall),
        bent: waitsAt(BY_THE_FIRE.bent, { does: his("bent", "warm-hands") }),
      },
      objects: { "ash-fire": { state: "burning" } },
      solve: "confided",
      checkpoint: "on-the-step",
    }),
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
      offered: (ctx) => ctx.solved("enough") && !ctx.solved("guests-in") && ctx.world.carrying === null,
      act: () => ({
        stage: "they-come",
        objects: { rail: { state: "high" } },
        companions: { kinsman: waitsAt(BY_THE_BENCH.kinsman), kinswoman: waitsAt(BY_THE_BENCH.kinswoman), rich: waitsAt(HE_WAITS), poor: waitsAt(BY_HIS_PLACE) },
        solve: "guests-in",
        checkpoint: "on-the-step",
      }),
    },
    {
      id: "pull-out-the-stool",
      target: { object: "guest-stool" },
      prompt: "pull-stool",
      reach: 1.2,
      consequential: true,
      offered: (ctx) => ctx.solved("confided") && !ctx.solved("rail-for-him") && f(ctx).chosen !== "the-rail" && ctx.world.carrying === null,
      act: () => ({ stage: "his-stool", objects: { "guest-stool": { place: { location: ROOM, ...STOOLS.out } } }, facts: { chosen: "the-stool" }, end: "shared-table" }),
    },
  ],
  arrivals,
  moments,
  endings: [{ id: "shared-table", text: "ending-shared-table" }],
};
