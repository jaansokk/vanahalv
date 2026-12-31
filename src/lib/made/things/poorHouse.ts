// The inside of a poor farmhouse, and the same mended and opened out, for the catalogue's
// `heritage_farmhouse`: the room in its two states, a loose shutter on a window without glass, a table
// that runs out long, a low bed, a low shelf, and a bench for the long table. A level leaves the
// house's stand-in inside and its left end wall out, and puts these in their place.
//
// The room is built in the house's own frame, but for its height: its origin is on the floor over the
// house's middle, and its measures are the house's (../../buildings.ts). It is seen from above, from the side of +x and +z:
// so what stands on that side is cut low, as the walls are that the game takes away there.

import type { BufferGeometry } from "three";
import { BUILDINGS, courseHeight, wallTop, type Wall } from "../../buildings";
import { hash3 } from "../../random";
import type { BodyBox, MadeState, MadeThing, PartPose, PiecePose, Reference, Swarm } from "../contract";
import { box, cut, hewn, put, rod, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import { frame, log, toned } from "../logs";
import { flatTone } from "./light";
import type { SurfaceId } from "../surfaces";
import { benchLegs, board, boardOutline, COMES_UP, leg, seto1953 } from "./furniture";

const MUIS = "https://www.muis.ee/museaalview/";
const ERM = "Eesti Rahva Muuseum";

const kivisaare = (n: number, title: string, page: number, took: string): Reference => ({ title: `${title} (ERM Fk 444:${n})`, maker: "Ilmari Manninen", year: "1924", collection: ERM, url: `${MUIS}${page}`, licence: "CC BY 4.0", took });

// ---- The room.

const house = BUILDINGS.heritage_farmhouse;
const LOG = house.log;
const [BACK, , WEST, EAST, ENTRANCE] = house.walls as [Wall, Wall, Wall, Wall, Wall];
/** How high the floor is over the ground, level with the gallery's, and the lines of the walls. */
export const ROOM = { floor: house.floors[0]!.max[1], front: ENTRANCE.at, back: BACK.at, left: WEST.at, right: EAST.at, partition: -0.2 } as const;
const { front: FRONT, partition: SPLIT } = ROOM;
/** The floor in the room's own measures, and the walls' height and their logs' over it. */
const FLOOR = 0;
const TOP = wallTop(BACK, LOG) - ROOM.floor;
const logHeight = (w: Wall, course: number) => courseHeight(w, LOG, course) - ROOM.floor;
/** The inner faces of its walls. */
const IN = { left: ROOM.left + LOG.diameter / 2, right: ROOM.right - LOG.diameter / 2, back: ROOM.back + LOG.diameter / 2 } as const;
/** The shutter's opening in the left end wall: its middle along the wall and over the floor, and its size. */
export const OPENING = { z: -0.5, high: 1.15, wide: 0.5, tall: 0.5 } as const;

const ease = (u: number) => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** A log of the walls between two places along x, or along z at x `at`. */
function wallLog(axis: "x" | "z", at: number, from: number, to: number, y: number, seed: number, tone: number, deep = 0.13): Drawn[] {
  const made = log({ long: to - from, up: LOG.rise * 0.53, deep, seed, bow: 0.012, tone, sides: 10, grain: [y, from, seed] });
  const lay = (g: BufferGeometry) => (axis === "x" ? put(g, [from, y, at]) : put(g, [at, y, from], [0, -Math.PI / 2, 0]));
  return [{ surface: "logOld", geometry: lay(made.round) }, { surface: "logEnd", geometry: lay(made.ends) }];
}

/** A gap in a wall: over which course it is, from where to where, and how wide it stands open. */
interface Gap {
  wall: "back" | "left";
  over: number;
  from: number;
  to: number;
  wide: number;
}
/** In the order they close, from the shutter round to the partition. */
const GAPS: readonly Gap[] = [
  { wall: "left", over: 5, from: 0.05, to: 1.15, wide: 0.075 },
  { wall: "left", over: 3, from: -2.55, to: -1.25, wide: 0.085 },
  { wall: "left", over: 6, from: -2.2, to: -0.9, wide: 0.07 },
  { wall: "back", over: 5, from: -4.55, to: -3.25, wide: 0.08 },
  { wall: "back", over: 7, from: -3.7, to: -2.3, wide: 0.07 },
  { wall: "back", over: 4, from: -2.55, to: -1.35, wide: 0.085 },
  { wall: "back", over: 6, from: -1.6, to: -0.4, wide: 0.08 },
];
const wallOf = (g: Gap) => (g.wall === "back" ? BACK : WEST);
/** The height of the joint over a course. */
const joint = (g: Gap) => logHeight(wallOf(g), g.over) + LOG.rise / 2;

/** Where a log has rotted away in the back wall, by its course, and a new one settles in. */
const ROTTEN: readonly { course: number; from: number; to: number }[] = [
  { course: 6, from: -4.1, to: -2.75 },
  { course: 5, from: -1.2, to: -0.35 },
  { course: 7, from: 0.6, to: 2.1 },
  { course: 4, from: 1.7, to: 3.4 },
  { course: 6, from: 3.0, to: 4.5 },
];

/** The logs. The back wall's lie on the inner face of the house's own, so its outside stays as it is. The left end wall is whole, with the shutter's opening. */
function walls(): Drawn[] {
  const out: Drawn[] = [];
  for (let k = 0; k < BACK.courses; k++) {
    const y = logHeight(BACK, k);
    let spans: V2[] = [[IN.left - 0.05, SPLIT], [SPLIT, IN.right + 0.05]];
    for (const r of ROTTEN) if (r.course === k) spans = spans.flatMap(([a, b]): V2[] => (r.to <= a || r.from >= b ? [[a, b]] : ([[a, r.from], [r.to, b]] as V2[]).filter(([p, q]) => q - p > 0.06)));
    for (const [a, b] of spans) out.push(...wallLog("x", BACK.at + 0.012, a, b, y, 100 + k * 3 + (a < SPLIT ? 0 : 1), 0.92 + 0.12 * hash3(k, 1, 3)));
  }
  const [z0, z1] = [WEST.from - LOG.overhang, WEST.to + LOG.overhang];
  const [low, high] = [FLOOR + OPENING.high - OPENING.tall / 2, FLOOR + OPENING.high + OPENING.tall / 2];
  for (let k = 0; k < WEST.courses; k++) {
    const y = logHeight(WEST, k);
    const spans: V2[] = y > low && y < high ? [[z0, OPENING.z - OPENING.wide / 2 - 0.05], [OPENING.z + OPENING.wide / 2 + 0.05, z1]] : [[z0, z1]];
    for (const [a, b] of spans) out.push(...wallLog("z", WEST.at, a, b, y, 150 + k * 3 + (a === z0 ? 0 : 1), 0.92 + 0.12 * hash3(k, 2, 3)));
  }
  // The end walls start half a course up: a split log fills that over the stones.
  for (const [x, wide] of [[WEST.at, 0.2], [IN.right + 0.06, 0.12]] as const) out.push({ surface: "logOld", geometry: toned(put(hewn(wide, LOG.rise / 2 + 0.06, FRONT - BACK.at, 0.02, 0.006), [x, WEST.base - ROOM.floor + LOG.rise / 4 + 0.02, (FRONT + BACK.at) / 2]), 0.7) });
  // Behind a rotten log it is dark.
  for (const r of ROTTEN) out.push({ surface: "dark", geometry: put(box(r.to - r.from, LOG.rise * 1.15, 0.02), [(r.from + r.to) / 2, logHeight(BACK, r.course), BACK.at + 0.125]) });
  return out;
}

/** The blue that shows through a gap: a strip that comes to nothing at both ends, on a dark one that is the gap itself. */
function gapLight(g: Gap, i: number): Drawn[] {
  const at = (along: number, y: number, out: number): V3 => (g.wall === "back" ? [along, y, BACK.at + out] : [WEST.at + out, y, along]);
  const y = joint(g);
  const half = (v: number) => (g.wide / 2) * (0.35 + 0.7 * smooth(v * 9 + i * 3, i, 1)) * Math.min(1, 0.25 + 16 * v, 0.25 + 16 * (1 - v));
  const strip = (out: number, by: number) => sheet(2, 14, (u, v) => at(g.from + (g.to - g.from) * v, y + (u - 0.5) * 2 * (half(v) * by + 0.001) + 0.02 * (smooth(v * 5, i, 4) - 0.5), out), { flip: g.wall === "left" });
  return [
    { surface: "dark", geometry: strip(0.128, 1.25) },
    { surface: "gapBlue", part: "gaps", geometry: toned(flatTone(strip(0.131, 1)), (x, _y, z) => {
      const v = ((g.wall === "back" ? x : z) - g.from) / (g.to - g.from);
      return Math.min(1, 6 * v, 6 * (1 - v)) * (0.6 + 0.5 * smooth(v * 9, i, 7));
    }) },
  ];
}

const OLD_BOARDS = 15;
/** Where boards of the old floor have gone, by their row, and from where to where. */
const HOLES: readonly { row: number; from: number; to: number }[] = [{ row: 5, from: -4.62, to: -4.3 }, { row: 11, from: -1.5, to: -0.35 }, { row: 13, from: -4.4, to: -3.1 }];
const ROW = (FRONT - 0.03 - IN.back + 0.04) / OLD_BOARDS;
const rowAt = (i: number) => IN.back - 0.04 + ROW * (i + 0.5);

/** What is underfoot in the old room: worn boards, each lying a little otherwise than the next, over bare earth. Beyond the partition there is only the earth. */
function ground(): Drawn[] {
  const out: Drawn[] = [
    { surface: "earthDark", geometry: toned(put(box(ROOM.right - ROOM.left, 0.03, FRONT - ROOM.back), [0, FLOOR - 0.058, (FRONT + ROOM.back) / 2]), 0.6) },
    // The earth has been trodden into low heaps beyond the partition.
    { surface: "earthDark", geometry: toned(sheet(18, 12, (u, v) => [SPLIT + 0.1 + u * (IN.right - SPLIT - 0.1), FLOOR - 0.043 + 0.024 * smooth(u * 5, v * 4, 2) * Math.min(1, 8 * u, 8 * (1 - u)), IN.back + v * (FRONT - IN.back)]), 0.72) },
  ];
  for (let i = 0; i < OLD_BOARDS; i++) {
    const splitAt = -4.65 + 4.4 * (0.3 + 0.4 * hash3(i, 4, 1));
    let spans: V2[] = [[IN.left - 0.03, splitAt - 0.006], [splitAt + 0.006, SPLIT + 0.05]];
    for (const h of HOLES) if (h.row === i) spans = spans.flatMap(([a, b]): V2[] => (h.to <= a || h.from >= b ? [[a, b]] : ([[a, h.from], [h.to, b]] as V2[]).filter(([p, q]) => q - p > 0.1)));
    for (const [a, b] of spans) {
      const tilt = (hash3(i, a, 5) - 0.5) * 0.016;
      out.push({ surface: "woodFloor", geometry: toned(put(board(b - a, ROW - 0.016 - 0.014 * hash3(i, a, 6), 0.03, 200 + i * 2 + (a < -4 ? 0 : 1), 0.006), [(a + b) / 2, FLOOR - 0.021 - 0.012 * hash3(i, a, 7), rowAt(i)], [tilt * 1.5, (hash3(i, a, 8) - 0.5) * 0.008, tilt * 0.12]), 0.62 + 0.2 * hash3(i, a, 9)) });
    }
  }
  return out;
}

/** The walls the game takes away are cut low, so that the room has an edge there, and what lies behind them is dark. */
function cutAway(): Drawn[] {
  const out: Drawn[] = [];
  for (const [a, b] of [[ROOM.left - 0.1, -3.6], [-0.8, ROOM.right + 0.1]] as const) {
    out.push({ surface: "logOld", geometry: toned(put(hewn(b - a, 0.16, 0.14, 0.03, 0.006), [(a + b) / 2, FLOOR + 0.03, FRONT + 0.05]), 0.6) });
    out.push({ surface: "dark", geometry: put(box(b - a, 0.02, house.walls[1]!.at - FRONT - 0.2), [(a + b) / 2, FLOOR + 0.02, (house.walls[1]!.at + FRONT) / 2]) });
  }
  return out;
}

/** A heap of blown snow, lying along x with its steep side to -z, its edge running out unevenly. */
export const drift = (long: number, wide: number, high: number, seed: number): BufferGeometry =>
  sheet(Math.max(8, Math.round(long * 9)), 9, (u, v) => {
    // Its outline draws in towards both ends.
    const ends = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
    const reach = wide * (0.25 + 0.75 * ends) * (0.65 + 0.7 * smooth(u * long * 2.6, seed, 1));
    const rise = Math.min(1, v * 5) * (1 - v) ** 1.6 * 1.5 * (0.3 + 0.7 * ends) * (0.6 + 0.8 * smooth(u * long * 1.8, seed, 5));
    return [(u - 0.5) * long, high * rise - 0.006, (v - 0.1) * reach];
  });

/** Snow the wind has blown in, under the gaps and under the shutter, against the walls. */
function blownIn(): Drawn[] {
  const west = (z: number, long: number, wide: number, high: number, i: number) => put(drift(long, wide, high, i), [IN.left + 0.03, FLOOR, z], [0, Math.PI / 2, 0]);
  const north = (x: number, long: number, wide: number, high: number, i: number) => put(drift(long, wide, high, i), [x, FLOOR, IN.back + 0.02]);
  return [west(OPENING.z, 1.35, 0.62, 0.11, 1), west(-1.9, 1.3, 0.5, 0.1, 2), west(0.72, 1.0, 0.36, 0.08, 3), north(1.5, 1.7, 0.5, 0.1, 4)].map((geometry) => ({ surface: "snowField", part: "snow", geometry }));
}

// What moves when the room is mended, piece by piece.

/** The kinds of piece, one drawing each. */
const KINDS = ["boardA", "boardB", "plank", "chink", "fresh"] as const;
const EACH = 10;
/** One row of floor to a new board, over the whole house beyond the partition, and three short ones where old ones had gone. */
const NEW_ROWS = OLD_BOARDS;
const LONG = IN.right + 0.03 - SPLIT;
/** How far the new boards may go back over the old ones. */
const OVER = 1.9;
/** From where on the old floor row `row`'s new one lies. */
const backTo = (row: number) => SPLIT - OVER * hash3(row, 3, 3);
const PLANKS = 10;
/** How high each board of the partition stands, from the back wall on. Most are broken off, so that they don't hide the room. */
const PLANK_TOP = [1.95, 1.5, 0.98, 0.82, 0.9, 0.72, 0.86, 0.95, 0.78, 0.88] as const;
const PLANK_WIDE = (FRONT - 0.04 - IN.back) / PLANKS;

/** How long the mending takes, in seconds, and when each kind of it sets off and how long one piece of it takes. */
export const MENDS = 6.4;
const WHEN = { chink: { from: 0.1, each: 0.34, takes: 0.75 }, fresh: { from: 1.5, each: 0.32, takes: 0.7 }, plank: { from: 2.5, each: 0.15, takes: 0.8 }, board: { from: 3.7, each: 0.09, takes: 0.95 } } as const;

const NONE: PiecePose = { at: [ROOM.right, FLOOR - 0.03, ROOM.back], turn: [0, 0, 0, 1], size: 0.001 };
const about = (axis: "x" | "y", angle: number): PiecePose["turn"] => (axis === "x" ? [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)] : [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)]);

