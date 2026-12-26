// A steep high bank where a river has cut into soft sandstone: layers of pale, pink, red and yellow,
// turf and pine roots hanging over the edge, a cone of slid sand at the foot, a strip to walk on, and
// the river along the front. It stands by itself, as a bluff whose wall goes round both its ends.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { bent, hewn, merged, own, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { tuft } from "./folded";
import { boulder, commons, ease, rolls, shaded } from "./shore";

/** Half the ground it brings, along the river and across, and how high the bank is. */
const LONG = 9;
const DEEP = 5.5;
const HIGH = 5;
/** The foot of the wall: a front, and two sides that go back from it round a corner. */
const FRONT = -1.3;
const SIDE = 8.1;
const TURN = 1.6;
/** The river: its two edges, its level, and its bed at the edge and in the middle. */
const RIVER = { from: 1.55, to: 4.95, level: -0.1, edge: -0.7, middle: -1.25 };

const STRAIGHT = SIDE - TURN;
const ARC = (TURN * Math.PI) / 2;
/** How far the wall runs either way from its middle, to the back of the ground. */
const HALF = STRAIGHT + ARC + (DEEP + FRONT - TURN);

/** The wall's foot, `s` metres along it from the middle, and the way it faces there. */
function foot(s: number): { p: V2; n: V2 } {
  const [a, side] = [Math.abs(s), Math.sign(s)];
  if (a <= STRAIGHT) return { p: [s, FRONT], n: [0, 1] };
  if (a <= STRAIGHT + ARC) {
    const t = (a - STRAIGHT) / TURN;
    return { p: [side * (STRAIGHT + Math.sin(t) * TURN), FRONT - TURN + Math.cos(t) * TURN], n: [side * Math.sin(t), Math.cos(t)] };
  }
  return { p: [side * SIDE, FRONT - TURN - (a - STRAIGHT - ARC)], n: [side, 0] };
}

/** How far along the wall the place at `x` and `z` is. */
function along(x: number, z: number): number {
  const side = Math.sign(x) || 1;
  if (Math.abs(x) <= STRAIGHT && z > FRONT - TURN) return x;
  if (z <= FRONT - TURN) return side * (STRAIGHT + ARC + FRONT - TURN - z);
  return side * (STRAIGHT + Math.atan2(Math.abs(x) - STRAIGHT, z - (FRONT - TURN)) * TURN);
}

/** Where the sand came down: along the wall, and how far it reaches to either side. */
const SLID = { s: -1.5, wide: 2.1, high: 1.75, out: 1.65 };

/** The upright cracks that part the wall into blocks. */
const CRACKS = [-10.4, -8.6, -6.9, -5.6, -4.1, -2.6, -0.2, 1.3, 2.9, 4.0, 5.7, 7.2, 8.9, 10.1];
const crackAt = (i: number, y: number) => CRACKS[i]! + 0.14 * rolls(i * 3.1, y * 0.9, 2) + 0.06 * rolls(i * 3.1, y * 3.3, 7);

/** Which block of the wall `s` is in at the height `y`, and how far it is from the nearest crack, to 0.6 m. */
function split(s: number, y: number): { block: number; crack: number; off: number } {
  let [block, crack, off] = [0, 0, 0.6];
  for (let i = 0; i < CRACKS.length; i++) {
    // A crack wanders no further than this, so only a near one is worked out.
    const d = Math.abs(s - CRACKS[i]!) > 0.6 ? s - CRACKS[i]! : s - crackAt(i, y);
    if (d > 0) block = i + 1;
    if (Math.abs(d) < Math.abs(off)) [crack, off] = [i, d];
  }
  return { block, crack, off };
}

/** How far the wall stands out of its foot's line, `s` along it and `y` up, before its layers and their edges. */
function face(s: number, y: number): number {
  // Every block stands a little in or out of the next, and the crack between them is worn deeper.
  const { block, crack, off } = split(s, y);
  const deep = Math.exp(-((off / 0.085) ** 2)) * (0.35 + 0.65 * hash3(crack, 4, Math.floor(y / 1.7)));
  const storey = Math.floor(y / 1.55 + 0.4 * hash3(block, 2, 9));
  return (
    -0.09 * y +
    0.42 * rolls(s * 0.24, y * 0.1, 3) +
    0.15 * rolls(s * 0.8, y * 0.5, 5) +
    0.46 * (hash3(block, storey, 5) - 0.5) -
    0.26 * deep -
    0.62 * Math.exp(-(((s - SLID.s) / 1.7) ** 2)) * ease(0.5, 2.4, y) +
    0.035 * rolls(s * 3.3, y * 5, 6)
  );
}

