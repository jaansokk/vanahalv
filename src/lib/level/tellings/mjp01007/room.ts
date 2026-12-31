// Inside the poor brother's house, where the level begins and where the coals do as they are asked. It is
// one long house (./houses.ts). At first a partition shuts off all but the end by the door. Once the
// shutter fits, the cracks close, the partition goes down into the floor and the table runs out over new
// boards. The hearth, the shutter and the bowl with the chip stay where they are.
//
// The bowls: she carries them to the coals one after another, or the whole nest at once. He takes each to
// its place as it fills. Five places are enough.

import { openDoors, placeBook, placeMade, type ArrivalDef, type BeatDef, type InteractionDef, type LevelContext, type MomentDef, type ObjectDef, type Outcome, type Scene } from "@vanahalv/level";
import { AWAY, comesTo, FOLLOWS, waitsAt } from "./cast";
import { BOWLS, MENDED, MENDING, POOR as HOUSE, poorRoomPlan, SEATS } from "./houses";
import { beforeIt, by, near, POOR, POOR_DOOR } from "./way";

export const ROOM = "poor-room";
export const FLOOR = POOR_DOOR.floor;
const inRoom = (x: number, z: number, y: number = FLOOR) => ({ location: ROOM, ...by(x, z, y) });

// ---- Where things stand, from the middle of the house.

export const { hearth: HEARTH, coals: COALS, shelf: SHELF } = HOUSE;
export const SHUTTER = { ...HOUSE.shutter, y: FLOOR + 1.15 } as const;
export const TABLE = { left: HOUSE.tableFrom, right: HOUSE.tableTo.long, z: HOUSE.table.z, high: HOUSE.tableHigh } as const;
const top = (x: number, z: number) => by(x, z, FLOOR + TABLE.high);
/** Where the bowls stand. The guest's place is at the end by the door, the host's at the far one, and three are along the bench behind, from the far end on. */
export const PLACES = { guest: BOWLS[0], fourth: BOWLS[1], third: BOWLS[2], second: BOWLS[3], host: BOWLS[4] } as const;
export const STOOL_OUT = by(HOUSE.guest.out.x, HOUSE.guest.out.z, FLOOR);
export const BY_HIS_PLACE = beforeIt(SEATS.host);
/** The bowl with the chip and the book, on the end of the table that is always there. Once the table is long, the book goes along to its middle, well away from the stool. */
const OLD_BOWL = top(-1.12, -0.95);
const BOOK = top(-0.7, -0.98);
const BOOK_AFTER = top(0.95, -0.8);
/** Where he stands: at the table's end, by the coals, close enough to lay his hand among them, and at the hearth, beside whoever lights it. */
const AT_THE_END = by(TABLE.left - 0.36, TABLE.z, FLOOR);
const BY_THE_COALS = by(COALS.x + 0.52, COALS.z - 0.35, FLOOR);
const BY_THE_HEARTH = by(HEARTH.x + 0.38, HEARTH.z + 0.84, FLOOR);
/** The nest on the shelf, three high without the top one, which stands on them. */
const NEST = by(SHELF.x - 0.1, SHELF.z, FLOOR + 0.5);
const TOP_BOWL = { ...NEST, y: FLOOR + 0.602 } as const;

/** The loaf in the middle of the table, and where its halves go. */
const LOAF = top(0.4, -0.76);
const HALVES = { "host-bread": top(PLACES.host.x - 0.02, TABLE.z + 0.2), "guest-bread": top(PLACES.guest.x + 0.32, TABLE.z + 0.12) } as const;
const f = (ctx: LevelContext) => ctx.world.facts;

// ---- The house.

const placed = poorRoomPlan({ id: "poor-house", at: POOR, room: ROOM, outside: "poor-yard", door: "poor-door", names: { room: ROOM, light: "windows", shutter: "shutter", hearth: "hearth", bed: "bed", table: "table", bench: "bench", guest: "stool", host: "stool", shelf: "shelf" } });