/** Piece `i`: what it is, and which of its kind. */
const which = (i: number) => ({ kind: KINDS[i % KINDS.length]!, n: Math.floor(i / KINDS.length) });

function pieceAt(i: number, mended: boolean): PiecePose {
  const { kind, n } = which(i);
  if (kind === "boardA" || kind === "boardB") {
    const row = n * 2 + (kind === "boardA" ? 0 : 1);
    // Each runs out from where the partition stood, and back over the old floor, one further than the next, so that no line is left there. The last ones fill the holes in the old floor.
    const hole = HOLES[row - NEW_ROWS];
    // None goes in under the one that runs out over its hole: two boards at one height flicker.
    const [z, from, to] = row < NEW_ROWS ? [rowAt(row), mended ? backTo(row) : SPLIT, IN.right + 0.03] : hole ? [rowAt(hole.row), hole.from, Math.min(hole.to, backTo(hole.row) - 0.004)] : [0, 0, 0];
    if (from >= to) return NONE;
    const share = mended ? (to - from) / LONG : 0.002;
    return { at: [from + (LONG * share) / 2, FLOOR - 0.016, z], turn: [0, 0, 0, 1], size: [share, mended ? 1 : 0.5, 1] };
  }
  if (kind === "plank") {
    const high = PLANK_TOP[n]!;
    // It is built 1 m high, its foot at its origin. Mended, it has gone down through the floor.
    return { at: [SPLIT + 0.02 * (hash3(n, 1, 2) - 0.5), mended ? FLOOR - high - 0.04 : FLOOR - 0.03, IN.back + PLANK_WIDE * (n + 0.5)], turn: about("x", mended ? 0 : 0.05 * (hash3(n, 2, 2) - 0.5)), size: [1, high, PLANK_WIDE / 0.4 - 0.06 * hash3(n, 3, 2)] };
  }
  if (kind === "chink") {
    const g = GAPS[n];
    if (!g) return NONE;
    const long = g.to - g.from + 0.06;
    const share = mended ? long : 0.004;
    const along = g.from - 0.03 + share / 2;
    const at: V3 = g.wall === "back" ? [along, joint(g), BACK.at + 0.118] : [WEST.at + 0.118, joint(g), along];
    return { at, turn: g.wall === "back" ? [0, 0, 0, 1] : about("y", Math.PI / 2), size: [share, mended ? (g.wide * 1.45) / 0.1 : 0.4, 1] };
  }
  const r = ROTTEN[n];
  if (!r) return NONE;
  return { at: [(r.from + r.to) / 2, logHeight(BACK, r.course) + (mended ? 0 : 0.03), BACK.at + (mended ? 0.055 : -0.16)], turn: [0, 0, 0, 1], size: [r.to - r.from + 0.03, 1, 1] };
}

