// A robbers' house deep in a forest: a tall house of logs that nobody gets into from the ground. Its
// lower floor is a blind store of heavy logs. Above it a gallery runs along the front on beams that
// stick out of the wall, and behind that is the one door. The stair up to the gallery can be drawn
// up. Upstairs are an entry with a ladder to the loft, and a room on either side of it.

import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeState, MadeThing, PartPose } from "../contract";
import { ball, cut, hewn, merged, put, rod, uneven, type Drawn, type V2, type V3 } from "../kit";
import { beam, between, courses, frame, logWall, moved, pitched, plankDoor, roofPoles, thatchRidge, thatchSlope, toned } from "../logs";

/** The middles of the outer walls, and of the two walls that make three rooms of the upper floor. */
const X = 4.8;
const Z = 3;
const ROOMS = [-1.5, 1.3] as const;
/** The floor of the upper rooms and the gallery, and the top of the walls. */
const FLOOR = 2.3;
const TOP = 5.55;
/** The gallery: its two ends, and its outer edge. */
const GALLERY = { from: -1.75, to: 5, edge: 4.42 };
/** The one door: its middle, how wide and how high it is. */
const DOOR = { x: -0.1, wide: 0.98, high: 1.98 };
/** The doors between the rooms, along z: from the entry to the left room, and to the right one. */
const INNER: readonly V2[] = [[0.1, 1.1], [0.7, 1.7]];
/** The stair: from the ground on the left up to the gallery's end, its middle and half its width. */
const STAIR = { run: 2.96, steps: 16, z: 3.8, half: 0.5 };
const FOOT = GALLERY.from - STAIR.run;
/** The roof: how steep, how far it reaches in front and at the gables, and the height its poles' tops meet at. */
const ROOF = { pitch: 0.7, reach: 3.95, ends: 5.42, y: 8.34, thick: 0.3 };
/** The loft over the back of the entry: its floor, and its open edge. */
const LOFT = { y: 4.72, edge: -1.35 };

/** The logs' heights in the front and the back wall, and between them in the walls that cross those. */
const LOW = courses(0.02, FLOOR - 0.2, 0.33, 3);
const HIGH = [...courses(FLOOR - 0.2, FLOOR + DOOR.high, 0.26, 5), ...courses(FLOOR + DOOR.high, TOP, 0.255, 7).slice(1)];
const CROSS = between([...LOW, ...HIGH.slice(1)]);
const CROSS_LOW = CROSS.slice(0, LOW.length + 1);
const CROSS_HIGH = CROSS.slice(LOW.length);
/** A course to cut a small window through, about as high as a man's eyes. */
const PEEP = HIGH.findIndex((y) => y > FLOOR + 1.2);
/** Walls that are hidden to look in stay this high. */
const STUB = FLOOR + 0.3;
const over = (part: string) => (y: number) => (y > STUB ? part : undefined);

/** Weathered outside, and paler where the walls are seen from the rooms. */
const DARK = 0.84;
const PALE = 1;

