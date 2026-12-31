// Inside the poor brother's house, where the level begins and where the coals do as they are asked. It is
// one long house (./houses.ts). At first a partition shuts off all but the end by the door. Once the
// shutter fits, the cracks close, the partition goes down into the floor and the table runs out over new
// boards. The hearth, the shutter and the bowl with the chip stay where they are.
//
// The bowls: she sets them down among the coals, one or a whole pile at a time. There they fill, and he
// takes them to their places. Five places are enough. Whatever he carries is an object of the level's that
// is in his hands in some of its states (./cast.ts), so that it leaves the floor and the table with them.

import { openDoors, placeBook, placeMade, type ArrivalDef, type AwayDef, type BeatDef, type InteractionDef, type LevelContext, type MomentDef, type ObjectDef, type Scene } from "@vanahalv/level";
import { AWAY, comesTo, FOLLOWS, waitsAt } from "./cast";
import { TAKES } from "../../../figures/houseMoves";
import { BOWLS, MENDED, MENDING, OPENED, POOR as HOUSE, poorRoomPlan, SEATS } from "./houses";
import { beforeIt, by, FENCE, POOR, POOR_DOOR, THE_HOST } from "./way";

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
const STOOL_HALF_OUT = by(HOUSE.guest.half.x, HOUSE.guest.half.z, FLOOR);
export const BY_HIS_PLACE = beforeIt(SEATS.host);
/** The bowl with the chip and the book, on the end of the table that is always there. Once the table is long, the book goes along to its middle, well away from the stool. */
const OLD_BOWL = top(-1.12, -0.95);
const BOOK = top(-0.7, -0.98);
const BOOK_AFTER = top(0.95, -0.8);
/** In the new house he puts it down further along, where nobody's place is. */
const HIS_BOWL = top(-0.6, -0.95);
/** Where he stands: at the table's end, by the coals, close enough to lay his hand among them, and to the left of the hearth as it is seen, clear of the shutter, so that he hides neither the fire nor his hands. */
const AT_THE_END = by(TABLE.left - 0.36, TABLE.z, FLOOR);
const BY_THE_COALS = by(COALS.x + 0.52, COALS.z - 0.35, FLOOR);
const BY_THE_HEARTH = by(HEARTH.x - 0.86, HEARTH.z + 0.6, FLOOR);
/** Three clean bowls in one another on the shelf, and one more beside them. */
const NEST = by(SHELF.x - 0.24, SHELF.z, FLOOR + 0.5);
const ONE_BOWL = by(SHELF.x + 0.22, SHELF.z, FLOOR + 0.5);
/** Which way something is from somewhere, in degrees as an object's yaw. */
const towards = (from: { x: number; z: number }, to: { x: number; z: number }): number => (Math.round((Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI) + 360) % 360;
/** He warms his hands at the hearth, and keeps his face to it whatever Elli does. */
const WARMS = waitsAt(BY_THE_HEARTH, { does: "warm-hands", yaw: towards(BY_THE_HEARTH, by(HEARTH.x, HEARTH.z + 0.1)) });

/** The loaf in the middle of the table, and where its halves go. */
const LOAF = top(0.4, -0.76);
export const HALVES = { "host-bread": top(PLACES.host.x - 0.02, TABLE.z + 0.2), "guest-bread": top(PLACES.guest.x + 0.32, TABLE.z + 0.12) } as const;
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
  // The bowl with the chip, one clean one, and three in a pile.
  // Until the new house it only stands there: she turns it over, and doesn't take it.
  small("chipped-bowl", "old-bowl", OLD_BOWL, "empty", ["none"]),
  small("chipped-bowl", "bowl", OLD_BOWL, "none", ["none"], { carry: true }),
  // Once he has set it down at his place, it stays there.
  small("chipped-bowl", "at-host", top(PLACES.host.x, PLACES.host.z), "none", ["none"]),
  small("clean-bowl", "top-bowl", ONE_BOWL, "none", ["none"], { carry: true }),
  small("bowl-stack", "nest", NEST, "none", ["none", "set-out"], { carry: true }),
  ...(["second", "third", "fourth", "guest"] as const).map((p) => small("clean-bowl", `at-${p}`, top(PLACES[p].x, PLACES[p].z), "none", ["none"])),
  small("bread-loaf", "bread", LOAF, "none", ["none", "split"]),
  small("bread-half", "host-bread", { ...LOAF, x: LOAF.x + 0.062 }, "none", ["none"]),
  small("bread-half", "guest-bread", { ...LOAF, x: LOAF.x - 0.062 }, "none", ["none"], { yaw: 180 }),
];
const book = placeBook({ id: "book", name: "book", location: ROOM, at: BOOK, yaw: 10, passages: ["two-brothers", "until-christmas"], read: (ctx) => (ctx.solved("woken") ? {} : { stage: "he-wakes", companions: { poor: WARMS }, solve: "woken", checkpoint: "he-is-awake" }) });