interface Bed {
  surface: SurfaceId;
  /** How high its top is, and how far it stands out: hard layers do, soft ones have worn back. */
  top: number;
  out: number;
}
const BEDS: readonly Bed[] = [
  { surface: "sandstonePale", top: 0.62, out: 0.02 },
  { surface: "sandstonePink", top: 0.74, out: -0.05 },
  { surface: "sandstonePale", top: 1.16, out: 0.07 },
  { surface: "sandstonePink", top: 1.55, out: 0 },
  { surface: "sandstoneRed", top: 1.68, out: -0.07 },
  { surface: "sandstonePink", top: 2.1, out: 0.05 },
  { surface: "sandstoneRed", top: 2.78, out: 0.12 },
  { surface: "sandstoneYellow", top: 2.92, out: -0.04 },
  { surface: "sandstoneRed", top: 3.12, out: 0.05 },
  { surface: "sandstonePink", top: 3.6, out: 0.02 },
  { surface: "sandstonePale", top: 3.74, out: 0.1 },
  { surface: "sandstoneYellow", top: 4.2, out: 0 },
  { surface: "sandstonePale", top: 4.32, out: 0.08 },
  { surface: "sandstoneYellow", top: 4.6, out: -0.03 },
];
/**
 * Where layer `i` ends, `s` along the wall. They dip and rise together, but each thickens and thins
 * by itself, down to a finger's width.
 */
const lies = (i: number, s: number): number => (i < 0 ? -0.15 : layersAt(s)[i]!);
const layered = new Map<number, number[]>();
/** The tops of all the layers there, kept, since every row of points asks. */
function layersAt(s: number): number[] {
  const kept = layered.get(s);
  if (kept) return kept;
  const together = 0.17 * rolls(s * 0.2, 1, 8) + 0.012 * s;
  let y = -0.15;
  const tops = BEDS.map((bed, k) => (y = Math.max(y + 0.025, bed.top + together + 0.15 * rolls(s * 0.34, k * 5, 8) + 0.03 * rolls(s * 1.5, k * 5, 3) + 0.012 * rolls(s * 5, k * 5, 3))));
  layered.set(s, tops);
  return tops;
}

/** How far out the turf reaches over the wall, `s` along it. */
const brow = (s: number) => face(s, 4.7) + 0.2 + 0.13 * rolls(s * 0.8, 6, 6) + 0.06 * rolls(s * 2.9, 6, 1);
const onWall = (s: number, out: number, y: number): V3 => {
  const { p, n } = foot(s);
  return [p[0] + n[0] * out, y, p[1] + n[1] * out];
};

/** Rain has run down the wall and stained it, and it is darker in the cracks, under the turf and near the ground. */
const weathered = (s: number, y: number) =>
  (1 + 0.16 * rolls(s * 0.55, y * 0.7, 21)) *
  (1 - 0.2 * ease(0.56, 0.78, 0.5 + 0.5 * rolls(s * 2.6, y * 0.22, 23)) * ease(1, 3.4, y)) *
  (1 - 0.3 * ease(4, 4.8, y)) *
  (1 - 0.25 * ease(0.7, 0, y)) *
  (1 - 0.3 * Math.exp(-((split(s, y).off / 0.075) ** 2)));