function walls(out: Drawn[]): void {
  const past: V2 = [0.32, 0.32];
  // The store below, of the heaviest logs.
  for (const z of [Z, -Z]) out.push(...logWall({ runs: "x", at: z, from: -X, to: X, lines: LOW, deep: 0.175, past, seed: 11 + z, tone: DARK }));
  for (const x of [X, -X]) out.push(...logWall({ runs: "z", at: x, from: -Z, to: Z, lines: CROSS_LOW, deep: 0.175, past, seed: 21 + x, tone: DARK }));
  // The rooms above it.
  const [peepLow, peepHigh] = [HIGH[PEEP]!, HIGH[PEEP + 1]!];
  const peeps = [-3.2, 3.1].map((x) => ({ from: x - 0.24, to: x + 0.24, low: peepLow, high: peepHigh }));
  // Cut wider than the door, so that the frame's planks take the logs' ends in.
  const door = { from: DOOR.x - DOOR.wide / 2 - 0.08, to: DOOR.x + DOOR.wide / 2 + 0.08, low: FLOOR - 0.1, high: FLOOR + DOOR.high };
  out.push(...logWall({ runs: "x", at: Z, from: -X, to: X, lines: HIGH, past, holes: [door, ...peeps], part: over("front"), foot: 0, seed: 14, tone: DARK }));
  out.push(...logWall({ runs: "x", at: -Z, from: -X, to: X, lines: HIGH, past, foot: FLOOR - 0.5, seed: 8, tone: PALE }));
  out.push(...logWall({ runs: "z", at: X, from: -Z, to: Z, lines: CROSS_HIGH, past, part: over("right"), foot: 0, seed: 26, tone: DARK }));
  out.push(...logWall({ runs: "z", at: -X, from: -Z, to: Z, lines: CROSS_HIGH, past, foot: FLOOR - 0.5, seed: 16, tone: PALE }));
  // The walls between the rooms show outside as two more rows of log ends.
  ROOMS.forEach((x, i) => {
    const [from, to] = INNER[i]!;
    out.push(...logWall({ runs: "z", at: x, from: -Z, to: Z, lines: CROSS_HIGH, deep: 0.115, past: [0.25, 0.25], holes: [{ from: from - 0.05, to: to + 0.05, low: FLOOR - 0.1, high: FLOOR + DOOR.high }], part: over("partitions"), foot: FLOOR - 0.5, seed: 33 + i, tone: PALE }));
    out.push(...moved(frame({ wide: to - from, high: DOOR.high, deep: 0.27, plank: 0.1, seed: 40 + i }), [x, FLOOR, (from + to) / 2], [0, Math.PI / 2, 0], "partitions"));
  });
  // The gables, up into the roof, with a hole for the smoke.
  for (const side of [1, -1]) {
    const reach = (y: number) => Math.max(0.1, (ROOF.y - 0.2 - y) / Math.tan(ROOF.pitch));
    out.push(...logWall({ runs: "z", at: side * X, from: -Z, to: Z, lines: courses(TOP, ROOF.y - 0.42, 0.25, 9), ends: (y) => [-reach(y), reach(y)], holes: [{ from: -0.2, to: 0.2, low: 7.0, high: 7.2 }], part: () => "roof", foot: 0, seed: 50 + side, tone: DARK }));
    out.push({ surface: "dark", geometry: put(hewn(0.02, 0.6, 0.7, 0.002, 0), [side * (X - 0.15), 7.1, 0]), part: "roof" });
  }

  out.push(...moved(frame({ wide: DOOR.wide, high: DOOR.high, deep: 0.36, plank: 0.17, lintel: 0.21, seed: 3 }), [DOOR.x, FLOOR, Z], [0, 0, 0], "front"));
  // Its threshold stays when the wall over it is hidden.
  out.push({ surface: "plankOld", geometry: put(hewn(DOOR.wide + 0.16, 0.09, 0.3, 0.012, 0.004), [DOOR.x, FLOOR - 0.03, Z]) });
  for (const p of peeps) {
    const wide = p.to - p.from;
    out.push(...moved(frame({ wide: wide - 0.12, high: p.high - p.low - 0.07, deep: 0.3, plank: 0.07, lintel: 0.075, sill: 0.05, seed: 61 }), [(p.from + p.to) / 2, p.low - 0.01, Z], [0, 0, 0], "front"));
    out.push({ surface: "dark", geometry: put(hewn(wide + 0.1, 0.4, 0.02, 0.002, 0), [(p.from + p.to) / 2, (p.low + p.high) / 2, Z - 0.145]), part: "front" });
  }
  out.push(...moved(plankDoor({ wide: DOOR.wide - 0.02, high: DOOR.high - 0.04, thick: 0.05, pull: [0.13, 1], seed: 8, tone: 0.42 }), [DOOR.x - DOOR.wide / 2 + 0.01, FLOOR + 0.03, Z + 0.02], [0, 0, 0], "door"));

  // Field stones under the lowest logs.
  const random = mulberry32(77);
  const stones = [];
  for (const [x, z, r] of [[-X, Z, 0.3], [X, Z, 0.32], [-X, -Z, 0.28], [X, -Z, 0.3], [-2.4, Z, 0.2], [2.6, -Z, 0.2], [X, -1.1, 0.2], [X, 1.2, 0.18], [-X, 0.4, 0.2], [-1, -Z, 0.18]] as const) {
    stones.push(put(ball(r, [1.25, 0.62, 1.05], 0.16, 2), [x + Math.sign(x) * 0.1, 0.02, z + Math.sign(z) * 0.1], [0, random() * 6, 0]));
  }
  out.push({ surface: "fieldstone", geometry: toned(merged(stones), 0.75) });
}