/** What comes with the new house, but for what the house itself is made of. */
const SET_OUT = { nest: { state: "three" }, "top-bowl": { state: "empty" }, bread: { state: "whole" }, "old-bowl": { state: "none" }, bowl: { state: "empty", place: { location: ROOM, ...HIS_BOWL } } } as const;

// ---- The bowls.

const LOADS = ["bowl", "top-bowl", "nest"] as const;
type Load = (typeof LOADS)[number];
/** What she does with each at the coals. */
export const SETS: Readonly<Record<Load, string>> = { bowl: "set-the-bowl", "top-bowl": "set-the-one", nest: "set-the-pile" };
/** How many of the four places beside his own are laid, one after the next along the table, and the guest's last. */
const laid = (ctx: LevelContext) => (f(ctx).laid as number | null) ?? 0;
const NEXT = ["fourth", "third", "second", "guest"] as const;
type At = keyof typeof PLACES;

const COALS_AT = { ...by(COALS.x, COALS.z), y: FLOOR + 0.1 } as const;
/** A bowl among them stands on the lowest. */
const AMONG_THEM = by(COALS.x, COALS.z, FLOOR + 0.05);
const amongThem = (ctx: LevelContext, load: Load): boolean => {
  const { place } = ctx.world.objects[load]!;
  return typeof place === "object" && place.location === ROOM && Math.hypot(place.x - AMONG_THEM.x, place.z - AMONG_THEM.z) < 0.05;
};
/** Where the coals lie, and he beside them. */
const OVER_THE_COALS = { x: [by(COALS.x - 0.55, 0).x, BY_THE_COALS.x + 0.4], z: [BY_THE_COALS.z - 0.3, by(0, COALS.z + 0.5).z] } as const;
/** Where he stands to set something down at a place, on the open side of the table, and what he looks at. */
const beforePlace = (p: { x: number; z: number }) => by(p.x, p.z + TAKES.table, FLOOR);

/** The ground he needs to go from there to the table's open side. */
const HIS_WAY = { x: [OVER_THE_COALS.x[0], by(TABLE.left + 0.3, 0).x], z: [OVER_THE_COALS.z[0], by(0, 0.35).z] } as const;