function wall(): Drawn[] {
  const COLUMNS = 210;
  const out: Drawn[] = [];
  BEDS.forEach((bed, i) => {
    const thick = bed.top - (BEDS[i - 1]?.top ?? 0);
    const rows = Math.max(5, Math.min(12, Math.round(thick * 14) + 3));
    const tone: number[] = [];
    const g = sheet(COLUMNS, rows, (u, v) => {
      const s = (2 * u - 1) * HALF;
      const [low, high] = [lies(i - 1, s), lies(i, s)];
      const row = Math.round(v * rows);
      // Its first and last rows lie behind the next layers, so that nothing opens between two.
      const k = row === 0 ? 0 : row === rows ? 1 : 0.04 + (0.92 * (row - 1)) / (rows - 2);
      const y = low + (high - low) * k;
      if (row === 0 || row === rows) return onWall(s, face(s, y) - 0.3, y);
      // Finer layers in it, each worn back a little more or less than the next, and gone here and there.
      const fine = 0.055 * (hash3(row, i, 3) - 0.5) + 0.05 * rolls(s * 1.1, row * 3 + i * 40, 2);
      const worn = row === 1 || row === rows - 1 ? -0.03 - 0.09 * ease(0.5, 0.8, hash3(Math.floor(s * 1.9), i, row)) : 0;
      return onWall(s, face(s, y) + bed.out * (0.6 + 0.8 * hash3(i, Math.floor(s / 2.3), 6)) + fine + worn, y);
    }, { flip: true });
    // Its tone, by where along the wall each point is.
    const at = g.getAttribute("position");
    for (let k = 0; k < at.count; k++) tone.push(weathered(along(at.getX(k), at.getZ(k)), at.getY(k)));
    let n = 0;
    shaded(g, () => tone[n++]!);
    out.push({ surface: bed.surface, geometry: g });
  });
  // Brown earth under the turf, crumbling.
  out.push({ surface: "earthDark", geometry: sheet(COLUMNS, 5, (u, v) => {
    const s = (2 * u - 1) * HALF;
    const low = lies(BEDS.length - 1, s) - 0.05;
    const y = low + (HIGH - 0.06 - low) * v;
    return onWall(s, face(s, y) - 0.1 + (brow(s) - face(s, 4.7) - 0.02) * v ** 2 + 0.05 * rolls(s * 4, y * 7, 4), y);
  }, { flip: true }) });
  return out;
}

/** The ground on top: how high above `HIGH`, `t` metres in from the edge. */
const top = (x: number, z: number, t: number) => HIGH + (0.05 * rolls(x * 0.9, 3, z * 0.9) + 0.015 * rolls(x * 3, 3, z * 3)) * ease(0, 0.8, t) - 0.05 * ease(0.7, 0, t);

function turf(): Drawn[] {
  // From under the lip, over it, and in to the back.
  const LIP: readonly V2[] = [[-0.16, -0.2], [-0.03, -0.17], [0.015, -0.09], [-0.02, -0.02], [-0.12, 0]];
  const grass = sheet(210, 15, (u, v) => {
    const s = (2 * u - 1) * HALF;
    const row = Math.round(v * 15);
    const { p, n } = foot(s);
    const b = brow(s);
    if (row < LIP.length) {
      const [o, y] = LIP[row]!;
      const [x, , z] = onWall(s, b + o, 0);
      return [x, top(x, z, 0) + y * (0.8 + 0.5 * rolls(s * 1.3, 2, 2)), z];
    }
    const k = (row - LIP.length + 1) / (16 - LIP.length);
    const [x0, z0] = [p[0] + n[0] * (b - 0.12), p[1] + n[1] * (b - 0.12)];
    const [x1, z1] = [Math.max(-STRAIGHT, Math.min(STRAIGHT, p[0])) * 0.98, -DEEP];
    const [x, z] = [x0 + (x1 - x0) * k ** 1.3, z0 + (z1 - z0) * k ** 1.3];
    return [x, top(x, z, Math.hypot(x - x0, z - z0)), z];
  }, { flip: true });
  // Its back, where a level's own high ground goes on, is only closed.
  const back = sheet(1, 1, (u, v) => [(1 - 2 * u) * (SIDE - 0.25), -0.1 + (HIGH + 0.05) * v, -DEEP + 0.03], { flip: true });
  return [{ surface: "grass", geometry: grass }, { surface: "earth", geometry: back }];
}

/**
 * The slid sand: how high it lies at a place before the wall, below 0 where there is none. Its top is
 * far back in the scar it came from, and it runs out flat, with shallow runnels down it.
 */
function slid(x: number, z: number): number {
  const [dx, dz] = [(Math.sign(x - SLID.s) * Math.max(0, Math.abs(x - SLID.s) - 0.55)) / SLID.wide, Math.max(0, z - FRONT + 0.75) / (SLID.out + 0.75)];
  const round = Math.atan2(dx, dz + 0.05);
  const far = Math.hypot(dx, dz) * (1 + 0.13 * rolls(round * 1.5, 2, 4) + 0.05 * rolls(round * 5, 8, 4));
  const d = Math.sqrt(far * far + 0.012) - 0.02;
  const h = SLID.high * (1 - d) * (1 - 0.32 * Math.min(1, d) * ease(0.1, 0.8, d));
  return h > 0 ? h + 0.05 * rolls(round * 7, 2, d * 2.5) * ease(0.1, 0.4, d) : h * 0.5;
}