/** The gallery: beams out of the wall, boards along them, a log at the edge and a rail of plain poles. */
function gallery(out: Drawn[]): void {
  const { from, to, edge } = GALLERY;
  for (const [i, x] of [from + 0.14, 0.05, 1.75, 3.4, to - 0.18].entries()) {
    out.push(...beam([x, FLOOR - 0.2, Z - 0.3], [x, FLOOR - 0.2, edge + 0.17], 0.13, { seed: 70 + i, tone: 0.9 }));
  }
  out.push(...beam([from - 0.1, FLOOR - 0.045, edge - 0.02], [to + 0.12, FLOOR - 0.045, edge - 0.02], 0.085, { seed: 77, taper: 0.08 }));
  const boards = [];
  const [z0, z1] = [Z + 0.12, edge - 0.09];
  for (let i = 0; i < 5; i++) {
    const w = (z1 - z0) / 5;
    const split = from + 0.05 + (to - from) * (0.35 + 0.3 * hash3(i, 3, 1));
    for (const [a, b] of [[from - 0.03 + 0.05 * hash3(i, 1, 1), split], [split + 0.006, to + 0.02 - 0.05 * hash3(i, 2, 1)]] as const) {
      boards.push(put(hewn(b - a, 0.055, w - 0.006, 0.008, 0.003), [(a + b) / 2, FLOOR - 0.03 + 0.006 * (hash3(i, a, 4) - 0.5), z0 + (i + 0.5) * w]));
    }
  }
  out.push({ surface: "plankOld", geometry: toned(merged(boards), 0.92) });

  const poles = [];
  const posts = [from + 0.06, -0.15, 1.6, 3.3, to - 0.05];
  posts.forEach((x, i) => poles.push(rod([x, FLOOR - 0.12, edge - 0.02], [x + 0.03 * (hash3(i, 5, 5) - 0.5), FLOOR + 0.98 + 0.12 * hash3(i, 6, 5), edge], 0.052, 0.042, 8, 0.006)));
  for (const [i, y] of [0.88, 0.47].entries()) {
    poles.push(rod([from - 0.12, FLOOR + y, edge + 0.075], [to + 0.2, FLOOR + y + 0.04 - 0.07 * i, edge + 0.07], 0.045, 0.036, 8, 0.007));
    poles.push(rod([to - 0.03, FLOOR + y - 0.05, edge + 0.15], [to + 0.01, FLOOR + y - 0.03, Z + 0.1], 0.042, 0.036, 8, 0.006));
  }
  out.push({ surface: "logOld", geometry: toned(merged(poles), 1.12) });

  // Long logs stacked under it, in their bark.
  for (const [i, [z, y, r, a, b]] of ([[3.42, 0.17, 0.18, -1.3, 4.5], [3.79, 0.15, 0.16, -1.05, 4.75], [4.13, 0.16, 0.17, -1.4, 4.3], [3.61, 0.45, 0.16, -1.2, 4.2], [3.97, 0.44, 0.17, -0.8, 4.62], [3.78, 0.73, 0.15, -1.1, 4.4]] as const).entries()) {
    out.push(...beam([a, y, z], [b, y - 0.02, z + 0.02], r, { seed: 90 + i, taper: 0.16, surface: "bark" }));
  }
}

