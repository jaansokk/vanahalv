// Inside the poor brother's house, where the level begins and where the coals do as they are asked. It is
// one long house. At first a partition shuts off all but the end by the door. Once the shutter fits, the
// cracks close, the partition sinks into the floor and the table runs out over new boards. The hearth, the
// sill and the bowl with the chip stay where they are.
//
// The bowls: she carries them to the coals one after another, or the whole nest at once. He takes each to
// its place as it fills. Five places are enough.

import { openDoors, placeBook, placeBuilding, placeMade, without, type ArrivalDef, type BeatDef, type InteractionDef, type LevelContext, type MomentDef, type ObjectBox, type ObjectDef, type Outcome, type Scene } from "@vanahalv/level";
import { AWAY, comesTo, FOLLOWS, his, waitsAt } from "./cast";
import { thing } from "./standin";
import { by, near, POOR } from "./way";

export const ROOM = "poor-room";
export const FLOOR = 0.45;
const inRoom = (x: number, z: number, y = FLOOR) => ({ location: ROOM, ...by(x, z, y) });

// ---- Where things stand, from the middle of the house.

export const HEARTH = { x: -2.55, z: -2.3 } as const;
/** Before the hearth, where he tips them out. */
export const COALS = { x: -2.35, z: -0.95 } as const;
export const SHUTTER = { x: -4.72, z: 0.35, y: FLOOR + 0.72 } as const;
const BED = { x: -4.1, z: -1.75 } as const;
/** The table grows to the right from its left end, which stays. */
export const TABLE = { left: -1.15, z: -0.75, short: 0.8, long: 3.4, low: 0.5, high: 0.62 } as const;
const top = (x: number, z: number, high: number = TABLE.high) => by(TABLE.left + x, TABLE.z + z, FLOOR + high);
/** The five places: the guest's by the door end, the host's at the far end, and three along the bench behind. */
export const PLACES = { host: { x: TABLE.long - 0.3, z: 0 }, second: { x: 2.35, z: -0.16 }, third: { x: 1.6, z: -0.16 }, fourth: { x: 0.95, z: -0.16 }, guest: { x: 0.3, z: 0 } } as const;
export const STOOLS = {
  host: { ...by(TABLE.left + TABLE.long + 0.52, TABLE.z), y: FLOOR },
  tucked: { ...by(TABLE.left + 0.12, TABLE.z), y: FLOOR },
  out: { ...by(TABLE.left - 0.52, TABLE.z), y: FLOOR },
} as const;
export const BENCH = { x: TABLE.left + 1.75, z: TABLE.z - 0.68 } as const;
/** Along the table, well away from the stool. */
const BOOK_AFTER = top(1.95, 0.2);
export const SHELF = { x: 3.95, z: 0.55 } as const;
/** Where he stands: by the coals, to one side of them and out of her way, and by the hearth. */
const BY_THE_COALS = by(COALS.x + 0.95, COALS.z + 0.75, FLOOR);
const BY_THE_HEARTH = by(HEARTH.x + 0.75, HEARTH.z + 0.85, FLOOR);
export const BY_HIS_PLACE = by(TABLE.left + TABLE.long + 0.52, TABLE.z + 0.75, FLOOR);

/** The loaf in the middle of the table, and where its halves go. */
const LOAF = top(1.7, 0.18);
const HALVES = { "host-bread": top(PLACES.host.x - 0.02, 0.24), "guest-bread": top(PLACES.guest.x, 0.24) } as const;
const f = (ctx: LevelContext) => ctx.world.facts;

// ---- The house.

const placed = placeBuilding("heritage_farmhouse", {
  id: "poor-house",
  at: POOR,
  yaw: 0,
  outside: "poor-yard",
  rooms: { room: { id: ROOM, name: ROOM, view: "iso", distance: 0.75 } },
  doors: { entrance: { id: "poor-door", name: "poor-door" } },
});
const shell = without(placed.shapes, "stand-in-bench");