/** Close by the coals, so that it is seen to fill. */
const CLOSE_BY: AwayDef = { location: ROOM, at: by(COALS.x + 0.2, COALS.z - 0.15, FLOOR + 0.4), distance: 0.38 };
/** It fills where she has set it down, with steam over it. Then he bends to it, and once his hands are on it, it comes up with them. */
const fillsAndLifts = (load: Load, hot: string, brought: string): BeatDef[] => [
  { seconds: 1.7, waits: 3, walk: { poor: BY_THE_COALS }, objects: { coals: { state: "glowing" }, [load]: { state: hot } }, elli: { face: COALS_AT, leaves: HIS_WAY }, away: CLOSE_BY },
  { seconds: 0.75, does: { poor: "lift-low" }, face: { poor: COALS_AT } },
  { seconds: 0.75, does: { poor: "lift-low" }, face: { poor: COALS_AT }, objects: { [load]: { state: brought } } },
];
/** He goes to a place with what he has, and sets it down there, or the lowest of a pile, which goes on as `rest`. It stands there from when it touches the table. */
const setsDown = (at: At, load: Load, rest: string | null, here: Record<string, { state: string }>, waits: number): BeatDef[] => {
  const place = PLACES[at];
  const face = { poor: top(place.x, place.z) };
  const does = { poor: rest === null ? "set-down" : "set-one" };
  const elli = { face: { ...top(place.x, place.z), y: FLOOR + 1 } };
  const camera = top(Math.max(0, place.x - 0.4), 0);
  return [
    { seconds: 0.5, waits, walk: { poor: beforePlace(place) }, elli, camera, away: null },
    { seconds: rest === null ? 0.58 : 0.5, does, face, camera },
    { seconds: rest === null ? 0.7 : 0.5, does, face, camera, objects: { [load]: { state: rest ?? "none" }, ...here } },
  ];
};
/** The places laid after the first `from`, nearest the coals first, as he goes along the table. */
const nextPlaces = (from: number, many: number) => [...NEXT.slice(from, from + many)].sort((a, b) => PLACES[a].x - PLACES[b].x);
const LEFT = ["brought-two", "brought-one", null] as const;
/** The one alone, before or after the other three. */
const FILLS = [{ load: "top-bowl", from: 0, many: 1 }, { load: "top-bowl", from: 3, many: 1 }, { load: "nest", from: 0, many: 3 }, { load: "nest", from: 1, many: 3 }] as const;
const fills = ({ load, from, many }: (typeof FILLS)[number]): MomentDef => {
  const [hot, brought] = many === 1 ? ["steaming", "brought"] : ["hot-three", "brought-three"];
  const places = nextPlaces(from, many);
  return {
    id: `fills-${from}-${many}`,
    beats: [...fillsAndLifts(load, hot, brought), ...places.flatMap((p, i) => setsDown(p, load, many === 1 ? null : LEFT[i]!, { [`at-${p}`]: { state: "full" } }, i === 0 ? 5 : 1.6))],
  };
};
const seen = (places: readonly string[]) => Object.fromEntries(places.map((p) => [`at-${p}`, { state: "full" }]));

/** The one that is still red, and where he kneels to it, so that his right palm comes down on it. */
const RED_ONE = by(COALS.x + 0.19, COALS.z + 0.24, FLOOR + 0.03);
const BY_THE_RED_ONE = by(COALS.x + 0.787, COALS.z - 0.035, FLOOR);
/** He faces a little past it, as his right palm comes down to the right of his middle. */
const PAST_THE_RED_ONE = by(COALS.x - 0.061, COALS.z + 0.495, FLOOR);
/** The way they look: at the house. */
const HOME = { x: POOR.x, z: POOR_DOOR.z, y: 1 } as const;
const GUESTS = {
  rich: comesTo({ x: -13.3, z: 0.7 }),
  kinsman: comesTo({ x: -14.3, z: -0.1 }),
  kinswoman: comesTo({ x: -15, z: 0.4 }),
};
/** Inside the door, where whoever goes in or out needs room. */
export const IN_THE_DOORWAY = { x: [POOR_DOOR.x - 0.7, POOR_DOOR.x + 0.7], z: [POOR_DOOR.z - 1.2, POOR_DOOR.z + 0.3] } as const;
/** The loaf splits, and each half goes to an end of the table. He covers the last red coal with his hand, and it goes out under it. And there, before the rail, stand three. */
const ENOUGH: BeatDef[] = [
  { seconds: 0.9, elli: { face: LOAF }, objects: { bread: { state: "split" }, "host-bread": { state: "half" }, "guest-bread": { state: "half" }, coals: { state: "one-red" } } },
  // She leaves him the way out.
  { seconds: 1.6, waits: 4, walk: { poor: BY_THE_RED_ONE }, elli: { face: LOAF, leaves: IN_THE_DOORWAY }, glides: { "host-bread": { to: HALVES["host-bread"] }, "guest-bread": { to: HALVES["guest-bread"] } } },
  { seconds: 1.75, quote: "now-enough", does: { poor: "palm-down" }, face: { poor: PAST_THE_RED_ONE }, elli: { face: RED_ONE }, away: CLOSE_BY },
  { seconds: 2.45, does: { poor: "palm-down" }, face: { poor: PAST_THE_RED_ONE }, objects: { coals: { state: "cold" } } },
  { seconds: 2.6, away: { location: "poor-yard", at: { x: -13.6, z: 0.3, y: 1 }, distance: 0.7 }, enter: Object.fromEntries(Object.entries(GUESTS).map(([id, { from }]) => [id, { x: from!.x, z: from!.z }])), face: { rich: HOME, kinsman: HOME, kinswoman: HOME } },
];