/** The stair, where it stands: two planks on edge, and treads let through them, their ends sticking out on both sides. */
function stair(out: Drawn[]): void {
  const { run, steps, z, half } = STAIR;
  const slope = Math.atan2(FLOOR, run);
  for (const side of [1, -1]) {
    // Its ends are cut level, to stand on the ground and lie against the gallery. The plank is made upright, along its grain.
    const [c, s] = [Math.cos(slope), Math.sin(slope)];
    const at = (x: number, y: number): V2 => [x * s - y * c, x * c + y * s];
    const shape = [at(0.05, 0), at(0.33, 0), at(run - 0.02, FLOOR - 0.2), at(run - 0.02, FLOOR + 0.02), at(run - 0.1, FLOOR + 0.02), at(0, 0.09)];
    const g = uneven(cut(shape, 0.07, [], 0.008), 0.005, 4);
    g.computeVertexNormals();
    out.push({ surface: "plankOld", geometry: put(g, [FOOT, 0, z + side * (half - 0.1)], [0, 0, slope - Math.PI / 2]), part: "stair" });
  }
  const treads = [];
  for (let i = 0; i < steps; i++) {
    const deep = run / steps + 0.05;
    const g = hewn(2 * half - 0.02 + 0.06 * hash3(i, 2, 9), 0.05, deep, 0.008, 0.003);
    treads.push(put(put(g, [0, 0, 0], [0, Math.PI / 2, 0]), [FOOT + ((i + 0.5) * run) / steps - 0.012, ((i + 1) * FLOOR) / steps - 0.024, z], [0, 0.03 * (hash3(i, 1, 9) - 0.5), 0.02 * (hash3(i, 4, 9) - 0.5)]));
  }
  out.push({ surface: "plankOld", geometry: toned(merged(treads), 1.06), part: "stair" });
}

/** Thatch on poles and rafters, a ridge held down with crossed poles, and logs that stick out to carry the front eaves. */
function roof(out: Drawn[]): void {
  const long = 2 * ROOF.ends;
  for (const back of [false, true]) {
    const down = (back ? ROOF.reach - 0.12 : ROOF.reach) / Math.cos(ROOF.pitch);
    const seed = back ? 8 : 5;
    out.push(...pitched([...roofPoles({ long: long - 0.16, down: down - 0.05, seed, each: 0.62, rafter: 1.7 }), ...thatchSlope({ long, down, seed, thick: ROOF.thick })], ROOF.pitch, ROOF.y, back, "roof"));
  }
  out.push(...moved(thatchRidge({ long: long + 0.06, pitch: ROOF.pitch, seed: 6 }), [0, ROOF.y + ROOF.thick / Math.cos(ROOF.pitch) - 0.12, 0], [0, 0, 0], "roof"));
  const z = Z + 0.66;
  const y = ROOF.y - z * Math.tan(ROOF.pitch) - 0.36;
  out.push(...moved(beam([-X - 0.45, y, z], [X + 0.45, y + 0.01, z], 0.1, { seed: 120, taper: 0.1 }), [0, 0, 0], [0, 0, 0], "roof"));
  for (const [i, x] of [-X, ...ROOMS, X].entries()) {
    for (const [k, out_] of [[0, 0.17], [1, -0.06]] as const) {
      out.push(...moved(beam([x, y - 0.22 - 0.24 * k, Z - 0.1], [x, y - 0.22 - 0.24 * k, z + out_], 0.125, { seed: 124 + 2 * i + k }), [0, 0, 0], [0, 0, 0], "roof"));
    }
  }
}