const small = (made: string, id: string, at: { x: number; z: number; y?: number }, state: string, boxes: ObjectBox[], more: Partial<ObjectDef> = {}): ObjectDef =>
  thing(made, { id, name: id, location: ROOM, at, state, solidIn: [], ...(more.hiddenIn ? { hiddenIn: more.hiddenIn } : {}) }, boxes, more);
const bowlBoxes = (n: number, full: string[]): ObjectBox[] => [
  ...Array.from({ length: n }, (_, i): ObjectBox => ({ at: [0, 0.05 + i * 0.05, 0], size: [0.24, 0.08, 0.24], colour: i % 2 ? "#a98c62" : "#94784f" })),
  { at: [0, 0.1, 0], size: [0.18, 0.03, 0.18], colour: "#efe3c0", in: full },
];

const objects: ObjectDef[] = [
  ...placed.objects,
  thing("poor-room", { id: "room", name: ROOM, location: ROOM, at: { ...by(0, 0), y: FLOOR }, yaw: 0, state: "old", solidIn: ["old"] }, [
    { at: [-0.35, 0.95, -0.75], size: [0.1, 1.9, 4.2], colour: "#6d614f", in: ["old"] },
    { at: [2.3, 0.01, -0.75], size: [4.9, 0.02, 4.2], colour: "#b59a70", in: ["new"] },
  ]),
  placeMade("open-hearth", { id: "hearth", name: "hearth", location: ROOM, at: { ...by(HEARTH.x, HEARTH.z), y: FLOOR }, state: "stick" }).object,
  thing("loose-shutter", { id: "shutter", name: "shutter", location: ROOM, at: by(SHUTTER.x, SHUTTER.z, SHUTTER.y), yaw: 90, state: "ajar", solidIn: [] }, [
    { at: [0, 0.3, 0.06], size: [0.6, 0.6, 0.04], colour: "#8a7a62", in: ["shut"] },
    { at: [0.1, 0.3, 0.12], size: [0.6, 0.6, 0.04], colour: "#8a7a62", in: ["ajar"] },
    { at: [0.32, 0.3, 0.32], size: [0.05, 0.6, 0.6], colour: "#8a7a62", in: ["swung"] },
    { at: [0, 0.3, 0.02], size: [0.5, 0.5, 0.02], colour: "#4d6d9a", glow: "#38557e", in: ["ajar", "swung"] },
  ]),
  placeMade("plain-bed", { id: "bed", name: "bed", location: ROOM, at: { ...by(BED.x, BED.z), y: FLOOR }, yaw: 0 }).object,
  thing("long-table", { id: "table", name: "table", location: ROOM, at: { ...by(TABLE.left, TABLE.z), y: FLOOR }, yaw: 0, state: "short", solidIn: ["short", "long"] }, [
    { at: [0.4, TABLE.low - 0.03, 0], size: [TABLE.short, 0.06, 0.6], colour: "#84725a", in: ["short"] },
    { at: [TABLE.long / 2, TABLE.high - 0.03, 0], size: [TABLE.long, 0.06, 0.72], colour: "#b89b70", in: ["long"] },
  ]),
  thing("feast-bench", { id: "bench", name: "bench", location: ROOM, at: { ...by(BENCH.x, BENCH.z), y: FLOOR }, yaw: 0, state: "none", hiddenIn: ["none"], solidIn: ["rest"] }, [{ at: [0, 0.4, 0], size: [2.2, 0.08, 0.32], colour: "#a88c64" }]),
  { ...placeMade("plain-stool", { id: "host-stool", name: "stool", location: ROOM, at: STOOLS.host, state: "none", hiddenIn: ["none"], solidIn: ["rest"] }).object },
  { ...placeMade("plain-stool", { id: "guest-stool", name: "stool", location: ROOM, at: STOOLS.tucked, state: "none", hiddenIn: ["none"], solidIn: ["rest"] }).object },
  thing("low-shelf", { id: "shelf", name: "shelf", location: ROOM, at: { ...by(SHELF.x, SHELF.z), y: FLOOR }, yaw: 0, state: "none", hiddenIn: ["none"], solidIn: ["rest"] }, [{ at: [0, 0.47, 0], size: [0.9, 0.06, 0.4], colour: "#a88c64" }, { at: [0.4, 0.23, 0], size: [0.06, 0.46, 0.4], colour: "#a88c64" }]),
  thing("coals-scattered", { id: "coals", name: "coals", location: ROOM, at: { ...by(COALS.x, COALS.z), y: FLOOR }, state: "none", hiddenIn: ["none"], solidIn: [] }, [
    { at: [0, 0.03, 0], size: [0.9, 0.05, 0.9], colour: "#2a2624", in: ["cold", "one-red"] },
    { at: [0, 0.03, 0], size: [0.9, 0.05, 0.9], colour: "#ff6a2a", glow: "#e2561c", in: ["glowing"] },
    { at: [0.2, 0.06, 0.1], size: [0.1, 0.06, 0.1], colour: "#ff6a2a", glow: "#ff6a2a", in: ["one-red"] },
  ]),
  // The bowl with the chip, the top one of the nest, and the three below it.
  // Until the new house it only stands there: she turns it over, and doesn't take it.
  small("chipped-bowl", "old-bowl", top(0.3, 0.05, TABLE.low), "empty", bowlBoxes(1, []), { hiddenIn: ["none"] }),
  small("chipped-bowl", "bowl", top(0.3, 0.05), "none", bowlBoxes(1, ["full"]), { carry: true, hiddenIn: ["none"] }),
  small("clean-bowl", "top-bowl", by(SHELF.x - 0.1, SHELF.z, FLOOR + 0.56), "none", bowlBoxes(1, ["full"]), { carry: true, hiddenIn: ["none"] }),
  small("bowl-stack", "nest", by(SHELF.x - 0.1, SHELF.z, FLOOR + 0.5), "none", [...bowlBoxes(3, []), { at: [0.02, 0.2, 0], size: [0.24, 0.08, 0.24], colour: "#a98c62", in: ["four"] }], { carry: true, hiddenIn: ["none", "set-out"] }),
  ...(["second", "third", "fourth", "guest"] as const).map((p) => small("clean-bowl", `at-${p}`, top(PLACES[p].x, PLACES[p].z), "none", bowlBoxes(1, ["full"]), { hiddenIn: ["none"] })),
  small("bread-loaf", "bread", LOAF, "none", [], { carry: undefined, hiddenIn: ["none", "split"] }),
  small("bread-half", "host-bread", { ...LOAF, x: LOAF.x + 0.062 }, "none", [], { carry: undefined, hiddenIn: ["none"] }),
  small("bread-half", "guest-bread", { ...LOAF, x: LOAF.x - 0.062 }, "none", [], { carry: undefined, hiddenIn: ["none"], yaw: 180 }),
];
const book = placeBook({ id: "book", name: "book", location: ROOM, at: top(0.6, -0.08, TABLE.low), yaw: 10, passages: ["two-brothers", "until-christmas"], read: (ctx) => (ctx.solved("woken") ? {} : { stage: "he-wakes", companions: { poor: waitsAt(BY_THE_HEARTH, { does: his("poor", "warm-hands") }) }, solve: "woken", checkpoint: "he-is-awake" }) });