/** When a piece sets off, in seconds. */
function setsOff(i: number): { from: number; takes: number } {
  const { kind, n } = which(i);
  if (kind === "boardA" || kind === "boardB") return { from: WHEN.board.from + WHEN.board.each * (n * 2 + (kind === "boardA" ? 0 : 1)), takes: WHEN.board.takes };
  return { from: WHEN[kind].from + WHEN[kind].each * n, takes: WHEN[kind].takes };
}

const mending: Swarm = {
  kinds: () => {
    const fresh = log({ long: 1, up: LOG.rise * 0.53, deep: 0.135, seed: 77, bow: 0.003, tone: 1.08, sides: 10 });
    return [
      { surface: "woodPale", geometry: toned(board(LONG, ROW - 0.01, 0.03, 301, 0.003), 0.8) },
      { surface: "woodPale", geometry: toned(board(LONG, ROW - 0.016, 0.03, 302, 0.004), 0.92) },
      // A board of the partition, its top broken off aslant.
      { surface: "plankOld", geometry: toned(put(cut([[-0.19, 0], [0.19, 0], [0.188, 0.95], [0.1, 0.985], [0.04, 0.93], [-0.05, 1], [-0.12, 0.955], [-0.19, 0.975]], 0.04, [], 0.004), [0, 0, 0], [0, Math.PI / 2, 0]), (_x, y) => 0.6 + 0.3 * y) },
      // A strip of split wood that is driven into a gap: 1 m long.
      { surface: "woodPale", geometry: put(hewn(1, 0.1, 0.06, 0.02, 0.004)) },
      { surface: "woodPale", geometry: put(fresh.round, [-0.5, 0, 0]) },
    ];
  },
  count: KINDS.length * EACH,
  at: (i, state) => pieceAt(i, state === "new"),
  comes: (i, state, u) => {
    if (state !== "new") return ease(u);
    const { from, takes } = setsOff(i);
    return ease((u * MENDS - from) / takes);
  },
  shownIn: ["old", "new"],
};