// ---- What happens.

const THE_BED = by(HOUSE.bed.x, HOUSE.bed.z, FLOOR + 0.5);
const THE_HEARTH = by(HEARTH.x, HEARTH.z, FLOOR + 0.2);
/** What he needs free to stand at the table's end, and at the hearth. */
const about = ({ x, z }: { x: number; z: number }, far = 0.45) => ({ x: [x - far, x + far], z: [z - far, z + far] }) as const;
/** Where the shutter goes as it swings into the room. */
const ITS_SWING = { x: [by(SHUTTER.x, 0).x, by(SHUTTER.x + 0.7, 0).x], z: [by(0, SHUTTER.z - 0.4).z, by(0, SHUTTER.z + 0.6).z] } as const;
/** It is pushed to, and swings in again. */
const ITS_SWINGING: readonly BeatDef[] = [
  { seconds: 0.4, waits: 1.5, objects: { shutter: { state: "shut" } }, elli: { face: by(SHUTTER.x, SHUTTER.z, SHUTTER.y), leaves: ITS_SWING } },
  { seconds: 0.9, objects: { shutter: { state: "swung" } } },
];
/** She takes the stick by its end, pokes the ash twice with it and lays it back, all of it seen close by. `he` is what he does meanwhile. */
function pokes(he: Pick<BeatDef, "does" | "face"> = {}): BeatDef[] {
  const goes = (x: number, z: number, up: number): Pick<BeatDef, "glides"> => ({ glides: { hearth: { to: by(HEARTH.x - x, HEARTH.z + z, FLOOR), tilt: [up, 0], part: "stick" } } });
  const beats: BeatDef[] = [
    { seconds: 0.2, waits: 3, holds: { object: "hearth", elli: { stand: [-0.3, 0.63], yaw: 180, l: [-0.42, 0.215, 0.075], r: [-0.22, 0.187, 0.092], round: true } }, away: { location: ROOM, at: by(HEARTH.x + 0.15, HEARTH.z + 0.25, FLOOR + 0.35), distance: 0.24 } },
    { seconds: 0.95 },
    { seconds: 0.5, ...goes(0.17, 0.02, 7) },
    { seconds: 0.35, ...goes(0.1, -0.03, 9), objects: { hearth: { state: "poked" } } },
    { seconds: 0.35, ...goes(0.17, 0.02, 7) },
    { seconds: 0.35, ...goes(0.1, -0.03, 9) },
    { seconds: 1.3 },
    { seconds: 0.55, ...goes(0, 0, 0) },
    { seconds: 0.6, holds: null, objects: { hearth: { state: "stick" } } },
  ];
  return beats.map((b) => ({ ...b, ...he }));
}
const BY_HIS_BOWL = beforePlace({ x: OLD_BOWL.x - POOR.x, z: OLD_BOWL.z - POOR.z });
/** The states of an outcome's objects, for a beat to show. */
const shown = (objects: Readonly<Record<string, { state: string }>>) => Object.fromEntries(Object.entries(objects).map(([id, { state }]) => [id, { state }]));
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
  {
    // She lets go of the latch and looks round. He shivers and turns over in his sleep: she won't leave him like that.
    id: "he-stirs",
    beats: [
      { seconds: 0.8, elli: { face: THE_BED } },
      { seconds: 3.4, does: { poor: "turn-over" }, away: { location: ROOM, at: THE_BED, distance: 0.2 } },
      { seconds: 0.7, away: null },
    ],
  },
  // A little grey ash lifts and settles. Once he is up he warms his hands all the same.
  { id: "no-fire", beats: pokes() },
  { id: "no-fire-for-him", beats: pokes({ does: { poor: "warm-hands" }, face: { poor: THE_HEARTH } }) },
  { id: "it-swings-again", beats: [...ITS_SWINGING, { seconds: 1.1, objects: { shutter: { state: "ajar" } } }] },
  {
    // It swings in, and far up the lane two windows are lit.
    id: "it-swings",
    beats: [
      ...ITS_SWINGING,
      { seconds: 3.2, objects: { shutter: { state: "swung" } }, away: { location: "lane", at: { x: -26.5, z: 0, y: 1.8 }, distance: 1.25 } },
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
      { seconds: MENDING[1]!.seconds, objects: MENDED, glides: { book: { to: BOOK_AFTER } }, walk: { poor: BY_HIS_BOWL }, camera: by(0.8, -0.6) },
      // He takes his bowl up, holds it out, and puts it down where she can have it.
      { seconds: 0.6, waits: 2.5, walk: { poor: BY_HIS_BOWL }, objects: { ...shown(SET_OUT), bowl: { state: "empty", at: OLD_BOWL } }, camera: by(0.8, -0.6) },
      { seconds: 0.65, does: { poor: "take-up" }, face: { poor: OLD_BOWL } },
      { seconds: 0.65, does: { poor: "take-up" }, face: { poor: OLD_BOWL }, objects: { bowl: { state: "held", at: HIS_BOWL } } },
      { seconds: 1.9, does: { poor: "offer-bowl" }, face: { poor: COALS_AT }, glides: { "guest-stool": { to: STOOL_HALF_OUT } } },
      { seconds: 0.4, waits: 1, walk: { poor: beforePlace({ x: -0.6, z: -0.95 }) } },
      { seconds: 0.58, does: { poor: "set-down" }, face: { poor: HIS_BOWL } },
      { seconds: 0.7, does: { poor: "set-down" }, face: { poor: HIS_BOWL }, objects: { bowl: { state: "empty", at: HIS_BOWL } } },
    ],
  },
  {
    // The one with the chip is his, and he takes it to his place. From there he looks round at the shelf.
    id: "his-own",
    beats: [
      ...fillsAndLifts("bowl", "steaming", "brought"),
      ...setsDown("host", "bowl", null, { "at-host": { state: "full" } }, 6),
      { seconds: 1.4, face: { poor: { ...NEST, y: FLOOR + 0.6 } }, elli: { face: { ...NEST, y: FLOOR + 0.6 } }, camera: NEST },
    ],
  },
  ...FILLS.map(fills),
  { id: "it-is-enough", beats: ENOUGH },
];