/** The strip along the river, with what grows and lies on it. */
const strip = (x: number, z: number) => (0.022 * rolls(x * 1.4, 5, z * 1.4) + 0.01 * rolls(x * 5, 5, z * 5)) * ease(0, 0.9, LONG - Math.abs(x)) * ease(0, 0.5, DEEP - Math.abs(z));
const shoreline = (x: number) => RIVER.from + ease(0, 1.5, LONG - Math.abs(x)) * (0.16 * rolls(x * 0.5, 4, 4) + 0.05 * rolls(x * 2.4, 4, 4));
const nearline = (x: number) => RIVER.to + ease(0, 1.5, LONG - Math.abs(x)) * (0.12 * rolls(x * 0.45, 9, 4) + 0.04 * rolls(x * 2.6, 9, 4));

function ground(): Drawn[] {
  const out: Drawn[] = [];
  // Trodden sandy earth from behind the wall's foot to the river, where its edge breaks off, and the bed.
  const EDGE: readonly V2[] = [[0, 0], [0.03, -0.03], [-0.02, -0.12], [0.02, -0.4], [0.25, RIVER.edge - 0.02], [0.9, -1.02], [2.15, RIVER.middle]];
  const rim = (x: number) => (Math.abs(x) >= LONG - 1e-6 ? 1.0025 : 1);
  out.push({ surface: "earthSandy", geometry: shaded(sheet(120, 30, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const row = Math.round(v * 30);
    const e = shoreline(x);
    if (row <= 23) {
      const z = -DEEP + (e + DEEP) * (row / 23) ** 0.62;
      return [x * rim(x), row === 0 || rim(x) > 1 ? -0.004 : strip(x, z) - 0.012, z];
    }
    const [o, y] = EDGE[row - 24]!;
    return [x, y - 0.012 + (row > 26 ? 0.05 * rolls(x * 1.2, 3, row) : 0), e + o];
  }), (_x, y, z) => (z > 0.6 ? 1 - 0.3 * ease(0.9, 1.5, z) : 1) * (1 - 0.4 * ease(-0.05, -0.5, y))) });
  // The low bank on the near side, grass to its edge, and the bed under it.
  out.push({ surface: "grass", geometry: sheet(120, 5, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const row = Math.round(v * 5);
    const e = nearline(x);
    if (row === 5) return [x, -0.03, DEEP + 0.03];
    return [x, [-0.07, -0.015, 0.012, 0.01, 0][row]! * (row < 4 ? ease(0, 0.6, LONG - Math.abs(x)) : 1), row === 4 ? DEEP : e + [-0.02, -0.03, 0.06, 0.28][row]!];
  }, { flip: false }) });
  out.push({ surface: "mud", geometry: sheet(120, 6, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const [o, y] = EDGE[6 - Math.round(v * 6)]!;
    return [x, y - 0.03 + (y < -0.5 ? 0.05 * rolls(x * 1.2, 3, 11 - y) : 0), nearline(x) - o + 0.02];
  }) });
  // Grass along the water, where it hangs over the edge a little, and round the wall's foot, with the
  // trodden way between them. Both edges of it are ragged, and go down into the ground.
  const water = (x: number) => 0.72 + 0.26 * rolls(x * 0.7, 2, 2) + 0.1 * rolls(x * 3, 2, 2);
  out.push({ surface: "grass", geometry: sheet(170, 7, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const row = Math.round(v * 7);
    const [from, to] = [water(x), shoreline(x) + 0.03];
    const k = [0, 0.05, 0.25, 0.5, 0.75, 0.96, 1, 1][row]!;
    const z = from + (to - from) * k;
    return [x, strip(x, z) + [-0.035, 0.006, 0.02, 0.026, 0.022, 0.012, -0.02, -0.08][row]! * (Math.abs(x) >= LONG - 1e-6 ? 0.1 : 1), z];
  }) });
  out.push({ surface: "grass", geometry: sheet(190, 5, (u, v) => {
    const s = (2 * u - 1) * HALF;
    const row = Math.round(v * 5);
    const { p, n } = foot(s);
    const side = ease(STRAIGHT, STRAIGHT + ARC, Math.abs(s));
    const reach = (0.44 + 0.26 * rolls(s * 0.8, 4, 2) + 0.12 * rolls(s * 3.1, 4, 2)) * (1 - side) + 0.92 * side;
    const o = -0.5 + (reach + 0.5) * [0, 0.4, 0.7, 0.9, 0.97, 1][row]!;
    const [x, z] = [Math.max(-LONG, Math.min(LONG, p[0] + n[0] * o)), p[1] + n[1] * o];
    return [x, strip(x, z) + [0.02, 0.03, 0.026, 0.018, 0.004, -0.035][row]! * (1 - side * (row > 3 ? 1 : 0)), z];
  }) });

  // The slid sand, over the wall's foot, and what came down with it.
  out.push({ surface: "sandShore", geometry: sheet(60, 34, (u, v) => {
    const x = SLID.s + (2 * u - 1) * (SLID.wide + 0.55) * 1.15;
    const z = FRONT - 0.95 + (SLID.out + 1.3) * v;
    return [x, Math.max(-0.08, slid(x, z)), z];
  }) });
  const random = mulberry32(3063);
  const between = (a: number, b: number) => a + (b - a) * random();
  for (let i = 0; i < 24; i++) {
    // Flat broken pieces of the wall, most of them half in the sand.
    const by = i < 15;
    const x = by ? SLID.s + (random() + random() - 1) * 2.2 : between(-7.4, 7.4);
    const z = by ? between(-0.7, 0.5) : FRONT + between(0.3, 0.75);
    const r = i % 5 || !by ? between(0.1, 0.2) : between(0.24, 0.4);
    const lies = Math.max(0, slid(x, z));
    const g = shaded(hewn(r * between(0.9, 1.3), r * between(0.5, 0.8), r, r * 0.2, r * 0.17), () => 0.86);
    out.push({ surface: (["sandstoneYellow", "sandstonePink", "sandstoneYellow", "sandstoneRed"] as const)[i % 4]!, geometry: put(g, [x, lies + r * 0.08, z], [by ? 0.3 + 0.4 * random() : 0.1, i * 1.3, 0.3 * (random() - 0.5)]) });
  }
  // Field stones in the river's edge.
  for (const [i, [x, z, r]] of ([[-5.3, 1.95, 0.24], [-4.85, 2.2, 0.15], [3.9, 1.9, 0.2], [4.3, 2.15, 0.28], [7.4, 2.0, 0.17], [-0.6, 4.55, 0.22]] as const).entries()) {
    out.push({ surface: i % 2 ? "graniteRed" : "granite", geometry: shaded(put(boulder(r, [1.2, 0.7, 1], i + 240, 3), [x, -0.16, z], [0, i, 0]), (_x, y) => 1 - 0.4 * ease(0, -0.06, y)) });
  }

  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 150; i++) {
    const x = between(-LONG + 0.3, LONG - 0.3);
    const [z, h] = i % 3 ? [shoreline(x) - between(0, 0.22), between(0.14, 0.32)] : [nearline(x) + between(0, 0.35), between(0.1, 0.16)];
    tufts.push(put(tuft(h, 6, i + 1, 0.6), [x, 0, z]));
  }
  for (let i = 0; i < 130; i++) {
    const x = between(-LONG + 0.2, LONG - 0.2);
    const z = water(x) + between(0, shoreline(x) - water(x));
    tufts.push(put(tuft(between(0.1, 0.22), 6, i + 700, 0.5), [x, 0.015, z]));
  }
  // At the wall's foot, where it is damp and nobody treads.
  for (let i = 0; i < 90; i++) {
    const s = between(-HALF + 1, HALF - 1);
    if (Math.abs(s - SLID.s) < SLID.wide + 0.2) continue;
    const [x, , z] = onWall(s, face(s, 0.2) + between(0.02, 0.22), 0);
    tufts.push(put(tuft(between(0.18, 0.42), 7, i + 300, 0.6), [x, 0, z]));
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  return out;
}