const small = (made: string, id: string, at: { x: number; z: number; y?: number }, state: string, hiddenIn: readonly string[], more: { carry?: true; yaw?: number } = {}): ObjectDef => {
  const { object } = placeMade(made, { id, name: id, location: ROOM, at, state, hiddenIn, ...(more.yaw ? { yaw: more.yaw } : {}) });
  const { carry: _, hands: __, ...rest } = object;
  // Only what she may take is hers to take.
  return more.carry ? object : rest;
};

const objects: ObjectDef[] = [
  ...placed.objects,
  { ...small("coals-scattered", "coals", by(COALS.x, COALS.z, FLOOR), "none", ["none"]), solidIn: [] },
  // The bowl with the chip, the top one of the nest, and the three below it.
  // Until the new house it only stands there: she turns it over, and doesn't take it.
  small("chipped-bowl", "old-bowl", OLD_BOWL, "empty", ["none"]),
  small("chipped-bowl", "bowl", OLD_BOWL, "none", ["none"], { carry: true }),
  // Once he has set it down at his place, it stays there.
  small("chipped-bowl", "at-host", top(PLACES.host.x, PLACES.host.z), "none", ["none"]),
  small("clean-bowl", "top-bowl", TOP_BOWL, "none", ["none"], { carry: true }),
  small("bowl-stack", "nest", NEST, "none", ["none", "set-out"], { carry: true }),
  ...(["second", "third", "fourth", "guest"] as const).map((p) => small("clean-bowl", `at-${p}`, top(PLACES[p].x, PLACES[p].z), "none", ["none"])),
  small("bread-loaf", "bread", LOAF, "none", ["none", "split"]),
  small("bread-half", "host-bread", { ...LOAF, x: LOAF.x + 0.062 }, "none", ["none"]),
  small("bread-half", "guest-bread", { ...LOAF, x: LOAF.x - 0.062 }, "none", ["none"], { yaw: 180 }),
];
const book = placeBook({ id: "book", name: "book", location: ROOM, at: BOOK, yaw: 10, passages: ["two-brothers", "until-christmas"], read: (ctx) => (ctx.solved("woken") ? {} : { stage: "he-wakes", companions: { poor: waitsAt(BY_THE_HEARTH, { does: "warm-hands", yaw: 200 }) }, solve: "woken", checkpoint: "he-is-awake" }) });

/** What comes with the new house, but for what the house itself is made of. */
const SET_OUT = { nest: { state: "three" }, "top-bowl": { state: "empty" }, bread: { state: "whole" }, "old-bowl": { state: "none" }, bowl: { state: "empty" } } as const;

// ---- The bowls.

const LOADS = ["bowl", "top-bowl", "nest"] as const;
type Load = (typeof LOADS)[number];
const loadOf = (ctx: LevelContext): Load | null => LOADS.find((id) => ctx.world.carrying === id) ?? null;
/** How many of the four places beside his own are laid, one after the next along the table. */
const laid = (ctx: LevelContext) => (f(ctx).laid as number | null) ?? 0;
const NEXT = ["second", "third", "fourth", "guest"] as const;