/** A bench built along a wall: a thick plank on blocks of log. */
function bench(from: V3, to: V3, seed: number): Drawn[] {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz);
  const turn = -Math.atan2(dz, dx);
  const out: Drawn[] = [{ surface: "plankOld", geometry: put(put(hewn(long, 0.07, 0.4, 0.014, 0.006), [long / 2, 0.42, 0]), from, [0, turn, 0]) }];
  const n = Math.max(2, Math.round(long / 1.3) + 1);
  for (let i = 0; i < n; i++) {
    const x = 0.22 + ((long - 0.44) * i) / (n - 1);
    out.push(...moved(beam([x, 0, 0.02], [x, 0.39, 0.02], 0.125 + 0.02 * hash3(seed, i, 1), { seed: seed + i }), from, [0, turn, 0]));
  }
  return out;
}

const OVEN = { x: 2.28, z: -2.02, wide: 1.6, deep: 1.6, high: 1.62 };

/** An old smoke oven: a thick block of clay with stepped shoulders and a deep arched mouth, on stones. It has no chimney. */
function oven(): Drawn[] {
  const w = OVEN.wide / 2;
  const h = OVEN.high;
  const outline: V2[] = [[-w, 0], [w, 0], [w + 0.02, 0.6], [w - 0.02, 1.08], [w - 0.13, 1.12], [w - 0.15, 1.26], [w - 0.28, 1.31], [w - 0.31, 1.46], [w - 0.46, 1.5], [w - 0.5, h], [-w + 0.46, h - 0.02], [-w + 0.42, 1.48], [-w + 0.29, 1.44], [-w + 0.26, 1.3], [-w + 0.14, 1.26], [-w + 0.11, 1.1], [-w, 1.06], [-w - 0.02, 0.5]];
  const arch = (a: number, foot: number, top: number): V2[] => [[-a, foot], ...Array.from({ length: 11 }, (_, i): V2 => {
    const t = Math.PI * (1 - i / 10);
    return [Math.cos(t) * a, foot + 0.26 + Math.sin(t) * (top - foot - 0.26)];
  }), [a, foot]];
  const mouth = arch(0.45, 0.5, 1.2);
  const lined = arch(0.455, 0.495, 1.205).reverse();
  const block = uneven(cut(outline, OVEN.deep, [mouth], 0.025), 0.012, 3);
  block.computeVertexNormals();
  const d = OVEN.deep / 2;
  const out: Drawn[] = [{ surface: "clayOven", geometry: block }];
  // Its mouth is black with soot inside, and round the edge outside.
  const lining = cut(lined, OVEN.deep - 0.04, [arch(0.4, 0.55, 1.14)]);
  out.push({ surface: "soot", geometry: put(lining, [0, 0, 0.015]) });
  out.push({ surface: "soot", geometry: put(hewn(0.95, 0.8, 0.05, 0.004, 0), [0, 0.86, -d + 0.09]) });
  out.push({ surface: "ash", geometry: toned(put(hewn(0.76, 0.03, 1.1, 0.01, 0.006), [0, 0.555, -0.05]), 0.5) });
  // A hearth of flat stones before it.
  for (const [x, r] of [[-0.55, 0.3], [0.02, 0.33], [0.58, 0.28]] as const) out.push({ surface: "fieldstone", geometry: toned(put(ball(r, [1, 0.13, 0.85], 0.12, 2), [x, 0.02, d + 0.24], [0, x * 4, 0]), 0.6) });
  return out;
}