function river(): Drawn[] {
  // It lies level with the ground at both ends of the place, so that no step shows there.
  const level = (x: number) => RIVER.level - (RIVER.level + 0.004) * (1 - ease(0, 2.2, LONG - Math.abs(x)));
  // The current draws long low folds down the stream, that slant in from both banks.
  const fold = (x: number, z: number) => {
    const m = (z - (RIVER.from + RIVER.to) / 2) / 1.7;
    return 0.022 * rolls(x * 0.55 + Math.abs(m) * 1.4, 1, z * 3.2) + 0.012 * rolls(x * 1.6 + Math.abs(m) * 2, 5, z * 6);
  };
  const water = sheet(110, 26, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const z = RIVER.from - 0.35 + (RIVER.to - RIVER.from + 0.7) * v;
    return [x, level(x) + fold(x, z) * ease(0, 1.5, LONG - Math.abs(x)), z];
  });
  // Its ends, closed from both sides: one looks through the water at them.
  const apron = merged([-1, 1].flatMap((side) => [true, false].map((flip) => sheet(4, 1, (u, v) => [side * LONG, v === 0 ? -0.004 : -1.35, RIVER.from - 0.3 + (RIVER.to - RIVER.from + 0.6) * u], { flip }))));
  return [{ surface: "waterRiver", geometry: water }, { surface: "mud", geometry: apron }];
}