const poorRoom: MadeThing = {
  id: "poor-room",
  name: "Poor farmhouse room, and the same mended",
  category: "building",
  settings: ["house"],
  draw: () => [...walls(), ...GAPS.flatMap(gapLight), ...ground(), ...cutAway(), ...blownIn()],
  states: {
    old: { label: "Old" },
    new: { label: "Mended and opened out", seconds: MENDS, parts: { snow: { at: [0, -0.07, 0], hidden: true }, gaps: { light: 0 } }, takes: { snow: 3, gaps: 1 }, waits: { snow: 0.6, gaps: 2.6 } },
  },
  swarm: mending,
  // Its floor and its own walls are the level's to stand on and walk into, as undrawn shapes.
  body: [{ at: [SPLIT, (FLOOR + TOP) / 2, (ROOM.back + FRONT) / 2], size: [0.06, TOP - FLOOR, FRONT - ROOM.back], in: ["old"] }],
  references: [
    seto1953("Bare log walls with dark open joints between the logs, their faces pale, and wide floorboards with worn knots"),
    kivisaare(3, "Sautare seest \"Anomanulk\", Vilo k, Taarka Kivisaare", 653180, "The bare room of a poor Seto house: an uneven earthen floor, and low walls of flattened logs"),
    kivisaare(1, "Sautare väljast, Vilo k, Taarka Kivisaare", 653178, "How snow lies in the joints between the logs of a wall"),
  ],
  changed: "A quarter of the partition's boards stand as high as a man and the rest are broken off at 0.7 to 1 m, so that they don't hide the room from above. The gaps between the logs are 7 to 9 cm, wider than any such wall had, so that they show. The walls that face the camera are cut low.",
  guessed: "The partition, the rotten logs, the snow that has blown in, and all of how the room is mended, which is a wonder.",
};

// ---- The shutter.

/** The shutter's origin is under its sill, at the wall's middle, and its front is the room's side. */
export const SILL = OPENING.high - OPENING.tall / 2 - 0.08;
const inSide = LOG.diameter / 2;
/** Its middle over its origin, where it hangs, and where its button sits. */
const MID = OPENING.high - SILL;
const HINGE: V3 = [OPENING.wide / 2 - 0.01, MID, 0.155];
const BUTTON: V3 = [-(OPENING.wide / 2 + 0.055), MID, 0.21];
const looseShutter: MadeThing = {
  id: "loose-shutter",
  name: "Loose shutter on a small window",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { wide, tall } = OPENING;
    const high = MID;
    const [low, top] = [high - tall / 2, high + tall / 2];
    const out: Drawn[] = [];
    for (const d of frame({ wide, high: tall, deep: 0.29, plank: 0.085, lintel: 0.09, seed: 21 })) out.push({ ...d, geometry: put(d.geometry, [0, low, 0]) });
    out.push({ surface: "plankOld", geometry: put(hewn(wide + 0.2, 0.07, 0.31, 0.012, 0.004), [0, low - 0.035, 0]) });
    // The leaf: three upright boards on two battens, a finger's breadth larger than its opening.
    const leaf: Drawn[] = [];
    const widths = [0.185, 0.15, 0.2];
    let x = -wide / 2 - 0.018;
    widths.forEach((w, i) => {
      leaf.push({ surface: "plankOld", geometry: toned(put(cut(boardOutline(tall + 0.03 - 0.012 * i, w - 0.005, 60 + i, 0.002), 0.03, [], 0.003), [x + w / 2, high, inSide + 0.055]), 0.95 + 0.12 * i) });
      x += w;
    });
    for (const y of [low + 0.1, top - 0.1]) {
      leaf.push({ surface: "woodPale", geometry: toned(put(hewn(wide - 0.05, 0.055, 0.028, 0.006, 0.002), [0.01, y, inSide + 0.083]), 0.8) });
      leaf.push({ surface: "ironWorn", geometry: put(hewn(0.17, 0.034, 0.008, 0.003, 0.001), [wide / 2 - 0.05, y + 0.055, inSide + 0.074]) });
    }
    out.push(...leaf.map((d) => ({ ...d, part: "leaf" })));
    // Its pins, and the wooden button that holds it: a thick block with blunt ends on a fat peg.
    for (const y of [low + 0.155, top - 0.045]) out.push({ surface: "ironWorn", geometry: rod([HINGE[0] + 0.012, y - 0.03, HINGE[2] + 0.012], [HINGE[0] + 0.012, y + 0.03, HINGE[2] + 0.012], 0.013, 0.013, 8) });
    const button: V2[] = [[-0.03, -0.1], [0.03, -0.1], [0.045, -0.075], [0.045, 0.075], [0.03, 0.1], [-0.03, 0.1], [-0.045, 0.075], [-0.045, -0.075]];
    out.push({ surface: "woodPale", part: "button", geometry: put(cut(button, 0.04, [], 0.005), BUTTON) });
    out.push({ surface: "woodDark", part: "button", geometry: rod([BUTTON[0], BUTTON[1], BUTTON[2]], [BUTTON[0], BUTTON[1], BUTTON[2] + 0.045], 0.026, 0.022, 7) });
    // Seen from outside, the room's fire shows in the chink along the free edge and over the top, and fills the window when it stands open.
    const outside = (x0: number, x1: number, y0: number, y1: number, part: string): Drawn => ({ surface: "paneGlow", part, geometry: toned(flatTone(sheet(8, 8, (u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, -inSide - 0.02], { flip: false })), (px, py) => Math.min(1, 9 * ((px - x0) / (x1 - x0)) + 0.35, 9 * ((x1 - px) / (x1 - x0)) + 0.35) * (0.75 + 0.25 * Math.min(1, (py - y0) * 6))) });
    out.push(outside(-wide / 2, -wide / 2 + 0.1, low, top, "chink"), outside(-wide / 2, wide / 2, low, top, "whole"));
    return out;
  },
  states: {
    ajar: { label: "Hangs ajar", seconds: 1.1, parts: { leaf: { turn: [0, 0.19, 0], about: HINGE }, whole: { light: 0 } }, stirs: { leaf: { every: 4.6, turn: [0, 0.07, 0] } } },
    swung: { label: "Swung in", seconds: 0.9, parts: { leaf: { turn: [0, 1.72, 0], about: HINGE }, chink: { light: 0 } } },
    shut: { label: "Shut and held", seconds: 0.6, parts: { button: { turn: [0, 0, Math.PI / 2], about: BUTTON }, chink: { light: 0 }, whole: { light: 0 } }, waits: { button: 0.55 } },
  },
  body: [{ at: [0, MID, 0.05], size: [0.7, 0.68, 0.36] }],
  references: [
    { title: "Leedri küla Roosi talu rehemaja aken (EVM F 27:2)", maker: "K. Tihase", year: "1958", collection: "Eesti Vabaõhumuuseum", url: `${MUIS}2557938`, licence: "CC BY 4.0", took: "A nearly square shutter of upright boards on two battens, on short iron hinges between two wide jambs let into the logs" },
    { title: "Aknaluuk. (MF _ 13:15 E 8:15)", maker: "maker not stated", year: "undated", collection: "Mõniste Talurahvamuuseum", url: `${MUIS}457160`, licence: "rights not determined", took: "Three boards of unlike width, 3 cm thick" },
    { title: "Ukse kinnitamine. Pöör ukse ees (ERM EJ 6:11)", maker: "Juhan Vasar", year: "1923", collection: ERM, url: `${MUIS}617492`, licence: "CC BY-NC 4.0", took: "The turn-button from Vaslamäe in Setomaa: a thick block about 20 cm long with blunt ends, on a fat peg through its middle" },
  ],
  changed: "Smaller than either shutter, at a height for a child, and swinging into the room. The turn-button is a door's.",
  guessed: "That a window of a poor house here had a shutter and no glass, and that it hung inside.",
};