function inside(out: Drawn[]): void {
  // The floor of the upper rooms, over the solid store.
  const boards = [];
  const n = 34;
  const [x0, x1] = [-X + 0.08, X - 0.08];
  for (let i = 0; i < n; i++) {
    const w = (x1 - x0) / n;
    const g = put(hewn(w - 0.004, 0.05, 2 * Z - 0.14, 0.006, 0.0025), [x0 + (i + 0.5) * w, FLOOR - 0.026 + 0.006 * (hash3(i, 4, 2) - 0.5), 0]);
    boards.push(toned(g, (x, _y, z) => {
      const near = Math.min(Z - 0.15 - Math.abs(z), X - 0.15 - Math.abs(x), ...ROOMS.map((r) => Math.abs(x - r) - 0.12));
      return 0.62 + 0.3 * Math.min(1, Math.max(0, near) / 0.6);
    }));
  }
  out.push({ surface: "plankOld", geometry: merged(boards) });
  out.push({ surface: "dark", geometry: put(hewn(2 * X - 0.1, 0.02, 2 * Z - 0.1, 0.002, 0), [0, FLOOR - 0.075, 0]) });

  // Benches along the walls, and the oven in the corner of the right room.
  out.push(...bench([-X + 0.16, FLOOR, -Z + 0.34], [ROOMS[0] - 0.14, FLOOR, -Z + 0.34], 140));
  out.push(...bench([-X + 0.35, FLOOR, 2.3], [-X + 0.35, FLOOR, -Z + 0.58], 150));
  out.push(...bench([OVEN.x + OVEN.wide / 2 + 0.08, FLOOR, -Z + 0.34], [X - 0.16, FLOOR, -Z + 0.34], 160));
  out.push(...moved(oven(), [OVEN.x, FLOOR, OVEN.z]));

  // The loft over the back of the entry: boards on two beams, the front one on posts, and a ladder up to it.
  const [a, b] = [ROOMS[0] + 0.13, ROOMS[1] - 0.13];
  out.push(...beam([a, LOFT.y - 0.16, LOFT.edge], [b, LOFT.y - 0.16, LOFT.edge], 0.1, { seed: 170 }));
  for (const x of [a + 0.11, b - 0.11]) out.push(...beam([x, FLOOR, LOFT.edge], [x, LOFT.y - 0.22, LOFT.edge], 0.085, { seed: 172 + x }));
  const loft = [];
  for (let i = 0; i < 9; i++) {
    const w = (b - a) / 9;
    const deep = LOFT.edge + Z - 0.02 + 0.08 * hash3(i, 2, 7);
    loft.push(put(hewn(w - 0.005, 0.05, deep, 0.008, 0.003), [a + (i + 0.5) * w, LOFT.y - 0.03 + 0.008 * hash3(i, 1, 7), -Z + 0.12 + deep / 2]));
  }
  out.push({ surface: "plankOld", geometry: merged(loft) });
  const ladder = [];
  const rail = (x: number): [V3, V3] => [[x, FLOOR, LADDER.foot], [x + 0.02, LOFT.y + 0.55, LADDER.top]];
  for (const x of [LADDER.x - 0.22, LADDER.x + 0.22]) ladder.push(rod(...rail(x), 0.042, 0.034, 8, 0.005));
  for (let i = 1; i <= 9; i++) {
    const t = (i * 0.285) / (LOFT.y + 0.55 - FLOOR);
    const at = (x: number): V3 => [x, FLOOR + i * 0.285, LADDER.foot + (LADDER.top - LADDER.foot) * t];
    ladder.push(rod(at(LADDER.x - 0.25), at(LADDER.x + 0.27), 0.022, 0.02, 7, 0.003));
  }
  out.push({ surface: "logOld", geometry: toned(merged(ladder), 1.15) });
}
const LADDER = { x: 0.35, foot: -0.42, top: LOFT.edge + 0.02 };

function house(): Drawn[] {
  const out: Drawn[] = [];
  walls(out);
  gallery(out);
  stair(out);
  roof(out);
  inside(out);
  return out;
}

// ---- Its states, and what blocks her.

/** The stair drawn up: laid level, and stood on its edge along the gallery's rail. */
const slope = Math.atan2(FLOOR, STAIR.run);
const middle: V3 = [FOOT + STAIR.run / 2, FLOOR / 2, STAIR.z];
const LAID: V3 = [1.7, FLOOR + STAIR.half + 0.01, GALLERY.edge - 0.24];
const drawnUp: PartPose = { about: middle, turn: [Math.PI / 2, 0, -slope], at: [LAID[0] - middle[0], LAID[1] - middle[1], LAID[2] - middle[2]] };
/** Looked into: the roof and the walls that face the camera are gone, and the door stands open. */
const opened: MadeState["parts"] = {
  roof: { hidden: true },
  front: { hidden: true },
  right: { hidden: true },
  partitions: { hidden: true },
  door: { turn: [0, 1.62, 0], about: [DOOR.x - DOOR.wide / 2, 0, Z - 0.02] },
};