/** Where he is once a bowl has filled: back by the coals, and as long as there are places to lay he looks at the shelf. */
const LOOKS_AT_THE_SHELF = waitsAt(BY_THE_COALS, { does: "watch", yaw: towards(BY_THE_COALS, NEST) });
const BY_THEM = { x: [by(COALS.x - 1.2, 0).x, by(COALS.x + 1.4, 0).x], z: [by(0, COALS.z - 1.2).z, by(0, COALS.z + 1.4).z] } as const;
const set = { companions: { poor: LOOKS_AT_THE_SHELF }, checkpoint: "in-the-new-room" } as const;
const GONE = { state: "none", place: "gone" } as const;
/** What comes of a load once it stands among the coals. The clean ones fill as many places as there are of them, after the `from` that are laid already. */
const itsFull: readonly ArrivalDef[] = [
  { id: "his-bowl-fills", area: BY_THEM, active: (ctx) => newRoom(ctx) && amongThem(ctx, "bowl"), act: () => ({ ...set, stage: "his-own", objects: { bowl: GONE, "at-host": { state: "full" } }, solve: "first-bowl" }) },
  ...FILLS.map(({ load, from, many }): ArrivalDef => ({
    id: `${load}-fills-after-${from}`,
    area: BY_THEM,
    active: (ctx) => newRoom(ctx) && amongThem(ctx, load) && laid(ctx) === from,
    act: () => ({ ...set, stage: `fills-${from}-${many}`, objects: { [load]: GONE, ...seen(NEXT.slice(from, from + many)) }, facts: { laid: from + many } }),
  })),
];