// ---- The bowls.

const LOADS = ["bowl", "top-bowl", "nest"] as const;
type Load = (typeof LOADS)[number];
const loadOf = (ctx: LevelContext): Load | null => LOADS.find((id) => ctx.world.carrying === id) ?? null;
/** How many of the four places beside his own are laid, one after the next along the table. */
const laid = (ctx: LevelContext) => (f(ctx).laid as number | null) ?? 0;
const NEXT = ["second", "third", "fourth", "guest"] as const;

const COALS_AT = { ...by(COALS.x, COALS.z), y: FLOOR + 0.1 } as const;
const HOT: BeatDef = { seconds: 1.8, objects: { coals: { state: "glowing" } }, elli: { face: COALS_AT, leaves: { x: [by(COALS.x - 0.5, 0).x, by(COALS.x + 0.5, 0).x], z: [by(0, COALS.z - 0.5).z, by(0, COALS.z + 0.5).z] } } };
/** He covers the last red one with his hand. */
const ENOUGH: BeatDef[] = [
  { seconds: 0.9, elli: { face: LOAF }, objects: { bread: { state: "split" }, "host-bread": { state: "half" }, "guest-bread": { state: "half" }, coals: { state: "one-red" } } },
  { seconds: 1.6, waits: 2, walk: { poor: BY_THE_COALS }, objects: { "host-bread": { state: "half", at: HALVES["host-bread"] }, "guest-bread": { state: "half", at: HALVES["guest-bread"] } } },
  { seconds: 4.2, quote: "now-enough", does: { poor: his("poor", "palm-down") }, face: { poor: COALS_AT }, elli: { face: COALS_AT } },
];
/** What comes of a load set among the coals: `many` places laid after the first `from`. */
const fills = (from: number, many: number): MomentDef => ({
  id: `fills-${from}-${many}`,
  beats: [HOT, { seconds: 2.4, waits: 2, walk: { poor: by(TABLE.left + 1.4, TABLE.z + 0.75, FLOOR) }, objects: seen(NEXT.slice(from, from + many)) }, { seconds: 1.4, walk: { poor: BY_THE_COALS } }],
});
const seen = (places: readonly string[]) => Object.fromEntries(places.map((p) => [`at-${p}`, { state: "full" }]));
const GUESTS = {
  rich: comesTo({ x: -13.3, z: 0.35 }),
  kinsman: comesTo({ x: -14.4, z: -0.5 }),
  kinswoman: comesTo({ x: -14.9, z: 0.6 }),
};
/** Each load fills as many places as it has bowls, in whatever order they come. */
const setDown = (ctx: LevelContext): Outcome => {
  const load = loadOf(ctx);
  if (!load) return {};
  const rest: Outcome = { companions: { poor: waitsAt(BY_THE_COALS) }, checkpoint: "in-the-new-room" };
  if (load === "bowl") return { ...rest, stage: "his-own", objects: { bowl: { state: "full", place: { location: ROOM, ...top(PLACES.host.x, PLACES.host.z) } } }, solve: "first-bowl" };
  const from = laid(ctx);
  const many = load === "top-bowl" ? 1 : ctx.world.objects.nest!.state === "four" ? 4 : 3;
  return { ...rest, stage: `fills-${from}-${many}`, objects: { [load]: { state: load === "nest" ? "set-out" : "none", place: "gone" }, ...seen(NEXT.slice(from, from + many)) }, facts: { laid: from + many } };
};