function body(): BodyBox[] {
  const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, more: Partial<BodyBox> = {}): BodyBox => ({
    at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
    size: [xb - xa, yb - ya, zb - za],
    ...more,
  });
  const out: BodyBox[] = [];
  const [dl, dr] = [DOOR.x - DOOR.wide / 2, DOOR.x + DOOR.wide / 2];
  const { from, to, edge } = GALLERY;
  // The store, and the gallery with the logs stacked under it. Both are solid, so there is one floor to stand on.
  out.push(box(-X - 0.17, X + 0.17, 0, FLOOR, -Z - 0.17, Z + 0.17), box(from, to, 0, FLOOR, Z + 0.17, edge + 0.06));
  // The upper walls, and those between the rooms with their doorways.
  const T = 0.14;
  out.push(
    box(-X - T, X + T, FLOOR, TOP, -Z - T, -Z + T),
    box(-X - T, -X + T, FLOOR, TOP, -Z, Z),
    box(X - T, X + T, FLOOR, TOP, -Z, Z),
    box(-X - T, dl, FLOOR, TOP, Z - T, Z + T),
    box(dr, X + T, FLOOR, TOP, Z - T, Z + T),
  );
  ROOMS.forEach((x, i) => {
    const [a, b] = INNER[i]!;
    out.push(box(x - 0.12, x + 0.12, FLOOR, TOP, -Z, a), box(x - 0.12, x + 0.12, FLOOR, TOP, b, Z));
  });
  out.push(box(dl, dr, FLOOR, TOP, Z - 0.1, Z + 0.1, { in: ["stair", "drawn"] }), box(dl - 0.05, dl + 0.04, FLOOR, FLOOR + DOOR.high, Z - DOOR.wide, Z - 0.1, { in: ["inside", "inside-drawn"] }));
  // The rail, in front and at the far end.
  out.push(box(from, to + 0.08, FLOOR, FLOOR + 1, edge - 0.08, edge + 0.12), box(to - 0.08, to + 0.08, FLOOR, FLOOR + 1, Z + T, edge));
  // The stair's treads, each a block from the ground, since a level's slopes can't come and go with a state.
  const { run, steps, z, half } = STAIR;
  for (let i = 0; i < steps; i++) out.push(box(FOOT + (i * run) / steps, FOOT + ((i + 1) * run) / steps, 0, ((i + 1) * FLOOR) / steps, z - half, z + half, { in: ["stair", "inside"] }));
  out.push(box(LAID[0] - 1.87, LAID[0] + 1.87, FLOOR, FLOOR + 1, LAID[2] - 0.12, edge - 0.08, { in: ["drawn", "inside-drawn"] }));
  // What is built in: benches, the oven, the loft's posts and its ladder.
  const seat = (xa: number, xb: number, za: number, zb: number) => box(xa, xb, FLOOR, FLOOR + 0.455, za, zb);
  const right = OVEN.x + OVEN.wide / 2;
  out.push(
    seat(-X + T, ROOMS[0] - 0.12, -Z + T, -Z + 0.54),
    seat(-X + T, -X + 0.55, -Z + 0.54, 2.3),
    seat(right, X - T, -Z + T, -Z + 0.54),
    box(ROOMS[1] + 0.12, right, FLOOR, FLOOR + OVEN.high, -Z + T, OVEN.z + OVEN.deep / 2),
    box(LADDER.x - 0.27, LADDER.x + 0.29, FLOOR, LOFT.y, LOFT.edge, LADDER.foot + 0.03),
    box(ROOMS[0] + 0.12, ROOMS[0] + 0.33, FLOOR, LOFT.y, LOFT.edge - 0.09, LOFT.edge + 0.09),
    box(ROOMS[1] - 0.33, ROOMS[1] - 0.12, FLOOR, LOFT.y, LOFT.edge - 0.09, LOFT.edge + 0.09),
  );
  return out;
}