// ---- The table.

/** Both lengths are as high, so that what stands on the first end stays where it is. */
export const TABLE = { high: 0.6, deep: 0.6, first: 0.82, more: 0.86, lengths: 3, thick: 0.035 } as const;
const TABLE_END = -TABLE.first / 2;
export const TABLE_LONG = TABLE.first + TABLE.lengths * TABLE.more;

function tableLength(from: number, long: number, less: number, seed: number, legs: readonly number[], old: boolean, part?: string): Drawn[] {
  const { high, deep, thick } = TABLE;
  const out: Drawn[] = [];
  const widths = [0.17, 0.235, 0.195];
  let z = -deep / 2;
  widths.forEach((w, i) => {
    out.push({ surface: old ? "wood" : "woodPale", part, geometry: put(board(long - 0.004, w - 0.004, thick, seed + i, old ? 0.004 : 0.0015), [from + long / 2, high - thick / 2 - less, z + w / 2]) });
    z += w;
  });
  const under = high - thick - less;
  // A shallow apron, so that a stool goes in under the end.
  for (const s of [1, -1]) out.push({ surface: old ? "wood" : "woodPale", part, geometry: toned(put(hewn(long - 0.02, 0.085, 0.026, 0.004, 0.0015), [from + long / 2, under - 0.0425, s * (deep / 2 - 0.05 - less * 4)]), 0.85) });
  for (const x of legs) for (const s of [1, -1]) out.push({ surface: old ? "wood" : "woodPale", part, geometry: toned(put(leg(under, 0.06, [0, 0], 0.82), [x, 0, s * (deep / 2 - 0.045 - less * 4)]), 0.9) });
  return out;
}

const longTable: MadeThing = {
  id: "long-table",
  name: "Table for one, and for five",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { first, more, lengths, high } = TABLE;
    const out = tableLength(TABLE_END, first, 0, 71, [TABLE_END + 0.06, -TABLE_END - 0.1], true);
    for (let k = 0; k < lengths; k++) out.push(...tableLength(-TABLE_END + k * more, more, 0.0015 * (k + 1), 75 + k * 3, [-TABLE_END + (k + 1) * more - (k === lengths - 1 ? 0.06 : 0.1)], false, `more-${k + 1}`));
    // Snow the draught has laid on it, by its back corner and off its edge.
    for (const [x, z, r, i] of [[0.24, -0.17, 0.13, 1], [-0.31, 0.2, 0.07, 2], [0.33, 0.1, 0.05, 3]] as const) out.push({ surface: "snowField", part: "snow", geometry: put(put(drift(r * 2.4, r * 1.7, 0.03, 90 + i), [0, 0, -r * 0.8]), [x, high, z]) });
    return out;
  },
  states: {
    short: { label: "Short, with snow on it", parts: Object.fromEntries(Array.from({ length: TABLE.lengths }, (_, k) => [`more-${k + 1}`, { at: [-(k + 1) * TABLE.more + 0.02, 0, 0], hidden: true } satisfies PartPose])) },
    long: { label: "Run out long", seconds: 2.4, parts: { snow: { at: [0, TABLE.high * 0.02, 0], scale: [0.5, 0.05, 0.5], about: [0.1, TABLE.high, 0], hidden: true } } },
  } satisfies Record<string, MadeState>,
  body: [
    { at: [0, TABLE.high - 0.05, 0], size: [TABLE.first, 0.1, TABLE.deep], in: ["short"] },
    { at: [TABLE_END + TABLE_LONG / 2, TABLE.high - 0.05, 0], size: [TABLE_LONG, 0.1, TABLE.deep], in: ["long"] },
    // Under it only its legs: a stool goes in there, and hands reach it.
    ...[TABLE_END + 0.06, -TABLE_END - 0.1].map((x): BodyBox => ({ at: [x, 0.25, -TABLE.deep / 2 + 0.05], size: [0.07, 0.5, 0.07] })),
    ...[TABLE_END + 0.06, -TABLE_END - 0.1].map((x): BodyBox => ({ at: [x, 0.25, TABLE.deep / 2 - 0.05], size: [0.07, 0.5, 0.07] })),
    { at: [(TABLE_LONG - 0.3) / 2 - TABLE_END, 0.25, 0], size: [TABLE_LONG - TABLE.first - 0.5, 0.5, 0.4], in: ["long"] },
  ],
  references: [seto1953("The table: a top of a few lengthwise boards that stands out over an apron, on squared legs that thin towards the floor")],
  changed: "Lower and narrower than a farm table, so that a child sees over it. Three lengths of table slide out of the first, one out of another.",
  guessed: "The measures, and how it grows, which is a wonder.",
};

// ---- The bed.