/** Needles in a flat ragged pad about `r` across, at the origin. */
function pad(r: number, random: () => number, points: V3[], normals: V3[], at: V3): void {
  for (let i = 0; i < 90; i++) {
    const a = random() * 6.3;
    const d = r * Math.sqrt(random()) * 0.75;
    const [x, z] = [at[0] + Math.cos(a) * d, at[2] + Math.sin(a) * d];
    const y = at[1] + (0.32 * r) * (1 - (d / r) ** 2) * (0.5 + random()) - 0.1 * r;
    const [way, long, wide] = [a + (random() - 0.5) * 1.6, r * (0.3 + 0.3 * random()), r * 0.1];
    const [c, s] = [Math.cos(way), Math.sin(way)];
    points.push([x - s * wide, y, z + c * wide], [x + s * wide, y, z - c * wide], [x + c * long, y + long * (0.7 * random() - 0.1), z + s * long]);
    for (let k = 0; k < 3; k++) normals.push([c * 0.35, 0.9, s * 0.35]);
  }
}

/** A young pine that leans out from the edge and turns up again, bare below, its crown a few flat pads. `lean` is how far out its top is. */
function pine(high: number, lean: number, at: V3, turn: number, seed: number): Drawn[] {
  const random = mulberry32(seed);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const line = (t: number): V3 => {
    const o = lean * (1.6 * t - 0.6 * t ** 2.4) + 0.06 * Math.sin(t * 7 + seed);
    return [at[0] + c * o, at[1] - 0.15 + (high + 0.15) * t, at[2] + s * o + 0.05 * Math.sin(t * 5)];
  };
  const thick = high * 0.026;
  const wood: BufferGeometry[] = [bent([0, 0.2, 0.4, 0.6, 0.8, 1].map(line), (t) => thick * (1.15 - 0.95 * t) + thick * 0.5 * ease(0.1, 0, t), 8, 16)];
  const points: V3[] = [];
  const normals: V3[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = 0.55 + (0.43 * i) / n;
    const from = line(t);
    const a = i * 2.4 + random();
    const long = high * (0.3 - 0.22 * ((t - 0.55) / 0.45)) * (0.75 + 0.5 * random());
    const way = (k: number): V3 => [from[0] + Math.cos(a) * long * k, from[1] + long * (0.12 * k + 0.3 * k * k), from[2] + Math.sin(a) * long * k];
    wood.push(bent([from, way(0.4), way(0.75), way(1)], (k) => thick * 0.34 * (1 - 0.75 * k), 5, 5));
    for (const k of [0.62, 1]) pad(high * (0.1 + 0.035 * random()) * (0.6 + 0.4 * k), random, points, normals, way(k));
  }
  pad(high * 0.12, random, points, normals, line(1));
  // Two dead stubs below the crown.
  for (const t of [0.34, 0.45]) {
    const [p, a] = [line(t), random() * 6.3];
    wood.push(bent([p, [p[0] + Math.cos(a) * 0.14, p[1] + 0.02, p[2] + Math.sin(a) * 0.14], [p[0] + Math.cos(a) * 0.3, p[1] - 0.03, p[2] + Math.sin(a) * 0.3]], (k) => 0.018 * (1 - 0.6 * k), 5, 4));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals.flat()), 3));
  return [{ surface: "bark", geometry: merged(wood) }, { surface: "needles", geometry: shaded(own(g), () => 1.5) }];
}

/** Where the two pines stand: along the edge, how far in, how tall, how far they lean. */
const PINES = [{ s: 3.1, in: 0.55, high: 3.9, lean: 0.75 }, { s: -5.4, in: 0.8, high: 3.1, lean: 0.35 }] as const;
const pineAt = ({ s, in: back }: (typeof PINES)[number]): V3 => onWall(s, brow(s) - back, HIGH);