const COALS_AT = { ...by(COALS.x, COALS.z), y: FLOOR + 0.1 } as const;
/** Where the coals lie, and he beside them. */
const OVER_THE_COALS = { x: [by(COALS.x - 0.55, 0).x, BY_THE_COALS.x + 0.4], z: [BY_THE_COALS.z - 0.3, by(0, COALS.z + 0.5).z] } as const;
const HOT: BeatDef = { seconds: 1.8, objects: { coals: { state: "glowing" } }, elli: { face: COALS_AT, leaves: OVER_THE_COALS } };
/** He covers the last red one with his hand. */
const ENOUGH: BeatDef[] = [
  { seconds: 0.9, elli: { face: LOAF }, objects: { bread: { state: "split" }, "host-bread": { state: "half" }, "guest-bread": { state: "half" }, coals: { state: "one-red" } } },
  { seconds: 1.6, waits: 2, walk: { poor: BY_THE_COALS }, objects: { "host-bread": { state: "half", at: HALVES["host-bread"] }, "guest-bread": { state: "half", at: HALVES["guest-bread"] } } },
  { seconds: 4.2, quote: "now-enough", does: { poor: "palm-down" }, face: { poor: COALS_AT }, elli: { face: COALS_AT } },
];
/** What comes of a load set among the coals: `many` places laid after the first `from`. She is free again before he is back. */
const fills = (from: number, many: number): MomentDef => ({
  id: `fills-${from}-${many}`,
  beats: [HOT, { seconds: 2.4, waits: 2, walk: { poor: by(TABLE.left + 1.4, TABLE.z + 0.7, FLOOR) }, objects: seen(NEXT.slice(from, from + many)) }],
});
const seen = (places: readonly string[]) => Object.fromEntries(places.map((p) => [`at-${p}`, { state: "full" }]));
const GUESTS = {
  rich: comesTo({ x: -13.3, z: 0.7 }),
  kinsman: comesTo({ x: -14.3, z: -0.1 }),
  kinswoman: comesTo({ x: -15, z: 0.4 }),
};
/** Each load fills as many places as it has bowls, in whatever order they come. */
const setDown = (ctx: LevelContext): Outcome => {
  const load = loadOf(ctx);
  if (!load) return {};
  const rest: Outcome = { companions: { poor: waitsAt(BY_THE_COALS) }, checkpoint: "in-the-new-room" };
  if (load === "bowl") return { ...rest, stage: "his-own", objects: { bowl: { state: "none", place: "gone" }, "at-host": { state: "full" } }, solve: "first-bowl" };
  const from = laid(ctx);
  const many = load === "top-bowl" ? 1 : ctx.world.objects.nest!.state === "four" ? 4 : 3;
  return { ...rest, stage: `fills-${from}-${many}`, objects: { [load]: { state: load === "nest" ? "set-out" : "none", place: "gone" }, ...seen(NEXT.slice(from, from + many)) }, facts: { laid: from + many } };
};

// ---- What happens.