// ---- What happens.

const moments: MomentDef[] = [
  {
    id: "he-wakes",
    beats: [
      { seconds: 2.4, does: { poor: his("poor", "wake-up", "sit") }, elli: { face: { ...by(BED.x, BED.z), y: 1 } } },
      // Behind the table, so that his face shows.
      { seconds: 1.6, waits: 3, walk: { poor: by(TABLE.left + 0.2, TABLE.z - 0.65, FLOOR) }, elli: { face: top(0.3, 0.05), leaves: { x: [by(TABLE.left - 0.25, 0).x, by(TABLE.left + 0.65, 0).x], z: [by(0, TABLE.z - 1.15).z, by(0, TABLE.z - 0.35).z] } } },
      { seconds: 2.6, does: { poor: his("poor", "turn-bowl") }, face: { poor: top(0.3, 0.05) } },
      { seconds: 1.4, waits: 2, walk: { poor: BY_THE_HEARTH } },
    ],
  },
  { id: "he-stirs", beats: [{ seconds: 1.6, elli: { face: { ...by(BED.x, BED.z), y: 0.8 } } }] },
  {
    // A little grey ash lifts and settles. He warms his hands all the same.
    id: "no-fire",
    beats: [{ seconds: 3.2, does: { poor: his("poor", "warm-hands") }, face: { poor: by(HEARTH.x, HEARTH.z) }, elli: { face: { ...by(HEARTH.x, HEARTH.z), y: 0.6 } } }],
  },
  {
    // It swings in, and far up the lane two windows are lit.
    id: "it-swings",
    beats: [
      { seconds: 0.9, objects: { shutter: { state: "swung" } }, elli: { face: by(SHUTTER.x, SHUTTER.z, 1.4) } },
      { seconds: 3.2, objects: { shutter: { state: "swung" } }, away: { location: "lane", at: { x: -26.5, z: 0, y: 1.8 }, distance: 1.25 } },
      { seconds: 0.9, away: null, objects: { shutter: { state: "ajar" } } },
    ],
  },
  {
    id: "coals-tipped-out",
    beats: [
      { seconds: 1, waits: 4, walk: { poor: BY_THE_COALS }, elli: { face: COALS_AT, leaves: { x: [by(COALS.x - 0.6, 0).x, by(COALS.x + 1.4, 0).x], z: [by(0, COALS.z - 0.6).z, by(0, COALS.z + 1.2).z] } } },
      { seconds: 2, does: { poor: his("poor", "tip-out") }, face: { poor: COALS_AT }, objects: { shirt: { state: "spilt" }, coals: { state: "rolling-in" } } },
      { seconds: 1.4, objects: { coals: { state: "cold" } }, face: { poor: COALS_AT } },
      { seconds: 4.2, quote: "what-trick", does: { poor: his("poor", "palm-down") }, face: { poor: COALS_AT } },
    ],
  },
  {
    // He asks, and it catches from end to end. This time he has to draw his hands back.
    id: "it-catches",
    beats: [
      { seconds: 1.2, waits: 3, walk: { poor: BY_THE_HEARTH }, elli: { face: { ...by(HEARTH.x, HEARTH.z), y: 0.6 }, leaves: { x: [BY_THE_HEARTH.x - 0.4, BY_THE_HEARTH.x + 0.5], z: [BY_THE_HEARTH.z - 0.5, BY_THE_HEARTH.z + 0.5] } } },
      { seconds: 4.4, quote: "light-a-fire", objects: { hearth: { state: "lit" }, coals: { state: "glowing" } }, does: { poor: his("poor", "warm-hands") }, face: { poor: by(HEARTH.x, HEARTH.z) } },
      { seconds: 2.2, objects: { shutter: { state: "swung" } }, does: { poor: his("poor", "draw-back") }, face: { poor: by(HEARTH.x, HEARTH.z) } },
    ],
  },
  {
    // The shutter fits. Then the cracks close, one by one, and the partition goes down into the floor.
    id: "a-new-house",
    beats: [
      { seconds: 0.8, objects: { shutter: { state: "shut" } }, elli: { face: { ...by(-0.4, 0), y: 1.4 }, leaves: { x: [by(-1.6, 0).x, by(4, 0).x], z: [by(0, -1.6).z, by(0, 0.2).z] } }, waits: 2 },
      { seconds: 5.4, quote: "make-me-a-house", objects: { room: { state: "new" } }, elli: { face: { ...by(0.6, -0.6), y: 1 } }, camera: by(1, -0.6) },
      { seconds: 2.8, objects: { table: { state: "long" }, bench: { state: "rest" }, "host-stool": { state: "rest" }, "guest-stool": { state: "rest" }, shelf: { state: "rest" }, nest: { state: "three" }, "top-bowl": { state: "empty" }, bread: { state: "whole" }, "old-bowl": { state: "none" }, bowl: { state: "empty" }, book: { state: "closed", at: BOOK_AFTER } }, camera: by(1, -0.6) },
      { seconds: 2.4, waits: 2, walk: { poor: by(TABLE.left - 0.4, TABLE.z + 0.55, FLOOR) } },
      { seconds: 2, does: { poor: his("poor", "offer-bowl") }, face: { poor: COALS_AT } },
    ],
  },
  {
    // The one with the chip is his. A curl of steam comes over the rim. He takes it to his place, tastes it, and gets up again.
    id: "his-own",
    beats: [
      { ...HOT, objects: { coals: { state: "glowing" }, bowl: { state: "steaming", at: COALS_AT } } },
      { seconds: 2.2, waits: 3, walk: { poor: BY_HIS_PLACE }, objects: { bowl: { state: "full", at: top(PLACES.host.x, PLACES.host.z) } } },
      { seconds: 2.4, face: { poor: top(PLACES.host.x, PLACES.host.z) }, elli: { face: { ...BY_HIS_PLACE, y: 1.2 } } },
      { seconds: 2, waits: 2, walk: { poor: BY_THE_COALS } },
    ],
  },
  // The top one alone, before or after the other three, or all four at once.
  ...([[0, 1], [3, 1], [0, 3], [1, 3], [0, 4]] as const).map(([from, many]) => fills(from, many)),
  { id: "it-is-enough", beats: ENOUGH },
];