/** A man sits on its edge as on a bench: its straw is as high as the movement's seat. */
export const BED = { long: 1.95, deep: 0.76, high: 0.45 } as const;
const strawTop = (x: number, z: number) => BED.high - 0.02 + 0.028 * smooth(x * 4 + 2, z * 5, 3) - 0.03 * (Math.abs(z) / 0.38) ** 4;

const bedLow: MadeThing = {
  id: "bed-low",
  name: "Low bed of boards with straw and a sheepskin",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { long, deep } = BED;
    const out: Drawn[] = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) out.push({ surface: "woodDark", geometry: put(leg(0.4, 0.075, [0, 0], 0.92), [x * (long / 2 - 0.05), 0, z * (deep / 2 - 0.045)]) });
    // One thick plank along each side, hewn, and a lower one across each end.
    for (const z of [-1, 1]) out.push({ surface: "wood", geometry: put(hewn(long, 0.17, 0.045, 0.014, 0.005), [0, 0.325, z * (deep / 2 - 0.02)]) });
    for (const x of [-1, 1]) out.push({ surface: "wood", geometry: put(hewn(0.04, x < 0 ? 0.34 : 0.17, deep - 0.05, 0.012, 0.005), [x * (long / 2 - 0.02), x < 0 ? 0.41 : 0.325, 0]) });
    out.push({ surface: "straw", geometry: sheet(26, 12, (u, v) => {
      const [x, z] = [(u - 0.5) * (long - 0.07), (v - 0.5) * (deep - 0.07)];
      return [x, strawTop(x, z), z];
    }, { thick: 0.16 }) });
    // Straws that hang out over the front.
    for (let i = 0; i < 26; i++) {
      const r = (k: number) => hash3(i, k, 17);
      const x = -0.92 + 1.84 * r(1);
      const [a, l] = [(r(2) - 0.5) * 1.8, 0.1 + 0.12 * r(3)];
      const z = deep / 2 - 0.05;
      out.push({ surface: "hay", geometry: rod([x, strawTop(x, z) - 0.01, z], [x + Math.sin(a) * l, strawTop(x, z) - 0.01 - 0.05 * r(4), z + 0.045 + 0.03 * r(5)], 0.004, 0.003, 4) });
    }
    // The sheepskin under him, its wool up: a hide's outline, broader at both ends where its legs were, uneven all over.
    out.push({ surface: "linenCoarse", geometry: sheet(34, 20, (u, v) => {
      const [a, b] = [2 * u - 1, 2 * v - 1];
      const half = 0.3 + 0.055 * Math.cos(a * Math.PI * 1.9 + Math.PI) + 0.02 * (smooth(a * 5, Math.sign(b) * 3, 8) - 0.5);
      const x = -0.05 + a * (0.6 + 0.05 * Math.abs(b) ** 3 - 0.04 * smooth(b * 4, a, 9));
      const z = b * half * (1 - 0.35 * Math.max(0, Math.abs(a) - 0.82) * 4 * Math.abs(b));
      const edge = Math.max(Math.abs(a), Math.abs(b));
      return [x, strawTop(x, z) + 0.004 + 0.03 * (1 - edge ** 7) + 0.02 * smooth(x * 21, z * 21, 2) * (1 - edge ** 5), z];
    }) });
    // A sack of straw for his head.
    out.push({ surface: "sackCoarse", geometry: sheet(16, 12, (u, v) => {
      const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
      const c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * Math.cos(b) ** 0.6;
      const s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * Math.cos(b) ** 0.6;
      return [-0.76 + 0.15 * c, BED.high + 0.045 + 0.062 * Math.sin(b), 0.29 * s];
    }) });
    return out;
  },
  body: [{ at: [0, BED.high / 2, 0], size: [BED.long, BED.high, BED.deep] }],
  references: [
    kivisaare(4, "Sautare seest, ahju külg ja labasäng, Vilo k, Taarka Kivisaare t", 653181, "A low bunk of one thick hewn plank, with sacks and bundles on it for bedding"),
    seto1953("A plank for the bed's side, between posts"),
  ],
  changed: "It stands by itself. In the photograph the bunk is built in beside the oven.",
  guessed: "The straw, the sheepskin and the measures.",
};

// ---- The shelf and the bench.

/** Its open end is at -x. */
export const SHELF = { long: 0.95, deep: 0.34, high: 0.5 } as const;
const lowShelf: MadeThing = {
  id: "low-shelf",
  name: "Low shelf, open at one end",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { long, deep, high } = SHELF;
    const out: Drawn[] = [];
    for (const [y, tone] of [[high, 1.05], [0.2, 0.85]] as const) for (const s of [-1, 1]) out.push({ surface: "woodPale", geometry: toned(put(board(long, deep / 2 - 0.004, 0.032, 81 + s + y * 10, 0.003), [0, y - 0.016, s * (deep / 4)]), tone) });
    // One end is a board from the floor up. At the other two legs stand far back, so that hands go in under the top.
    out.push({ surface: "woodPale", geometry: toned(put(hewn(0.034, high - 0.032, deep, 0.006, 0.002), [long / 2 - 0.05, (high - 0.032) / 2, 0]), 0.9) });
    for (const s of [-1, 1]) out.push({ surface: "woodPale", geometry: toned(put(leg(high - 0.032, 0.045, [0, 0], 0.9), [-long / 2 + 0.26, 0, s * (deep / 2 - 0.035)]), 0.9) });
    return out;
  },
  states: COMES_UP,
  body: [{ at: [0, SHELF.high / 2, 0], size: [SHELF.long, SHELF.high, SHELF.deep], in: ["there"] }],
  references: [kivisaare(3, "Sautare seest \"Anomanulk\", Vilo k, Taarka Kivisaare", 653180, "Plain boards for bowls, one over another, let into a broad board at the end")],
  changed: "It stands on the floor, low enough for a child, where the one in the photograph hangs on the wall.",
  guessed: "Its open end, and the measures.",
};

export const BENCH = { long: 2.2, high: 0.45, deep: 0.28, thick: 0.045 } as const;
const longBench: MadeThing = {
  id: "long-bench",
  name: "Bench for a long table",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { long, high, deep, thick } = BENCH;
    const as = (from: SurfaceId, to: SurfaceId) => (d: Drawn): Drawn => (d.surface === from ? { ...d, surface: to } : d);
    return [{ surface: "woodPale" as const, geometry: put(board(long, deep, thick, 91, 0.004), [0, high - thick / 2, 0]) }, ...benchLegs(long / 2 - 0.24, high, thick, deep, 1), ...benchLegs(long / 2 - 0.24, high, thick, deep, -1)].map(as("wood", "woodPale"));
  },
  states: COMES_UP,
  body: [{ at: [0, BENCH.high / 2, 0], size: [BENCH.long, BENCH.high, 0.3], in: ["there"] }],
  references: [seto1953("The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top")],
  changed: "Longer, for three who sit side by side with room between them.",
  guessed: "The measures.",
};