const THE_BED = by(HOUSE.bed.x, HOUSE.bed.z, FLOOR + 0.5);
const THE_HEARTH = by(HEARTH.x, HEARTH.z, FLOOR + 0.2);
/** What he needs free to stand at the table's end, and at the hearth. */
const about = ({ x, z }: { x: number; z: number }, far = 0.45) => ({ x: [x - far, x + far], z: [z - far, z + far] }) as const;
/** Where the shutter goes as it swings into the room. */
const ITS_SWING = { x: [by(SHUTTER.x, 0).x, by(SHUTTER.x + 0.62, 0).x], z: [by(0, SHUTTER.z - 0.35).z, by(0, SHUTTER.z + 0.6).z] } as const;
const moments: MomentDef[] = [
  {
    // He gets up, and turns his bowl over. There is nothing in it.
    id: "he-wakes",
    beats: [
      { seconds: 4.2, does: { poor: "wake-up" }, elli: { face: THE_BED, leaves: about(AT_THE_END) } },
      { seconds: 1.2, waits: 3, walk: { poor: AT_THE_END }, elli: { face: OLD_BOWL } },
      { seconds: 4.2, does: { poor: "turn-bowl" }, face: { poor: OLD_BOWL }, objects: { "old-bowl": { state: "none" } } },
      { seconds: 1.4, waits: 2, walk: { poor: BY_THE_HEARTH }, objects: { "old-bowl": { state: "empty" } } },
    ],
  },
  { id: "he-stirs", beats: [{ seconds: 1.6, elli: { face: THE_BED } }] },
  {
    // A little grey ash lifts and settles. He warms his hands all the same.
    id: "no-fire",
    beats: [{ seconds: 3.2, does: { poor: "warm-hands" }, face: { poor: THE_HEARTH }, elli: { face: THE_HEARTH } }],
  },
  {
    // It swings in, and far up the lane two windows are lit.
    id: "it-swings",
    beats: [
      { seconds: 0.4, waits: 1.5, objects: { shutter: { state: "shut" } }, elli: { face: by(SHUTTER.x, SHUTTER.z, SHUTTER.y), leaves: ITS_SWING } },
      { seconds: 0.9, objects: { shutter: { state: "swung" } } },
      { seconds: 3.2, objects: { shutter: { state: "swung" } }, away: { location: "lane", at: { x: -26.5, z: 0, y: 1.8 }, distance: 1.25, wide: 7 } },
      { seconds: 1.1, away: null, objects: { shutter: { state: "ajar" } } },
    ],
  },
  {
    id: "coals-tipped-out",
    beats: [
      { seconds: 0.8, waits: 4, walk: { poor: BY_THE_COALS }, elli: { face: COALS_AT, leaves: OVER_THE_COALS } },
      { seconds: 0.9, does: { poor: "tip-out" }, face: { poor: COALS_AT } },
      { seconds: 1.9, does: { poor: "tip-out" }, face: { poor: COALS_AT }, objects: { shirt: { state: "tipped", at: COALS_AT }, coals: { state: "rolling-in" } } },
      { seconds: 2, objects: { coals: { state: "cold" }, shirt: { state: "spilt" } }, face: { poor: COALS_AT } },
      { seconds: 4.2, quote: "what-trick", does: { poor: "palm-down" }, face: { poor: COALS_AT } },
    ],
  },
  {
    // He asks, and it catches from end to end. This time he has to draw his hands back.
    id: "it-catches",
    beats: [
      { seconds: 1, waits: 3, walk: { poor: BY_THE_HEARTH }, elli: { face: THE_HEARTH, leaves: about(BY_THE_HEARTH, 0.35) } },
      { seconds: 2, quote: "light-a-fire", objects: { hearth: { state: "caught" }, coals: { state: "glowing" } }, does: { poor: "warm-hands" }, face: { poor: THE_HEARTH } },
      { seconds: 2.4, waits: 1.5, elli: { face: THE_HEARTH, leaves: ITS_SWING }, objects: { hearth: { state: "lit" } }, does: { poor: "warm-hands" }, face: { poor: THE_HEARTH } },
      { seconds: 2.6, objects: { shutter: { state: "swung" } }, does: { poor: "draw-back" }, face: { poor: THE_HEARTH } },
    ],
  },
  {
    // The shutter fits. Then the cracks close, one by one, and the partition goes down into the floor.
    id: "a-new-house",
    beats: [
      { seconds: 0.2, waits: 1.5, elli: { face: by(SHUTTER.x, SHUTTER.z, SHUTTER.y), leaves: ITS_SWING } },
      { seconds: 0.8, objects: { shutter: { state: "shut" } } },
      { seconds: MENDING[0]!.seconds, quote: "make-me-a-house", objects: MENDING[0]!.objects!, elli: { face: by(0.6, -0.6, FLOOR + 0.6) }, camera: by(0.8, -0.6) },
      { seconds: MENDING[1]!.seconds, objects: MENDED, glides: { book: { to: BOOK_AFTER } }, camera: by(0.8, -0.6) },
      { seconds: 1.4, waits: 2, walk: { poor: AT_THE_END }, objects: SET_OUT, camera: by(0.8, -0.6) },
      { seconds: 2, does: { poor: "offer-bowl" }, face: { poor: COALS_AT }, objects: { bowl: { state: "none" } } },
      { seconds: 0.4, objects: { bowl: { state: "empty" } } },
    ],
  },
  {
    // The one with the chip is his. A curl of steam comes over the rim. He takes it to his place.
    id: "his-own",
    beats: [
      { ...HOT, objects: { coals: { state: "glowing" }, bowl: { state: "steaming", at: COALS_AT } } },
      { seconds: 2.2, waits: 3, walk: { poor: BY_HIS_PLACE }, objects: { bowl: { state: "brought" } } },
      { seconds: 1.6, face: { poor: top(PLACES.host.x, PLACES.host.z) }, objects: { bowl: { state: "none" }, "at-host": { state: "full" } }, elli: { face: { ...BY_HIS_PLACE, y: 1.2 } } },
    ],
  },
  // The top one alone, before or after the other three, or all four at once.
  ...([[0, 1], [3, 1], [0, 3], [1, 3], [0, 4]] as const).map(([from, many]) => fills(from, many)),
  { id: "it-is-enough", beats: ENOUGH },
];