const arrivals: ArrivalDef[] = [
  {
    id: "they-go-out",
    area: { x: [-4.8, 4.8], z: [-7.9, 9] },
    active: (ctx) => ctx.solved("woken") && !ctx.solved("door-open") && ctx.world.objects["poor-door"]!.state === "open",
    act: () => ({ companions: { poor: FOLLOWS }, solve: "door-open", checkpoint: "at-the-door" }),
  },
  // All five places are laid.
  {
    id: "all-five",
    area: { x: [by(-4.7, 0).x, by(4.7, 0).x], z: [by(0, -2.8).z, by(0, 2.8).z] },
    active: (ctx) => ctx.solved("first-bowl") && laid(ctx) === NEXT.length && !ctx.solved("enough"),
    act: () => ({
      stage: "it-is-enough",
      objects: { coals: { state: "one-red" }, bread: { state: "split" }, "host-bread": { state: "half", place: { location: ROOM, ...HALVES["host-bread"] } }, "guest-bread": { state: "half", place: { location: ROOM, ...HALVES["guest-bread"] } } },
      companions: { poor: waitsAt(BY_THE_COALS), ...GUESTS },
      solve: "enough",
      checkpoint: "in-the-new-room",
    }),
  },
  {
    id: "home-with-the-fire",
    area: { x: [by(-4.7, 0).x, by(-0.5, 0).x], z: [by(0, -2.8).z, by(0, 1.2).z] },
    active: (ctx) => ctx.solved("rail-home") && !ctx.solved("coals-down") && ctx.companion("poor")?.location === ROOM,
    act: () => ({ stage: "coals-tipped-out", objects: { shirt: { state: "spilt" }, coals: { state: "cold" }, "ash-fire": { state: "out" } }, companions: { poor: waitsAt(BY_THE_COALS), tall: AWAY, bent: AWAY }, solve: "coals-down", checkpoint: "in-the-room" }),
  },
];