/** Roots out of the turf's underside and down the wall: thick ones from the pines, and thin ones between. */
function hanging(): Drawn[] {
  const random = mulberry32(77);
  const between = (a: number, b: number) => a + (b - a) * random();
  const roots: BufferGeometry[] = [];
  const root = (s: number, long: number, thick: number, drift: number, from = 0.05, start: readonly V3[] = []) => {
    const n = 6;
    const line = Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n;
      const at = s + drift * t ** 1.3 + (i ? (random() - 0.5) * 0.12 : 0);
      const y = HIGH - from - long * t;
      // Out from under the lip, then in towards the wall, whose face it follows.
      const free = i === 0 ? brow(at) - 0.2 : Math.max(brow(at) - 0.08 - 0.5 * t, face(at, y) + 0.13);
      return onWall(at, free + (i ? (random() - 0.5) * 0.05 : 0), y);
    });
    roots.push(bent([...start, ...(start.length ? line.slice(1) : line)], (t) => thick * (1 - 0.82 * t), 6, start.length ? 22 : 14));
  };
  // A pine's start at its foot, lie over the turf and go down over the edge.
  for (const p of PINES) for (const k of [-0.95, -0.55, -0.2, 0.15, 0.5, 0.9]) {
    const at = p.s + k * 0.75;
    const [a, b, c] = [pineAt(p), onWall(p.s + k * 0.45, brow(p.s + k * 0.45) - p.in * 0.45, HIGH - 0.005), onWall(at, brow(at) + 0.02, HIGH - 0.07)];
    root(at, between(0.8, 2.2), between(0.04, 0.062), k * between(0.2, 0.8), 0.1, [[a[0], HIGH + 0.05, a[2]], b, c]);
  }
  // The scar is hung with them.
  for (let i = 0; i < 7; i++) root(SLID.s + between(-1.5, 1.5), between(0.4, 1.3), between(0.015, 0.03), between(-0.25, 0.25));
  for (let i = 0; i < 26; i++) root(between(-HALF + 1, HALF - 1), between(0.25, 0.8), between(0.01, 0.022), between(-0.2, 0.2), 0.1);

  const grass: BufferGeometry[] = [];
  for (let i = 0; i < 330; i++) {
    const s = between(-HALF + 0.1, HALF - 0.1);
    const { n } = foot(s);
    const down = i % 5 < 3;
    const at = onWall(s, brow(s) + (down ? 0.02 : -between(0.05, 0.4)), HIGH - (down ? 0.05 : 0.03));
    // A hanging one falls away from the wall, whichever way that faces.
    const g = tuft(down ? between(0.18, 0.36) : between(0.14, 0.3), 6, i + 1, 0.7);
    if (down) put(g, [0, 0, 0], [between(1.5, 2.5), 0, 0]);
    grass.push(put(g, at, [0, Math.atan2(n[0], n[1]), 0]));
  }
  for (let i = 0; i < 160; i++) {
    const [x, z] = [between(-SIDE + 0.8, SIDE - 0.8), between(-DEEP + 0.15, FRONT - 0.9)];
    grass.push(put(tuft(between(0.12, 0.26), 6, i + 500, 0.5), [x, top(x, z, 1) - 0.01, z]));
  }
  return [{ surface: "bark", geometry: merged(roots) }, { surface: "grass", geometry: merged(grass) }];
}

function bank(): Drawn[] {
  return [...wall(), ...turf(), ...hanging(), ...ground(), ...river(), ...PINES.flatMap((p, i) => pine(p.high, p.lean, pineAt(p), Math.PI / 2 - 0.3 + 0.7 * i, i + 5))];
}