const arrivals: ArrivalDef[] = [
  ...itsFull,
  {
    id: "they-go-out",
    area: { x: [-4.8, 4.8], z: [-8, 9] },
    active: (ctx) => ctx.solved("woken") && !ctx.solved("door-open") && ctx.world.objects["poor-door"]!.state === "open",
    act: () => ({ companions: { poor: FOLLOWS }, objects: OPENED, solve: "door-open", checkpoint: "at-the-door" }),
  },
  // All five places are laid.
  {
    id: "all-five",
    area: { x: [by(-4.7, 0).x, by(4.7, 0).x], z: [by(0, -2.8).z, by(0, 1.2).z] },
    active: (ctx) => ctx.solved("first-bowl") && laid(ctx) === NEXT.length && !ctx.solved("enough"),
    act: () => ({
      stage: "it-is-enough",
      objects: { coals: { state: "cold" }, bread: { state: "split" }, "host-bread": { state: "half", place: { location: ROOM, ...HALVES["host-bread"] } }, "guest-bread": { state: "half", place: { location: ROOM, ...HALVES["guest-bread"] } } },
      // He goes out ahead of her, and looks towards them from beside the step.
      facts: { where: "in" },
      companions: { poor: waitsAt(THE_HOST, { does: "watch", yaw: towards(THE_HOST, { x: FENCE, z: 0 }) }), ...GUESTS },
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

/** How often she has poked the dead ash. */
const tries = (ctx: LevelContext) => (f(ctx).tries as number | null) ?? 0;
const newRoom = (ctx: LevelContext) => ctx.solved("new-house");
/** Whether something stands where it was set out, and she sees it. */
const onShelf = (ctx: LevelContext, id: Load, spot: { x: number; z: number }) => {
  const { place, state } = ctx.world.objects[id]!;
  return newRoom(ctx) && state !== "none" && typeof place === "object" && Math.hypot(place.x - spot.x, place.z - spot.z) < 0.02;
};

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
    "top-bowl": ["the bowl", "kauss"],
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
    "take-top": ["Take a bowl", "Võta kauss"],
    "take-all": ["Take the pile of bowls", "Võta kausivirn"],
    "into-coals": ["Set it among the coals", "Pane söte sekka"],
    "eat-bread": ["Tear off some bread", "Murra leiba"],
  },
  facts: { laid: null, tries: null, "far-windows": null },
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
      // Until there are coals there is no fire to be had from it, and she has seen that after a try or two.
      offered: (ctx) => ctx.world.objects.hearth!.state === "stick" && ctx.world.carrying === null && (ctx.solved("coals-down") || (!ctx.solved("door-open") && tries(ctx) < (ctx.solved("woken") ? 1 : 2))),
      act: (ctx) => (ctx.solved("coals-down") ? { stage: "it-catches", objects: { hearth: { state: "lit" }, coals: { state: "glowing" }, shutter: { state: "swung" } }, companions: { poor: WARMS }, solve: "fire-lit", checkpoint: "in-the-room" } : { stage: ctx.solved("woken") ? "no-fire-for-him" : "no-fire", facts: { tries: tries(ctx) + 1 } }),
    },
    {
      id: "push-the-shutter",
      target: { place: inRoom(SHUTTER.x + 0.25, SHUTTER.z, SHUTTER.y - 0.1) },
      prompt: "try-shutter",
      reach: 1.1,
      offered: (ctx) => ctx.world.carrying === null && !newRoom(ctx),
      act: (ctx) =>
        ctx.solved("fire-lit")
          ? { stage: "a-new-house", objects: { shutter: { state: "shut" }, ...MENDED, ...SET_OUT, book: { place: { location: ROOM, ...BOOK_AFTER } }, "guest-stool": { place: { location: ROOM, ...STOOL_HALF_OUT } } }, companions: { poor: waitsAt(BY_THE_COALS) }, solve: "new-house", checkpoint: "in-the-new-room" }
          : { stage: f(ctx)["far-windows"] ? "it-swings-again" : "it-swings", facts: { "far-windows": true } },
    },
    // From past the table's end only: everywhere else at the table it is the book, which she may want to read again.
    { id: "turn-the-bowl", target: { object: "old-bowl" }, prompt: "turn-bowl", stays: 0.6, from: { x: [by(TABLE.left - 1.4, 0).x, by(TABLE.left - 0.08, 0).x], z: [by(0, TABLE.z - 1).z, by(0, TABLE.z + 1).z] }, offered: (ctx) => ctx.solved("woken") && !newRoom(ctx), act: (ctx) => ({ objects: { "old-bowl": { state: ctx.world.objects["old-bowl"]!.state === "over" ? "empty" : "over" } } }) },
    { id: "take-the-top-one", target: { object: "top-bowl" }, prompt: "take-top", offered: (ctx) => ctx.world.carrying === null && onShelf(ctx, "top-bowl", ONE_BOWL), act: () => ({ objects: { "top-bowl": { place: "carried" } } }) },
    { id: "take-them-all", target: { object: "nest" }, prompt: "take-all", offered: (ctx) => ctx.world.carrying === null && onShelf(ctx, "nest", NEST), act: () => ({ objects: { nest: { place: "carried" } } }) },
    // From anywhere round them within 2.4 m of her, who reaches less far than a grown body. She sets it down right there, and what comes of that is an arrival's (`itsFull`).
    ...LOADS.map((load): InteractionDef => ({
      id: SETS[load],
      target: { place: inRoom(COALS.x, COALS.z, FLOOR + 0.05) },
      prompt: "into-coals",
      reach: 2.62,
      walksUp: true,
      offered: (ctx) => newRoom(ctx) && ctx.world.carrying === load,
      act: () => ({ objects: { [load]: { place: { location: ROOM, ...AMONG_THEM } } } }),
    })),
    { id: "eat-the-bread", target: { object: "host-bread" }, prompt: "eat-bread", gesture: "eat", bite: "bread-piece", offered: (ctx) => ctx.solved("enough") && ctx.world.carrying === null, act: () => ({}) },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "at-the-start", location: ROOM, at: by(-2.0, 0.3, FLOOR), yaw: 200 },
    { id: "he-is-awake", location: ROOM, at: by(-1.75, 0.25, FLOOR), yaw: 200 },
    { id: "at-the-door", location: ROOM, at: by(-1.75, 0.3, FLOOR), yaw: 0 },
    { id: "in-the-room", location: ROOM, at: by(-3.15, 0.35, FLOOR), yaw: 140 },
    { id: "in-the-new-room", location: ROOM, at: by(-3.15, 0.35, FLOOR), yaw: 130 },
  ],
};