// ---- The way in: from the snow up a bank, over the gallery and in at the door.

/** The doorway in the front wall, and the gallery before it, with the gap between its post and its right wall. */
const DOORWAY = { from: house.doors[0]!.from, to: house.doors[0]!.to, high: house.doors[0]!.top - ROOM.floor } as const;
const GALLERY = { left: house.floors[0]!.min[0] + 0.12, right: house.floors[0]!.max[0] - 0.12, end: house.floors[0]!.max[2], gap: -1.42 } as const;
/** Snow trodden to a slope before that gap, over the ground: its top as wide as `from` to `to`, and down to `foot`. It falls off to both sides too, over `side`. */
export const BANK = { from: -2.75, to: -0.55, top: GALLERY.end + 0.02, foot: GALLERY.end + 0.86, side: 0.8, high: ROOM.floor } as const;
/** How high it is at a place, which nobody has to climb. */
export const bankAt = (x: number, z: number): number => {
  const down = (BANK.foot - z) / (BANK.foot - BANK.top);
  const aside = Math.min(x - BANK.from + BANK.side, BANK.to + BANK.side - x) / BANK.side;
  return BANK.high * Math.max(0, Math.min(1, down, aside));
};

/** Light on a floor, a wall or snow: `at` lays it out, and `tone` says how much falls at a place. */
const fallen = (surface: SurfaceId, steps: V2, at: (u: number, v: number) => V3, tone: (x: number, y: number, z: number) => number, flip = false): Drawn => ({ surface, geometry: toned(flatTone(sheet(steps[0], steps[1], at, { flip })), (x, y, z) => Math.min(1, Math.max(0, tone(x, y, z)))) });
const fades = (from: number, to: number, x: number) => ease((x - from) / (to - from));

const doorway: MadeThing = {
  id: "farmhouse-doorway",
  name: "Door frame and gallery of the farmhouse, in the light from the snow",
  category: "building",
  settings: ["house", "yard"],
  draw: () => {
    const { from, to, high } = DOORWAY;
    // Slight, so that whoever stands behind a post still shows. Each is a part of its own, or it would count as wide as a cell of what hides Elli (../cover.ts).
    const [wide, deep] = [0.07, 0.08];
    const front = FRONT + deep / 2;
    const jambs = [from - wide / 2, to + wide / 2];
    const pale = (g: BufferGeometry, tone: number, part?: string): Drawn => ({ surface: "plankOld", geometry: toned(g, tone), ...(part && { part }) });
    return [
      ...jambs.map((x, i) => pale(put(hewn(wide, high + 0.02, deep, 0.01, 0.004), [x, high / 2, FRONT]), 1.25, i ? "post-right" : "post-left")),
      pale(put(hewn(to - from + 2 * wide + 0.14, 0.09, deep, 0.012, 0.005), [(from + to) / 2, high + 0.05, FRONT]), 1.3, "lintel"),
      // The sill, trodden pale.
      pale(put(hewn(to - from, 0.05, deep + 0.06, 0.012, 0.004), [(from + to) / 2, FLOOR - 0.012, FRONT + 0.01]), 1.4),
      // The wall goes away with the room's others, but for its lowest log on both sides of the door.
      ...([[GALLERY.left, from - wide], [to + wide, GALLERY.right]] as const).map(([a, b]) => pale(put(hewn(b - a, 0.17, 0.2, 0.05, 0.008), [(a + b) / 2, 0.085, FRONT]), 0.85)),
      // On what faces the snow, and over the gallery's boards, most at the gap by its post.
      ...jambs.map((x) => fallen("snowLightFallen", [1, 6], (u, v) => [x + (u - 0.5) * (wide - 0.02), 0.01 + v * high, front + 0.012], (_x, y) => 0.75 - 0.2 * y, true)),
      ...jambs.map((x) => fallen("snowLightFallen", [1, 6], (u, v) => [x + wide / 2 + 0.008, 0.01 + v * high, front - u * deep], (_x, y) => 0.45 - 0.15 * y, true)),
      fallen("snowLightFallen", [6, 1], (u, v) => [from - wide - 0.05 + u * (to - from + 2 * wide + 0.1), high + 0.012 + v * 0.076, front + 0.012], () => 0.5, true),
      fallen("snowLightFallen", [22, 14], (u, v) => [GALLERY.left + u * (GALLERY.right - GALLERY.left), 0.012, FRONT + 0.12 + v * (GALLERY.end - FRONT - 0.13)], (x, _y, z) => 1.15 - 0.6 * Math.hypot((x - GALLERY.gap) * 0.75, z - GALLERY.end) ),
    ];
  },
  body: [
    { at: [(DOORWAY.from + DOORWAY.to) / 2, DOORWAY.high / 2, FRONT], size: [DOORWAY.to - DOORWAY.from + 0.2, DOORWAY.high, 0.2] },
  ],
  references: [],
  changed: "",
  guessed: "All of it, to fit the house's doorway: the frame is paler and broader than such a door had, so that the way out shows from above, and how far the snow's light reaches in.",
};

/** How high the shut door is drawn from inside, where the wall it is in goes away: as high as a girl's waist, so that it hides nobody. */
const LOW_DOOR = 0.62;
const lowDoor: MadeThing = {
  id: "farmhouse-door-low",
  name: "Shut door of the farmhouse, cut low",
  category: "building",
  settings: ["house"],
  draw: () => {
    const { from, to } = DOORWAY;
    const wide = (to - from) / 4;
    return [
      ...[0, 1, 2, 3].map((i): Drawn => ({ surface: "plankOld", part: "leaf", geometry: toned(put(hewn(wide - 0.012, LOW_DOOR - 0.03 * hash3(i, 2, 7), 0.045, 0.01, 0.004), [from + (i + 0.5) * wide, LOW_DOOR / 2 + 0.02, FRONT]), 1.05 + 0.12 * (i % 2)) })),
      { surface: "plankOld", part: "leaf", geometry: toned(put(hewn(to - from - 0.08, 0.1, 0.03, 0.01, 0.004), [(from + to) / 2, 0.36, FRONT - 0.035]), 1.3) },
    ];
  },
  states: { shut: { label: "Shut" }, open: { label: "Open", seconds: 0.25, parts: { leaf: { hidden: true } } } },
  body: [{ at: [(DOORWAY.from + DOORWAY.to) / 2, LOW_DOOR / 2, FRONT], size: [DOORWAY.to - DOORWAY.from, LOW_DOOR, 0.08] }],
  references: [],
  changed: "",
  guessed: "All of it: plain boards, as the house's own door has.",
};