function bankBody(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  /** A slope that falls `high` metres from `from` to `to`, along z or to one side, and is as wide as `a` to `b`. */
  const fall = (down: "+z" | "+x" | "-x", from: number, to: number, high: number, a: number, b: number): BodyBox => {
    const [run, thick] = [Math.abs(to - from), 0.3];
    const long = Math.hypot(run, high);
    const [ny, no] = [run / long, (high / long) * Math.sign(to - from)];
    const [mid, y] = [(from + to) / 2 - (no * thick) / 2, high / 2 - (ny * thick) / 2];
    const slope = { down, degrees: (Math.atan2(high, run) * 180) / Math.PI };
    return down === "+z" ? { at: [(a + b) / 2, y, mid], size: [b - a, thick, long], slope } : { at: [mid, y, (a + b) / 2], size: [long, thick, b - a], slope };
  };
  const { from, to, edge } = RIVER;
  const out = [
    // The bank, up to its top, its corners rounded off.
    box(-SIDE + 0.15, SIDE - 0.15, 0, HIGH, -DEEP, FRONT - 1),
    box(-SIDE + 0.5, SIDE - 0.5, 0, HIGH, FRONT - 1, FRONT + 0.03),
    // The slid sand, which she can scramble a little way up.
    fall("+z", FRONT - 0.1, SLID.out - 1.25, 1.3, SLID.s - 1.1, SLID.s + 1.1),
    fall("-x", SLID.s - 1.1, SLID.s - 2.5, 0.85, FRONT - 0.1, FRONT + 0.75),
    fall("+x", SLID.s + 1.1, SLID.s + 2.5, 0.85, FRONT - 0.1, FRONT + 0.75),
    // The strip, the near bank, and both edges, which she can climb out by.
    box(-LONG, LONG, -1.5, 0, -DEEP, from - 0.25),
    { ...box(-LONG, LONG, -1.5, 0, from - 0.25, from + 0.05), grip: "ledge" as const },
    { ...box(-LONG, LONG, -1.5, 0, to + 0.05, DEEP), grip: "ledge" as const },
    // The river's bed, and its water.
    box(-LONG, LONG, -1.5, edge, from + 0.05, from + 0.7),
    box(-LONG, LONG, -1.5, edge - 0.1, to - 0.7, to + 0.05),
    box(-LONG, LONG, -1.5, -1.1, from + 0.7, to - 0.7),
    { ...box(-LONG, LONG, -1.5, RIVER.level, from + 0.05, to), water: true },
  ];
  for (const p of PINES) {
    const [x, y, z] = pineAt(p);
    out.push(box(x - 0.16, x + 0.16, y - 0.1, y + 1.7, z - 0.16, z + 0.2));
  }
  return out;
}

const riverBank: MadeThing = {
  id: "river-bank",
  name: "Steep sandstone river bank",
  category: "terrain",
  settings: ["water", "forest"],
  draw: bank,
  body: bankBody(),
  references: [
    { title: "Makõ sandstone wall in Piusa River Valley Landscape Reserve", maker: "Toomas Tsamoot", year: "2009", collection: "Wikimedia Commons", url: commons("Makõ_sandstone_wall_in_Piusa_River_Valley_Landscape_Reserve_-_panoramio.jpg"), licence: "CC BY 3.0", took: "The wall: its order of layers, pale below, pink and rusty red in the middle, thin and yellowish above, how they dip and thin out, the upright cracks, and pines along the edge" },
    { title: "Make müür 2023", maker: "Minnekon", year: "2023", collection: "Wikimedia Commons", url: commons("Make_m%C3%BC%C3%BCr_2023.jpg"), licence: "CC BY-SA 4.0", took: "The wall's height against a shelter at its foot, its hard layers standing out as ledges, and grass up to the rock" },
    { title: "Kilátás a Piusa-folyóra", maker: "Porbóllett", year: "2017", collection: "Wikimedia Commons", url: commons("Kil%C3%A1t%C3%A1s_a_Piusa-foly%C3%B3ra.jpg"), licence: "CC BY-SA 4.0", took: "Bare roots and loose yellow sand at the top edge, and a pine's trunk right by it" },
    { title: "View at Piusa River from the top of Makõ sandstone wall", maker: "Toomas Tsamoot", year: "2009", collection: "Wikimedia Commons", url: commons("View_at_Piusa_River_from_the_top_of_Makõ_sandstone_wall_-_panoramio.jpg"), licence: "CC BY 3.0", took: "The river's dark brown water, its grassy edge, and pale sand slid down to it" },
  ],
  changed: "Lower than the walls photographed, narrower, and with its layers stronger in colour. It stands on level ground as a bluff, with the wall going round both ends. Its top is 5 m up. A level joins it by its back: high ground of the level's own, level with the top, goes on from there, or else trees and mist close it. The river comes level with the ground at both ends of the place.",
  guessed: "The cone of slid sand, its size and where it lies. The strip along the water. The river's depth, 0.6 m by the banks and a little over a metre in the middle, where she swims. How the wall goes round its ends.",
};

export default [riverBank];