const erm = (id: number) => `https://www.muis.ee/museaalview/${id}`;
const ERM = "Eesti Rahva Muuseum";

const robbersHouse: MadeThing = {
  id: "robbers-house",
  name: "Robbers' forest house",
  category: "building",
  settings: ["forest"],
  draw: house,
  states: {
    stair: { label: "Stair down" },
    drawn: { label: "Stair drawn up", seconds: 1.8, parts: { stair: drawnUp } },
    inside: { label: "Seen into", parts: { ...opened } },
    "inside-drawn": { label: "Seen into, stair drawn up", parts: { ...opened, stair: drawnUp } },
  },
  body: body(),
  references: [
    { title: "Petseri linn, laut ja ait, ERM EJ 126:32", maker: "Nikolai Jasnetsky", year: "1939", collection: ERM, url: erm(661682), licence: "CC BY-NC 4.0", took: "The whole front: a gallery along the long side on beams that run out of the wall, a plank door behind it, a steep open stair to one end, a full wall of logs above, and top logs that stick out to carry the eaves" },
    { title: "Rõduga ait Laanbergi talus, Voki-Tamme k, Vastseliina khk, ERM Fk 828:34", maker: "Gustav Ränk", year: "1938", collection: ERM, url: erm(685735), licence: "CC BY 4.0", took: "The stair: two thick planks on edge, with plank treads let into them. The field stones under the lowest logs" },
    { title: "Rõduga ait, Alumiste t, Änniksaare k, Torma khk, ERM Fk 836:67", maker: "Gustav Ränk", year: "1939", collection: ERM, url: erm(682250), licence: "CC BY 4.0", took: "How high the upper door is over the ground, its broad frame, and logs stacked under the gallery" },
    { title: "Rõduga ait, Alumiste t, Änniksaare k, Torma khk, ERM Fk 836:70", maker: "Gustav Ränk", year: "1939", collection: ERM, url: erm(682253), licence: "CC BY 4.0", took: "The gallery from close by: its floor of long boards, the log at its edge, and the door's planks between thick posts" },
    { title: "Rõduga ait, ERM EJ 50:63", maker: "Viktor Reier", year: "1903", collection: ERM, url: erm(607893), licence: "CC BY-NC 4.0", took: "The thatched roof with its log gable. Not the carved rail" },
    { title: "Trossi talu aida õlgkatuse konstruktsioon, ERM EJ 214:20", maker: "Hugo Kajara", year: "1960", collection: ERM, url: erm(680917), licence: "CC BY-NC 4.0", took: "How the thatch lies: straw in stepped courses on poles, the eave cut straight. The door's long hinges" },
    { title: "Vanatalo talu, aida vasak esinurk (koerakaelatehnikas), EVM N 264:42", maker: "Vahur Lindunen", year: "1979", collection: "Estonian Open Air Museum", url: erm(2919736), licence: "none stated", took: "The corner: round logs notched over each other, with their ends sticking out" },
    { title: "Tigase talu ahi, ERM EJ 14:10", maker: "Richard Indreko", year: "1924", collection: ERM, url: erm(624930), licence: "CC BY-NC 4.0", took: "The oven: a block of clay with stepped shoulders, a wide deep arched mouth, stones at its foot and no chimney" },
  ],
  changed: "A granary made into a house: longer and taller than any of them, with no door below, and a plain rail of poles for the carved one. The stair is less steep and has more treads, so that a child can walk up it. The oven is smaller than its drawing.",
  guessed: "The upper floor as a dwelling: an entry between two rooms, as farmhouses have, its benches, the loft over the entry and the ladder to it. The small windows and the smoke hole. That the stair is drawn up, and stood along the rail. The poles that cross over the ridge. The measures.",
  status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.",
};

export default [robbersHouse];