const trodden: MadeThing = {
  id: "trodden-bank",
  name: "Snow trodden to a slope before a gallery",
  category: "terrain",
  settings: ["yard"],
  draw: () => {
    const { from, to, side, top, foot } = BANK;
    const [x0, x1, z1] = [from - side - 0.12, to + side + 0.12, foot + 0.14];
    const rough = (x: number, z: number) => 0.02 * (smooth(x * 4, z * 4, 5) - 0.5);
    // Up the middle feet have gone, and beside that it is higher and softer.
    const path = (x: number) => fades(0.62, 0.34, Math.abs(x - GALLERY.gap));
    return [
      { surface: "snowTrodden", geometry: toned(sheet(34, 14, (u, v) => {
        const [x, z] = [x0 + u * (x1 - x0), top - 0.03 + v * (z1 - top + 0.03)];
        const y = bankAt(x, z);
        return [x, y > 0 ? y + rough(x, z) * Math.min(1, y * 9) + 0.012 : -0.03, z];
      }), (x) => 1.2 - 0.14 * path(x)) },
    ];
  },
  body: [{ at: [(BANK.from + BANK.to) / 2, 0.1, (BANK.top + BANK.foot) / 2], size: [BANK.to - BANK.from, 0.2, BANK.foot - BANK.top] }],
  references: [],
  changed: "",
  guessed: "All of it: a slope that a child walks up from the front and from both sides.",
};

/** Along the way from the door: its middle and half its width at `z`, and how high the floor or the snow is there over the ground. */
const wayAt = (z: number) => {
  const mid = (DOORWAY.from + DOORWAY.to) / 2;
  return { x: mid + (GALLERY.gap - mid) * ease((z - FRONT) / (GALLERY.end - FRONT)), half: 0.4 + 0.16 * Math.max(0, z - GALLERY.end), y: z <= GALLERY.end ? ROOM.floor : bankAt(GALLERY.gap, z) + 0.02 };
};
const doorwayFire: MadeThing = {
  id: "farmhouse-door-fire",
  name: "Firelight from the farmhouse's open door, over its gallery and the snow",
  category: "building",
  settings: ["yard"],
  draw: () => {
    const far = BANK.foot + 1.5;
    const lay = (near: number, to: number, rows: number) => fallen("lightFallen", [14, rows], (u, v) => {
      const z = near + v * (to - near);
      const { x, half, y } = wayAt(z);
      return [x + (u - 0.5) * 2 * half, y + 0.018, z];
    }, (x, _y, z) => {
      const { x: mid, half } = wayAt(z);
      return fades(0, 0.3, 1 - Math.abs(x - mid) / half) * fades(0, 1.7, far - z) * 1.2;
    });
    return [lay(FRONT - 0.1, GALLERY.end - 0.005, 12), lay(GALLERY.end + 0.01, far, 16)];
  },
  body: [{ at: [-1.7, 0.24, 3.2], size: [1, 0.48, 3.4] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};
const doorwaySnow: MadeThing = {
  id: "farmhouse-door-snowlight",
  name: "Light from the snow in at the farmhouse's open door",
  category: "building",
  settings: ["house"],
  draw: () => {
    const mid = (DOORWAY.from + DOORWAY.to) / 2;
    const [near, far] = [FRONT + 0.14, FRONT - 2.3];
    const half = (z: number) => 0.41 + 0.1 * (near - z);
    return [
      fallen("snowLightFallen", [14, 16], (u, v) => [mid + (u - 0.5) * 2 * half(near + v * (far - near)), 0.022, near + v * (far - near)], (x, _y, z) => 1.3 * fades(0, 0.3, 1 - Math.abs(x - mid) / half(z)) * fades(0, 1.9, z - far), true),
      // And once more over the gallery, on the way to it.
      fallen("snowLightFallen", [12, 12], (u, v) => {
        const z = FRONT + 0.14 + v * (GALLERY.end - FRONT - 0.15);
        const { x, half: h } = wayAt(z);
        return [x + (u - 0.5) * 2 * h, 0.018, z];
      }, (x, _y, z) => fades(0, 0.35, 1 - Math.abs(x - wayAt(z).x) / wayAt(z).half)),
    ];
  },
  states: { in: { label: "In at the open door", seconds: 0.5 }, "shut-out": { label: "Shut out", parts: { body: { light: 0 } } } },
  body: [{ at: [-2, 0.01, 1], size: [1, 0.02, 3.6] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};

// ---- The windows from the yard.

/** The two that look on the yard, by their middles, and the wall they are in. */
export const YARD_WINDOWS = house.windows.filter((w) => w.axis === "x").map((w) => ({ x: (w.from + w.to) / 2, z: w.at }));
/** The panes' foot over the house's floor, where their origin is. */
export const HOME_PANES = house.windows.find((w) => w.axis === "x")!.bottom - 0.05;
const farmhousePanes: MadeThing = {
  id: "farmhouse-panes",
  name: "Light in the two windows of the farmhouse",
  category: "building",
  settings: ["house", "yard"],
  draw: () =>
    house.windows.filter((w) => w.axis === "x").map((w, i): Drawn => {
      const [wide, tall] = [w.to - w.from, w.top - w.bottom];
      return { surface: "paneGlow", part: "lit", geometry: toned(flatTone(sheet(10, 10, (u, v) => [w.from + u * wide, w.bottom - HOME_PANES + v * tall, w.at + 0.03], { flip: true })), (x, y) => 0.6 + 0.28 * (1 - (y - w.bottom + HOME_PANES) / tall) + 0.16 * (smooth(x * 3, y * 3, 6 + i) - 0.5)) };
    }),
  states: {
    dark: { label: "Dark", seconds: 1, parts: { lit: { light: 0 } } },
    lit: { label: "Lit", seconds: 1 },
  },
  body: house.windows.filter((w) => w.axis === "x").map((w) => ({ at: [(w.from + w.to) / 2, (w.bottom + w.top) / 2 - HOME_PANES, w.at + 0.03], size: [w.to - w.from, w.top - w.bottom, 0.02] })),
  references: [],
  changed: "They fit the sashes of the catalogue's farmhouse.",
  guessed: "How bright they are.",
};

export default [poorRoom, looseShutter, longTable, bedLow, lowShelf, longBench, doorway, lowDoor, trodden, doorwayFire, doorwaySnow, farmhousePanes];