const newRoom = (ctx: LevelContext) => ctx.solved("new-house");
const at = (ctx: LevelContext, id: string, x: number) => {
  const { place } = ctx.world.objects[id]!;
  return typeof place === "object" && Math.abs(place.x - by(x, 0).x) < 0.02;
};
const nestOnShelf = (ctx: LevelContext) => newRoom(ctx) && ctx.world.objects.nest!.state === "three" && at(ctx, "nest", SHELF.x - 0.1);
/** The nest from below, with the top one still on it, if it is. */
const takeAll = (ctx: LevelContext): Outcome => (at(ctx, "top-bowl", SHELF.x - 0.1) ? { objects: { nest: { place: "carried", state: "four" }, "top-bowl": { state: "none", place: "gone" } } } : { objects: { nest: { place: "carried" } } });

const doors = openDoors(placed, "open-door");
export const roomScene: Scene = {
  text: {
    [ROOM]: ["The poor brother’s house", "Vaese venna maja"],
    "poor-door": ["the door", "uks"],
    "open-door": ["Open the door", "Ava uks"],
    book: ["the book", "raamat"],
    hearth: ["the hearth", "kolle"],
    shutter: ["the shutter", "aknaluuk"],
    bed: ["the bed", "voodi"],
    table: ["the table", "laud"],
    bench: ["the bench", "pink"],
    stool: ["the stool", "järi"],
    shelf: ["the shelf", "riiul"],
    coals: ["the coals", "söed"],
    bowl: ["the bowl", "kauss"],
    "old-bowl": ["the bowl", "kauss"],
    "top-bowl": ["the top bowl", "pealmine kauss"],
    nest: ["the bowls", "kausid"],
    "at-second": ["the bowl", "kauss"],
    "at-third": ["the bowl", "kauss"],
    "at-fourth": ["the bowl", "kauss"],
    "at-guest": ["the bowl", "kauss"],
    bread: ["the bread", "leib"],
    "host-bread": ["the bread", "leib"],
    "guest-bread": ["the bread", "leib"],
    "light-stick": ["Light the stick", "Süüta pulk"],
    "try-shutter": ["Push the shutter to", "Lükka luuk kinni"],
    "turn-bowl": ["Turn the bowl over", "Pööra kauss ümber"],
    "take-top": ["Take the top bowl", "Võta pealmine kauss"],
    "take-all": ["Take them all", "Võta kõik"],
    "into-coals": ["Set it among the coals", "Pane söte sekka"],
    "eat-bread": ["Tear off some bread", "Murra leiba"],
  },
  facts: { laid: null, "bowl-turned": null },
  locations: placed.locations,
  turns: placed.turns,
  sources: [
    { id: "evening-through-the-shutter", object: "shutter", at: by(SHUTTER.x + 0.6, SHUTTER.z, 1.5), colour: "#7fa4d8", strength: 3.2, reach: 6, states: { ajar: 0.8, shut: 0 } },
    { id: "hearth-light", object: "hearth", at: by(HEARTH.x, HEARTH.z + 0.5, 1.1), colour: "#ff9a4a", strength: 7, reach: 9, states: { cold: 0, stick: 0 }, rises: 4 },
    { id: "coals-light", object: "coals", at: by(COALS.x, COALS.z, 0.8), colour: "#ff6a2a", strength: 4, reach: 4, states: { none: 0, cold: 0, "one-red": 0.12 } },
    { id: "new-room-light", object: "room", at: by(2.2, 0.2, 2), colour: "#ffb469", strength: 5, reach: 7, states: { old: 0 }, rises: 5 },
  ],
  buildings: placed.buildings,
  shapes: shell,
  objects: [...objects, book.object],
  books: [book.book],
  encounters: [
    { id: "woken" },
    { id: "door-open" },
    { id: "coals-down" },
    { id: "fire-lit" },
    { id: "new-house" },
    { id: "first-bowl" },
    { id: "enough" },
  ].map((e) => ({ ...e, area: { x: [-4.8, 4.8] as const, z: [-7.9, -3.6] as const } })),
  interactions: [
    // She won't leave him asleep. A door only opens, so what comes of that is an arrival's (`they-go-out`).
    ...doors.map((d): InteractionDef => ({ ...d, offered: (ctx) => ctx.solved("woken") && (d.offered?.(ctx) ?? true) })),
    { id: "try-the-door", target: { place: inRoom(-2.0, 1.3, FLOOR + 0.7) }, prompt: "open-door", offered: (ctx) => !ctx.solved("woken"), act: () => ({ stage: "he-stirs" }) },
    {
      id: "light-the-stick",
      target: { object: "hearth" },
      prompt: "light-stick",
      reach: 1.6,
      offered: (ctx) => ctx.world.objects.hearth!.state === "stick" && ctx.world.carrying === null && (!ctx.solved("door-open") || ctx.solved("coals-down")),
      act: (ctx) => (ctx.solved("coals-down") ? { stage: "it-catches", objects: { hearth: { state: "lit" }, coals: { state: "glowing" }, shutter: { state: "swung" } }, companions: { poor: waitsAt(BY_THE_HEARTH) }, solve: "fire-lit", checkpoint: "in-the-room" } : { stage: "no-fire" }),
    },
    {
      id: "push-the-shutter",
      target: { place: inRoom(SHUTTER.x + 0.1, SHUTTER.z, SHUTTER.y + 0.3) },
      prompt: "try-shutter",
      reach: 1.4,
      offered: (ctx) => ctx.world.carrying === null && !newRoom(ctx),
      act: (ctx) =>
        ctx.solved("fire-lit")
          ? { stage: "a-new-house", objects: { shutter: { state: "shut" }, room: { state: "new" }, table: { state: "long" }, bench: { state: "rest" }, "host-stool": { state: "rest" }, "guest-stool": { state: "rest" }, shelf: { state: "rest" }, nest: { state: "three" }, "top-bowl": { state: "empty" }, bread: { state: "whole" }, "old-bowl": { state: "none" }, bowl: { state: "empty" }, book: { place: { location: ROOM, ...BOOK_AFTER } } }, companions: { poor: waitsAt(BY_THE_COALS) }, solve: "new-house", checkpoint: "in-the-new-room" }
          : { stage: "it-swings" },
    },
    { id: "turn-the-bowl", target: { object: "old-bowl" }, prompt: "turn-bowl", offered: (ctx) => ctx.solved("woken") && !newRoom(ctx), act: (ctx) => ({ facts: { "bowl-turned": f(ctx)["bowl-turned"] !== true } }) },
    // From before the shelf the top one, and from its open end the whole lot.
    { id: "take-the-top-one", target: { place: inRoom(SHELF.x - 0.1, SHELF.z + 0.32, FLOOR + 0.66) }, prompt: "take-top", offered: (ctx) => ctx.world.carrying === null && ctx.world.objects["top-bowl"]!.state === "empty" && at(ctx, "top-bowl", SHELF.x - 0.1), act: () => ({ objects: { "top-bowl": { place: "carried" } } }) },
    { id: "take-them-all", target: { object: "nest" }, prompt: "take-all", offered: (ctx) => ctx.world.carrying === null && nestOnShelf(ctx), act: takeAll },
    {
      id: "set-among-the-coals",
      target: { place: inRoom(COALS.x, COALS.z, FLOOR + 0.05) },
      prompt: "into-coals",
      reach: 1.6,
      offered: (ctx) => newRoom(ctx) && loadOf(ctx) !== null && near(ctx, "poor", by(COALS.x, COALS.z), 4.5),
      act: setDown,
    },
    { id: "eat-the-bread", target: { object: "host-bread" }, prompt: "eat-bread", gesture: "eat", offered: (ctx) => ctx.solved("enough") && ctx.world.carrying === null, act: () => ({}) },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "at-the-start", location: ROOM, at: by(-2.0, 0.3, FLOOR), yaw: 200 },
    { id: "he-is-awake", location: ROOM, at: by(-1.75, 0.25, FLOOR), yaw: 200 },
    { id: "at-the-door", location: ROOM, at: by(-1.75, 0.3, FLOOR), yaw: 0 },
    { id: "in-the-room", location: ROOM, at: by(-3.3, 0.2, FLOOR), yaw: 140 },
    { id: "in-the-new-room", location: ROOM, at: by(-3.3, 0.3, FLOOR), yaw: 130 },
  ],
};