const arrivals: ArrivalDef[] = [
  {
    id: "they-go-out",
    area: { x: [-4.8, 4.8], z: [-8, 9] },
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
    "at-host": ["the bowl", "kauss"],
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
  facts: { laid: null },
  locations: placed.locations,
  turns: placed.turns,
  sources: [
    ...placed.sources,
    { id: "coals-light", object: "coals", at: by(COALS.x, COALS.z, FLOOR + 0.35), colour: "#ff6a2a", strength: 4, reach: 4, states: { none: 0, cold: 0, dull: 0.3, "one-red": 0.12 } },
  ],
  buildings: placed.buildings,
  shapes: placed.shapes,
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
  ].map((e) => ({ ...e, area: { x: [-4.8, 4.8] as const, z: [-8, POOR_DOOR.z] as const } })),
  interactions: [
    // She won't leave him asleep. A door only opens, so what comes of that is an arrival's (`they-go-out`).
    ...doors.map((d): InteractionDef => ({ ...d, offered: (ctx) => ctx.solved("woken") && (d.offered?.(ctx) ?? true) })),
    { id: "try-the-door", target: { place: inRoom(-2.0, 1.3, FLOOR + 0.7) }, prompt: "open-door", offered: (ctx) => !ctx.solved("woken"), act: () => ({ stage: "he-stirs" }) },
    {
      id: "light-the-stick",
      // Before its stones, so that it is the hearth she turns to from over the coals, and not the shutter.
      target: { place: inRoom(HEARTH.x + 0.08, HEARTH.z + 0.66, FLOOR + 0.3) },
      prompt: "light-stick",
      reach: 1.5,
      offered: (ctx) => ctx.world.objects.hearth!.state === "stick" && ctx.world.carrying === null && (!ctx.solved("door-open") || ctx.solved("coals-down")),
      act: (ctx) => (ctx.solved("coals-down") ? { stage: "it-catches", objects: { hearth: { state: "lit" }, coals: { state: "glowing" }, shutter: { state: "swung" } }, companions: { poor: waitsAt(BY_THE_HEARTH, { does: "warm-hands", yaw: 200 }) }, solve: "fire-lit", checkpoint: "in-the-room" } : { stage: "no-fire" }),
    },
    {
      id: "push-the-shutter",
      target: { place: inRoom(SHUTTER.x + 0.25, SHUTTER.z, SHUTTER.y - 0.1) },
      prompt: "try-shutter",
      reach: 1.1,
      offered: (ctx) => ctx.world.carrying === null && !newRoom(ctx),
      act: (ctx) =>
        ctx.solved("fire-lit")
          ? { stage: "a-new-house", objects: { shutter: { state: "shut" }, ...MENDED, ...SET_OUT, book: { place: { location: ROOM, ...BOOK_AFTER } } }, companions: { poor: waitsAt(BY_THE_COALS) }, solve: "new-house", checkpoint: "in-the-new-room" }
          : { stage: "it-swings" },
    },
    { id: "turn-the-bowl", target: { object: "old-bowl" }, prompt: "turn-bowl", offered: (ctx) => ctx.solved("woken") && !newRoom(ctx), act: (ctx) => ({ objects: { "old-bowl": { state: ctx.world.objects["old-bowl"]!.state === "over" ? "empty" : "over" } } }) },
    // From before the shelf the top one, and from its open end the whole lot.
    { id: "take-the-top-one", target: { place: inRoom(SHELF.x - 0.1, SHELF.z + 0.32, FLOOR + 0.65) }, prompt: "take-top", offered: (ctx) => ctx.world.carrying === null && ctx.world.objects["top-bowl"]!.state === "empty" && at(ctx, "top-bowl", SHELF.x - 0.1), act: () => ({ objects: { "top-bowl": { place: "carried" } } }) },
    { id: "take-them-all", target: { place: inRoom(SHELF.x - 0.52, SHELF.z, FLOOR + 0.55) }, prompt: "take-all", offered: (ctx) => ctx.world.carrying === null && nestOnShelf(ctx), act: takeAll },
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
    { id: "in-the-room", location: ROOM, at: by(-3.4, 0.3, FLOOR), yaw: 140 },
    { id: "in-the-new-room", location: ROOM, at: by(-3.4, 0.35, FLOOR), yaw: 130 },
  ],
};
