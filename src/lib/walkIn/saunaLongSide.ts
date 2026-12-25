// The older smoke sauna, entered from its long side: a low steam room of thick dark logs and a front
// room of rough boards under one long roof whose eaves reach far out, after the Piilingi sauna in
// Obinitsa, Setomaa. A stove of boulders without a chimney, a high heap of stones on it, a platform on
// the far wall, and soot over everything.
// Pending an expert's review, like every heritage asset: never for villains.
//
// x runs along its length, with the boarded front room at -x and the steam room at +x. The door, the
// window and the deep eave look to +z. The stove, the logs and the soot are each made by a function of
// their own. Small things that its own pages don't show are drawn as in ./saunaGable.ts.

import { BoxGeometry, BufferGeometry, Color, IcosahedronGeometry, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { wallLogs, type Log, type LogStyle, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS } from "./coverings";
import { box, polygons, rod, tint } from "./shapes";
import { coopered, dipper, drawings, earth, ease, heapStone, lantern, mix, piece, pole, shaded, solid, towel, whisk, type List } from "./saunaGable";
import { blockStone } from "./stonework";
import type { SurfaceName } from "./surfaces";

// Measures, in metres.

/** Thick logs with long, uneven ends, as the photo of the corner shows them. */
const LOG: LogStyle = { diameter: 0.25, rise: 0.18, overhang: 0.27 };
const R = LOG.diameter / 2;
/** The boarded end, the log wall between the rooms, the far end, and the two long walls to either side. */
const FRONT = -3;
const MID = -0.75;
const END = 2.7;
const SIDE = 1.85;
/** The steam room's inner faces. */
const IN = { x0: MID + R, x1: END - R, z: SIDE - R } as const;
const BASE = 0.12;
const COURSES = 13;
const FLOOR = 0.1;
/** The ceiling's underside: 1.94 m over the floor, as measured. */
const CEILING = FLOOR + 1.94;
/** Where the front room's boards stand on its long sides: over the outer faces of its posts and plates. */
const BOARDED = SIDE + 0.09;

const PITCH = 0.9;
const SLANT = Math.hypot(1, PITCH);
const ROOF: Roof = (() => {
  const half = SIDE + 0.92;
  // The highest logs of the long walls just touch it.
  const eave = BASE + (COURSES - 0.5) * LOG.rise + R + (R + 0.012) * SLANT - PITCH * (half - SIDE);
  const [x0, x1] = [FRONT - 0.5, END + 0.62];
  return { cx: (x0 + x1) / 2, cz: 0, length: x1 - x0, depth: 2 * half, eave, ridge: eave + PITCH * half, gablet: 1, thatch: 0.22 };
})();
const under = (z: number) => ROOF.eave + PITCH * (ROOF.depth / 2 - Math.abs(z));

/** The door on the long side, beside the ends of the logs, and the low door to the steam room, by their sides. */
const ENTRY = { from: MID - 1.31, to: MID - 0.37, bottom: FLOOR + 0.02, top: FLOOR + 1.62 } as const;
const DOOR = { from: -0.03, to: 0.87, bottom: FLOOR + 0.1, top: FLOOR + 1.6 } as const;
/** The steam room's window, three logs high. */
const WINDOW = { from: 0.82, to: 1.32, bottom: 0.605, top: 1.145 } as const;

const wall = (axis: "x" | "z", at: number, from: number, to: number, more: Partial<Wall> = {}): Wall => ({ axis, at, from, to, base: BASE, courses: COURSES, offset: axis === "x" ? 0.5 : 0, ...more });
const WALLS = {
  window: wall("x", SIDE, MID, END, { openings: [{ ...WINDOW }] }),
  far: wall("x", -SIDE, MID, END),
  end: wall("z", END, -SIDE, SIDE),
  middle: wall("z", MID, -SIDE, SIDE, { openings: [{ from: DOOR.from - 0.1, to: DOOR.to + 0.1, bottom: 0, top: DOOR.top + 0.05 }] }),
} as const;
/** The tops of the walls across it, and of the long ones. */
const TOP = BASE + (COURSES - 1) * LOG.rise + LOG.diameter;
const LONG_TOP = TOP + LOG.rise / 2;

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

// The soot.

/** The stove's box, a little off the walls by the inner door. Its mouth looks past the door to the window. */
const STOVE = { x: [IN.x0 + 0.1, IN.x0 + 1.08], z: [-IN.z + 0.1, -IN.z + 1.32], top: FLOOR + 0.72 } as const;
const STOVE_MID = { x: (STOVE.x[0] + STOVE.x[1]) / 2, z: (STOVE.z[0] + STOVE.z[1]) / 2 } as const;

/** How much of its own colour a surface inside the steam room keeps: black under the ceiling and over the stove, and a worn grey-brown near the floor. */
function steamSoot(p: Vector3): number {
  const high = ease(FLOOR + 0.1, FLOOR + 1.3, p.y);
  const stove = ease(1.9, 0.4, Math.hypot(p.x - STOVE_MID.x, p.z - STOVE_MID.z)) * ease(0.4, 1, p.y);
  return mix(0.36, 0.1, high) * mix(1, 0.5, stove);
}
/** Where smoke comes out and has blackened what is round it: a black band from the window up to the eave, over the inner door, and over the entrance. */
function smokeStain(p: Vector3): number {
  const window = p.z > 1.6 ? ease(0.46, 0.2, Math.abs(p.x - (WINDOW.from + WINDOW.to) / 2) - 0.12 * ease(WINDOW.top, 2.3, p.y)) * ease(WINDOW.bottom + 0.2, WINDOW.top + 0.05, p.y) : 0;
  const door = ease(1.3, 0.3, Math.abs(p.z - (DOOR.from + DOOR.to) / 2) - 0.1) * ease(1.2, 1.8, p.y) * ease(0.55, 0.2, Math.abs(p.x - MID));
  const entry = p.z > 1.6 ? ease(0.75, 0.3, Math.abs(p.x - (ENTRY.from + ENTRY.to) / 2)) * ease(1.45, 1.85, p.y) : 0;
  return 1 - 0.84 * Math.max(window, door, entry * 0.7);
}
/** The steam room's logs: sooty on the faces that look into it, dark and weathered outside, paler near the ground where rain and sun reach them under the eave. */
function logColour(p: Vector3, n: Vector3): Color {
  const inside = p.x > MID + 0.02 && p.x < END - 0.02 && Math.abs(p.z) < SIDE - 0.02;
  const into = inside ? Math.max(p.x < MID + 0.3 ? n.x : -1, p.x > END - 0.3 ? -n.x : -1, Math.abs(p.z) > SIDE - 0.3 ? -Math.sign(p.z) * n.z : -1) : -1;
  const dark = ease(-0.1, 0.2, into);
  const streak = 0.82 + 0.36 * hash3(Math.round(p.y * 6), Math.round(p.x * 2 + p.z * 3), 4);
  const outside = mix(0.86, 0.46, (p.y - 0.5) / 1.5) * smokeStain(p);
  const k = mix(outside, steamSoot(p) * streak, dark);
  return new Color(k * mix(1.02, 1, dark), k * mix(1.02, 1.05, dark), k * mix(1.06, 1.2, dark));
}

// The log walls.

/**
 * One old log: hewn a little flat above and below, bent, no two of a size, in short lengths so that
 * soot can change along it. Its ends are sawn or cut askew, and have cracked from the heart.
 */
function oldLog(l: Log, from: number, to: number): BufferGeometry {
  const h = (k: number) => hash3(l.at * 3.1 + k, l.y * 7.3, from + k * 0.37);
  const [high, wide] = [R * (0.99 + 0.07 * h(1)), R * (0.94 + 0.2 * h(2))];
  const sides = 10;
  const rings = Math.max(1, Math.round((to - from) / 0.36));
  const turn = h(3) * 0.6;
  const skew = [(h(4) - 0.5) * 0.35, (h(5) - 0.5) * 0.35] as const;
  /** Radii by corner: six soft faces left by the axe. */
  const face = Array.from({ length: sides }, (_, j) => 0.96 + 0.075 * Math.cos(6 * (j / sides) * 2 * Math.PI + turn * 9) * h(6) + 0.05 * (h(20 + j) - 0.5));
  const at = (i: number, j: number): Point => {
    const a = (j / sides) * 2 * Math.PI + turn;
    const bend = 0.012 * Math.sin((i / rings) * 5 + h(7) * 6);
    const k = face[j % sides]! * (1 + 0.03 * (hash3(i, l.y, l.at) - 0.5));
    const [u, w] = [Math.sin(a) * wide * k, Math.cos(a) * high * k];
    const along = from + ((to - from) * i) / rings + (i === 0 ? skew[0] * u : i === rings ? skew[1] * u : 0);
    return l.axis === "x" ? [along, l.y + w, l.at + u + bend] : [l.at + u + bend, l.y + w, along];
  };
  // Wound outwards along either axis.
  const out = (q: Point[]) => (l.axis === "z" ? q : [...q].reverse());
  const bark: Point[][] = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) bark.push(out([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]));
  const g = polygons(bark);
  // Round to the eye: each point's normal looks away from the log's heart.
  const [pos, nor] = [g.getAttribute("position"), g.getAttribute("normal")];
  for (let i = 0; i < pos.count; i++) {
    const [u, w] = [(l.axis === "x" ? pos.getZ(i) : pos.getX(i)) - l.at, pos.getY(i) - l.y];
    const n = new Vector3(u / wide, w / high, 0).normalize();
    if (l.axis === "x") nor.setXYZ(i, 0, n.y, n.x);
    else nor.setXYZ(i, n.x, n.y, 0);
  }
  const tone = 0.8 + 0.42 * h(8);
  const caps: Point[][] = [];
  const cracks: Point[][] = [];
  for (const [i, s] of [[0, -1], [rings, 1]] as const) {
    const ring = Array.from({ length: sides }, (_, j) => at(i, j));
    const heart = ring.reduce((c, p): Point => [c[0] + p[0] / sides, c[1] + p[1] / sides, c[2] + p[2] / sides], [0, 0, 0] as Point);
    const flip = (q: Point[]) => ((l.axis === "x") === (s > 0) ? q : [...q].reverse());
    caps.push(flip(ring));
    const lift = (p: Point): Point => (l.axis === "x" ? [p[0] + s * 0.003, p[1], p[2]] : [p[0], p[1], p[2] + s * 0.003]);
    for (let c = 0; c < 3; c++) {
      const j = (Math.floor(h(9 + s) * sides) + c * 3 + (c === 2 ? 1 : 0)) % sides;
      const [p, q] = [ring[j]!, ring[(j + 1) % sides]!];
      const t = 0.92 - 0.3 * h(12 + c);
      const spot = (k: number): Point => [0, 1, 2].map((d) => heart[d]! + (p[d]! + (q[d]! - p[d]!) * k - heart[d]!) * t) as Point;
      cracks.push(flip([lift(spot(0.46)), lift(spot(0.58)), lift(heart)]));
    }
  }
  const list = [tint(g, tone), tint(polygons(caps), tone * 1.45), tint(polygons(cracks), 0.12)].map((x) => shaded(x, logColour));
  return drawings(list.map((x) => ["logsX", x]))[0]!.geometry;
}
/** The logs of a wall, their ends uneven, and cut off where the roof comes down. */
function logs(w: Wall): BufferGeometry[] {
  return wallLogs(w, LOG).flatMap((l) => {
    const ragged = (end: number, corner: number, s: number) => (Math.abs(end - corner) < 0.01 ? end + s * 0.13 * (hash3(l.y, corner, l.at) - 0.55) : end);
    let [from, to] = [ragged(l.from, w.from - LOG.overhang, -1), ragged(l.to, w.to + LOG.overhang, 1)];
    if (l.axis === "z") {
      const most = ROOF.depth / 2 - (l.y + (R + 0.02) * SLANT - ROOF.eave) / PITCH;
      [from, to] = [Math.max(from, -most), Math.min(to, most)];
    }
    return to - from < 0.1 ? [] : [oldLog(l, from, to)];
  });
}
const logWall = (w: Wall): List => logs(w).map((g): List[number] => [w.axis === "x" ? "logsX" : "logsZ", g]);

/** Big stones the lowest logs lie on, not quite touching, with small ones and a dark filling between. */
function footing(axis: "x" | "z", at: number, from: number, to: number, high: number): List {
  const list: List = [];
  const span = (a: number, b: number, y0: number, y1: number, half: number): [Point, Point] => (axis === "x" ? [[a, y0, at - half], [b, y1, at + half]] : [[at - half, y0, a], [at + half, y1, b]]);
  list.push(["earth", piece(...span(from + 0.05, to - 0.05, 0, high + 0.06, 0.05), 0.2)]);
  for (let s = from, i = 0; s < to - 0.1; i++) {
    const big = i % 3 !== 2;
    const wide = Math.min(to - s, big ? 0.34 + 0.24 * hash3(i, at, 7) : 0.15 + 0.08 * hash3(i, at, 8));
    const h = high * (big ? 0.92 + 0.1 * hash3(at, i, 1) : 0.62 + 0.25 * hash3(at, i, 2));
    const out = (big ? 0.15 : 0.1) + 0.05 * hash3(i, 2, at);
    const pick = hash3(i, 5, at);
    const tone = pick > 0.75 ? new Color("#97877c") : new Color("#8b8a85");
    list.push(["granite", shaded(boulder(...span(s + 0.005, s + wide - 0.005, -0.09, h, out), i * 3.1 + at, 5), (p) => tone.clone().multiplyScalar((Math.abs(p.z) < SIDE - 0.05 && p.x < END - 0.05 ? 0.3 : 0.95) * (0.8 + 0.3 * pick)))]);
    s += wide;
  }
  return list;
}

// The boards of the front room and of the far gable.

interface Boarded {
  axis: "x" | "z";
  at: number;
  /** Which way their outer face looks, along the other axis. */
  out: 1 | -1;
  seed: number;
  /** How thick they are. The room's edge lies within it. */
  thick?: number;
}
/** Rough upright boards from `from` to `to`, wide and narrow, each a little forward or back of the next, up to `top`. Their feet are rotten and uneven. */
function uprights(b: Boarded, from: number, to: number, bottom: number, top: (u: number) => number): BufferGeometry[] {
  const widths: number[] = [];
  let sum = 0;
  while (sum < to - from) {
    const w = 0.13 + 0.17 * hash3(widths.length, b.seed, from);
    widths.push(w);
    sum += w;
  }
  const k = (to - from) / sum;
  const thick = b.thick ?? 0.028;
  let u = from;
  return widths.map((w0, i) => {
    // Each laps the next a little, so that no light comes in between.
    const [u0, u1] = [u, u + w0 * k + 0.012];
    u += w0 * k;
    const foot = bottom + 0.09 * hash3(i, b.seed, 5) * (bottom < 0.3 ? 1 : 0.2) - 0.03;
    const askew = 0.03 * (hash3(i, b.seed, 7) - 0.5);
    const g = new BoxGeometry(1, 1, thick, 1, 6);
    const p = g.getAttribute("position");
    // No two that overlap lie in one plane, across two runs either.
    const push = (i % 2 ? 0.014 : -0.006) + 0.0017 * (b.seed % 5);
    for (let j = 0; j < p.count; j++) {
      const along = p.getX(j) < 0 ? u0 : u1;
      const y = mix(foot + (p.getX(j) < 0 ? askew : -askew), top(along), p.getY(j) + 0.5);
      const depth = p.getZ(j) * b.out > 0 ? b.at + b.out * (thick / 2 + push) : b.at - b.out * (thick / 2 + 0.0012 * (i % 2) + 0.0005 * (b.seed % 5));
      if (b.axis === "x") p.setXYZ(j, along, y, depth);
      else p.setXYZ(j, depth, y, along);
    }
    // Along z the box is mirrored, so its faces are wound the other way.
    if (b.axis === "z") {
      const index = g.getIndex()!;
      for (let j = 0; j < index.count; j += 3) {
        const [x, y] = [index.getX(j), index.getX(j + 1)];
        index.setX(j, y);
        index.setX(j + 1, x);
      }
    }
    g.computeVertexNormals();
    const pick = hash3(i, b.seed, 9);
    // Nearly black under the eave, greyer below, with an odd paler board.
    const tone = pick > 0.82 ? 1.25 : 0.66 + 0.42 * pick;
    return shaded(g, (q, n) => {
      const outside = (b.axis === "x" ? n.z : n.x) * b.out > 0.5;
      const by = tone * smokeStain(q) * mix(0.6, 1, (q.y - foot) / 0.4);
      return outside ? new Color(1.02 * by, 0.95 * by, 0.85 * by).multiplyScalar(b.axis === "x" ? mix(1.08, 0.72, (q.y - 0.5) / 1.4) : 0.95) : new Color(0.98 * by, 0.84 * by, 0.67 * by).multiplyScalar(mix(1, 0.45, (q.y - 1.4) / 1.6));
    });
  });
}
/** The surface whose grain runs down boards that stand along x, or along z. */
const upright = (axis: "x" | "z"): SurfaceName => (axis === "x" ? "roofBoardsZ" : "roofBoardsX");
const boards = (b: Boarded, ...run: [from: number, to: number, bottom: number, top: (u: number) => number]): List => uprights(b, ...run).map((g) => [upright(b.axis), g]);
/** How far what closes a wall or a gable reaches up between the roof's poles, so that no light comes in over it. */
const INTO = 0.03;
/** Where the side boards end, against the ends of the logs. */
const JOINT = MID - LOG.overhang + 0.03;
const PLATE = 0.09;

/** The boarded end of the front room, from the ground to the ridge, on a frame of two posts, a sill, a rail and a tie. */
function frontEnd(): List {
  const list: List = [];
  const top = (z: number) => under(z) + INTO;
  list.push(...boards({ axis: "z", at: FRONT, out: -1, seed: 3 }, -BOARDED - 0.012, 0, 0.05, top), ...boards({ axis: "z", at: FRONT, out: -1, seed: 9 }, 0, BOARDED + 0.012, 0.05, top));
  const x = FRONT + 0.02;
  for (const z of [-SIDE, SIDE]) list.push(["boards", tint(rod(V(x + 0.07, 0.04, z), V(x + 0.07, TOP, z), 0.075, 8), 0.8)]);
  for (const [y, r, half] of [[0.16, 0.07, SIDE], [1.32, 0.045, SIDE], [TOP - 0.02, 0.09, SIDE + 0.06], [3.35, 0.05, 1.0]] as const) list.push(["logsZ", pole(V(x + 0.06, y, -half), V(x + 0.06, y, half), r, 0.75, 8)]);
  return list;
}
/** One long side of the front room. The entrance is in the one that looks to +z, and has its door against the log ends. */
function frontSide(side: 1 | -1): List {
  const z = side * BOARDED;
  const top = () => under(BOARDED + 0.02) + INTO;
  const list: List = [];
  const b: Boarded = { axis: "x", at: z, out: side, seed: side > 0 ? 12 : 17 };
  if (side > 0) {
    list.push(...boards(b, FRONT - 0.03, ENTRY.from - 0.02, 0.05, top), ...boards({ ...b, seed: 14 }, ENTRY.from - 0.02, ENTRY.to + 0.02, ENTRY.top + 0.03, top));
    // The doorway's two posts, its lintel and its worn sill, and the strip that closes it against the log ends.
    const post = (x0: number, x1: number, y0: number, y1: number, tone: number, deep = 0) => list.push(["boards", shaded(piece([x0, y0, SIDE - 0.05 + deep], [x1, y1, BOARDED + 0.045 - deep], tone, 0.06), (p) => smokeStain(p))]);
    post(ENTRY.from - 0.09, ENTRY.from, 0.03, ENTRY.top + 0.1, 0.95);
    post(ENTRY.to, ENTRY.to + 0.09, 0.03, ENTRY.top + 0.1, 1.1);
    post(ENTRY.from, ENTRY.to, ENTRY.top, ENTRY.top + 0.09, 0.9, 0.006);
    list.push(["boardsX", piece([ENTRY.from - 0.04, 0.02, SIDE - 0.08], [ENTRY.to + 0.04, ENTRY.bottom, BOARDED + 0.08], 1.25)]);
    list.push(...boards({ ...b, seed: 16 }, ENTRY.to + 0.06, JOINT + 0.05, 0.05, top));
  } else list.push(...boards(b, FRONT - 0.03, JOINT + 0.05, 0.05, top));
  // The plate the rafters stand on runs on from the logs. Rails between the posts carry the boards.
  list.push(["logsX", shaded(tint(rod(V(FRONT + 0.02, under(SIDE) - (PLATE + 0.012) * SLANT, side * SIDE), V(JOINT + 0.06, under(SIDE) - (PLATE + 0.012) * SLANT, side * SIDE), PLATE, 9), 0.75), smokeStain)]);
  const rail = side > 0 ? ENTRY.from - 0.09 : JOINT + 0.06;
  for (const y of [0.16, 1.3]) list.push(["logsX", pole(V(FRONT + 0.05, y, side * SIDE), V(rail, y, side * SIDE), 0.05, 0.75, 8)]);
  return list;
}
/** The far gable: rough boards over the logs, as the photo from the road shows it. */
function farGable(): List {
  const b: Boarded = { axis: "z", at: END + 0.07, out: 1, seed: 21 };
  const foot = TOP - 0.12;
  const half = ROOF.depth / 2 - (foot - ROOF.eave) / PITCH - 0.02;
  const top = (z: number) => under(z) + INTO;
  const list: List = [...boards(b, -half, 0, foot, top), ...boards({ ...b, seed: 28 }, 0, half, foot, top)];
  list.push(["logsZ", pole(V(END, 3.4, -0.95), V(END, 3.4, 0.95), 0.05, 0.6)]);
  return list;
}
/** The boxes of a gable's triangle, in steps. */
const gableBoxes = (x: number, thick: number): PartBox[] =>
  [0, 1, 2, 3].map((i) => {
    const rise = (ROOF.ridge - TOP) / 4;
    const y = TOP + i * rise;
    const half = Math.min(SIDE, (ROOF.ridge - y - rise / 2) / PITCH);
    return solid([x - thick, y, -half], [x + thick, y + rise, half]);
  });

// The stove.

/** A boulder that fills a box: rounded, dented, and squarer the higher `square` is. */
function boulder(min: Point, max: Point, seed: number, square = 3.4): BufferGeometry {
  const ball = new IcosahedronGeometry(1, 2);
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal");
  const g = mergeVertices(ball, 1e-3);
  const p = g.getAttribute("position");
  const mid = [0, 1, 2].map((d) => (min[d]! + max[d]!) / 2);
  const half = [0, 1, 2].map((d) => (max[d]! - min[d]!) / 2);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)];
    const r = (Math.abs(q[0]!) ** square + Math.abs(q[1]!) ** square + Math.abs(q[2]!) ** square) ** (-1 / square);
    // A few broad dents, and a little roughness.
    const dent = 0.075 * Math.sin(q[0]! * 2.3 + seed * 1.7) * Math.sin(q[1]! * 2.9 + seed * 2.3) + 0.06 * Math.sin(q[2]! * 3.1 + seed * 3.1) - 0.05;
    const k = r * (1 + dent + 0.05 * (hash3(i, seed, 3) - 0.5));
    p.setXYZ(i, mid[0]! + q[0]! * k * half[0]!, mid[1]! + q[1]! * k * half[1]!, mid[2]! + q[2]! * k * half[2]!);
  }
  g.computeVertexNormals();
  return g;
}

const MOUTH = { from: STOVE_MID.x - 0.2, to: STOVE_MID.x + 0.18, bottom: FLOOR + 0.02, top: FLOOR + 0.35 } as const;

/** The stove without a chimney: big boulders in clay round a low mouth under one long stone, embers in it, and a high heap of stones on top. */
function stove(): List {
  const list: List = [];
  const [x0, x1] = STOVE.x;
  const [z0, z1] = STOVE.z;
  const { top } = STOVE;
  const low = FLOOR - 0.05;
  // Clay between the stones, round the fire's room.
  const clay = (a: Point, b: Point) => list.push(["mortar", shaded(tint(box({ min: a, max: b }), "#7d6654"), (p) => mix(0.9, 0.45, (p.y - 0.4) / 0.4))]);
  const c = 0.07;
  clay([x0 + c, low, z0 + c], [MOUTH.from, top - 0.05, z1 - c]);
  clay([MOUTH.to, low, z0 + c], [x1 - c, top - 0.05, z1 - c]);
  clay([MOUTH.from, MOUTH.top, z0 + c], [MOUTH.to, top - 0.05, z1 - c]);
  // Its stones, course by course: grey, brown and a few pinkish, pale with ash low down, and black over the mouth and at the top.
  let n = 0;
  const stone = (a: Point, b: Point, square = 3.4) => {
    n++;
    const pick = hash3(n, 3, 5);
    const own = new Color(pick > 0.75 ? "#a88f80" : pick > 0.45 ? "#9c9488" : "#98989a").multiplyScalar(0.85 + 0.35 * hash3(n, 4, 5));
    list.push(["granite", shaded(boulder(a, b, n * 1.31, square), (p) => {
      const over = p.z > z1 - 0.2 ? ease(0.42, 0.1, Math.abs(p.x - STOVE_MID.x)) * ease(MOUTH.top - 0.12, MOUTH.top + 0.08, p.y) : 0;
      return own.clone().multiplyScalar(mix(1.05, 0.55, (p.y - 0.25) / 0.55) * (1 - 0.72 * over));
    })]);
  };
  const deep = 0.3;
  const [y1, y2] = [FLOOR + 0.37, FLOOR + 0.54];
  // The front: a tall stone on each side of the mouth, the long one over it, and a course on that.
  stone([x0 - 0.02, low, z1 - deep], [MOUTH.from + 0.015, y1 + 0.02, z1 + 0.02]);
  stone([MOUTH.to - 0.015, low, z1 - deep], [x1 + 0.02, FLOOR + 0.24, z1 + 0.03]);
  stone([MOUTH.to - 0.01, FLOOR + 0.19, z1 - deep], [x1 + 0.01, y1 + 0.02, z1 + 0.01]);
  stone([MOUTH.from - 0.16, MOUTH.top - 0.02, z1 - deep], [MOUTH.to + 0.13, y2 + 0.02, z1 + 0.035], 4.5);
  stone([x0 - 0.01, y1 - 0.02, z1 - deep], [MOUTH.from - 0.13, y2 + 0.03, z1]);
  stone([MOUTH.to + 0.1, y1 - 0.01, z1 - deep], [x1 + 0.015, y2 + 0.02, z1 + 0.01]);
  const across = (from: number, to: number, y: readonly [number, number], z: readonly [number, number], cuts: readonly number[]) => cuts.slice(0, -1).forEach((t, i) => stone([mix(from, to, t) - 0.012, y[0] - 0.02, z[0]], [mix(from, to, cuts[i + 1]!) + 0.012, y[1] - 0.03 * hash3(n, 8, 1), z[1] + 0.02 * hash3(n, 9, 1)]));
  across(x0, x1, [y2, top], [z1 - deep, z1], [0, 0.3, 0.52, 0.78, 1]);
  // The two sides and the back.
  const along = (x: readonly [number, number], y: readonly [number, number], cuts: readonly number[]) => cuts.slice(0, -1).forEach((t, i) => stone([x[0], y[0] - 0.02, mix(z0, z1 - deep, t) - 0.012], [x[1] + 0.02 * hash3(n, 9, 1), y[1] - 0.025 * hash3(n, 8, 1), mix(z0, z1 - deep, cuts[i + 1]!) + 0.02]));
  const right = [x1 - 0.28, x1] as const;
  along(right, [low + 0.02, FLOOR + 0.28], [0, 0.42, 1]);
  along(right, [FLOOR + 0.28, y2], [0, 0.25, 0.68, 1]);
  along(right, [y2, top], [0, 0.4, 0.72, 1]);
  const left = [x0 - 0.01, x0 + 0.26] as const;
  along(left, [low + 0.02, FLOOR + 0.31], [0, 0.55, 1]);
  along(left, [FLOOR + 0.31, y2 + 0.01], [0, 0.32, 0.7, 1]);
  along(left, [y2, top], [0, 0.48, 1]);
  across(x0 + 0.22, x1 - 0.22, [y2, top], [z0, z0 + 0.24], [0, 0.5, 1]);
  // The fire's room behind the mouth, black, and the bed under the heap.
  const [ma, mb, mz0, mz1, my0, my1] = [MOUTH.from + 0.004, MOUTH.to - 0.004, z1 - 0.78, z1 - c + 0.001, MOUTH.bottom, MOUTH.top - 0.004];
  list.push(["soot", polygons([
    [[ma, my0, mz0], [mb, my0, mz0], [mb, my1, mz0], [ma, my1, mz0]],
    [[ma, my0, mz1], [ma, my0, mz0], [ma, my1, mz0], [ma, my1, mz1]],
    [[mb, my0, mz0], [mb, my0, mz1], [mb, my1, mz1], [mb, my1, mz0]],
    [[ma, my1, mz0], [mb, my1, mz0], [mb, my1, mz1], [ma, my1, mz1]],
    [[ma, my0, mz1 + 0.05], [mb, my0, mz1 + 0.05], [mb, my0, mz0], [ma, my0, mz0]],
    [[x0 + 0.1, top - 0.04, z1 - 0.1], [x1 - 0.1, top - 0.04, z1 - 0.1], [x1 - 0.1, top - 0.04, z0 + 0.1], [x0 + 0.1, top - 0.04, z0 + 0.1]],
  ])]);
  // Embers in a low bed, some gone dark, spilling to the mouth, and two burnt ends of logs.
  for (let i = 0; i < 40; i++) {
    const [a, b] = [hash3(i, 1, 6), hash3(i, 2, 6)];
    const size = 0.022 + 0.024 * hash3(i, 3, 6);
    list.push([i % 4 === 3 ? "soot" : "embers", tint(new IcosahedronGeometry(size, 0).rotateY(i).translate((ma + mb) / 2 + (a - 0.5) * 0.31, my0 + size * 0.6 + 0.035 * (1 - Math.abs(a - 0.5) * 2), z1 - 0.07 - b * 0.42), 0.5 + 0.5 * hash3(i, 4, 6))]);
  }
  for (const [dx, t] of [[-0.06, 0.4], [0.08, -0.35]] as const) list.push(["soot", rod(V(STOVE_MID.x + dx - t * 0.2, my0 + 0.11, z1 - 0.55), V(STOVE_MID.x + dx + t * 0.12, my0 + 0.08, z1 - 0.1), 0.036, 7, 0.026)]);
  // The heap: large stones at its foot, smaller ones up to a blunt top, as in the photo of 1952.
  let m = 0;
  for (const l of [{ y: 0.03, share: 0.86, r: 0.118, step: 0.19 }, { y: 0.15, share: 0.7, r: 0.105, step: 0.175 }, { y: 0.27, share: 0.5, r: 0.092, step: 0.16 }, { y: 0.38, share: 0.26, r: 0.08, step: 0.15 }]) {
    const [hx, hz] = [((x1 - x0) / 2 - 0.06) * l.share, ((z1 - z0) / 2 - 0.06) * l.share];
    const [nx, nz] = [Math.max(1, Math.round((2 * hx) / l.step)), Math.max(1, Math.round((2 * hz) / l.step))];
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        m++;
        const [u, w] = [(2 * i) / nx - 1, (2 * j) / nz - 1];
        if (Math.abs(u) + Math.abs(w) > 1.85) continue;
        const r = l.r * (0.72 + 0.5 * hash3(m, 3, 3));
        list.push(["granite", shaded(heapStone([STOVE_MID.x + u * hx + (hash3(m, 1, 3) - 0.5) * 0.06, top + l.y + (hash3(m, 4, 3) - 0.5) * 0.04, STOVE_MID.z + w * hz + (hash3(m, 2, 3) - 0.5) * 0.06], r, m + 0.7), () => 0.45)]);
      }
  }
  // The one great stone that stands at the front of it.
  list.push(["granite", shaded(boulder([STOVE_MID.x - 0.12, top - 0.02, z1 - 0.36], [STOVE_MID.x + 0.22, top + 0.25, z1 - 0.1], 7.7, 2.5), (p) => mix(0.42, 0.28, (p.y - top) / 0.25))]);
  return list;
}

// The platform.

/** The platform on the far wall, 0.85 m over the floor as measured, and the low bench before it. */
const PLATFORM = { x: [IN.x1 - 0.74, IN.x1], top: FLOOR + 0.85 } as const;
const STEP = { x: [PLATFORM.x[0] - 0.32, PLATFORM.x[0] - 0.05], z: [-0.95, 1.1], top: FLOOR + 0.4 } as const;
/** The worn top and the pale front edge of a plank. */
const plank = (min: Point, max: Point, tone: number, amount = 0.2): List[number] => ["wood", shaded(piece(min, max, tone, amount), (_, n) => (n.x < -0.5 || n.z > 0.5 ? 1.45 : n.y > 0.5 ? 1 : 0.45))];
/** Two wide old planks on two frames of splayed posts, and one thick plank on legs before them, as in the photo of the inside. */
function platform(): List {
  const list: List = [];
  const z = IN.z - 0.006;
  const middle = PLATFORM.x[0] + 0.39;
  list.push(plank([PLATFORM.x[0], PLATFORM.top - 0.05, -z], [middle - 0.008, PLATFORM.top, z], 0.66), plank([middle + 0.008, PLATFORM.top - 0.055, -z + 0.01], [PLATFORM.x[1], PLATFORM.top - 0.006, z - 0.01], 0.5));
  for (const at of [-1.02, 1.02]) {
    list.push(["wood", tint(rod(V(PLATFORM.x[0] - 0.03, PLATFORM.top - 0.1, at), V(PLATFORM.x[1], PLATFORM.top - 0.1, at), 0.05, 8), 0.5)]);
    for (const [dx, lean] of [[0.06, -0.03], [0.38, 0.05]] as const) list.push(["wood", tint(rod(V(PLATFORM.x[0] + dx + lean, FLOOR - 0.03, at), V(PLATFORM.x[0] + dx, PLATFORM.top - 0.11, at), 0.045, 6, 0.04), dx < 0.1 ? 0.78 : 0.55)]);
  }
  list.push(plank([STEP.x[0], STEP.top - 0.055, STEP.z[0]], [STEP.x[1], STEP.top, STEP.z[1]], 0.95));
  for (const at of [STEP.z[0] + 0.22, STEP.z[1] - 0.22]) for (const x of [STEP.x[0] + 0.06, STEP.x[1] - 0.06]) list.push(["wood", tint(rod(V(x + (x < STEP.x[0] + 0.1 ? -0.03 : 0.03), FLOOR - 0.03, at), V(x, STEP.top - 0.05, at), 0.033, 6), 0.85)]);
  return list;
}

// Floors, ceiling, window and inner door.

/** Boards laid side by side over the earth, of all widths, their ends and joints uneven. */
function planking(axis: "x" | "z", from: number, to: number, across: readonly [number, number], tone: (at: number) => number, seed: number, begin: (at: number) => number = () => 0): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  let s = across[0];
  for (let i = 0; s < across[1] - 0.05; i++) {
    let w = Math.min(across[1] - s, 0.16 + 0.15 * hash3(i, seed, 1));
    if (across[1] - s - w < 0.1) w = across[1] - s;
    const [a, b] = [from + begin(s + w / 2) + 0.03 * hash3(i, seed, 2), to - 0.03 * hash3(i, seed, 3)];
    const y = FLOOR - 0.008 * hash3(i, seed, 4);
    const [min, max]: [Point, Point] = axis === "x" ? [[a, y - 0.04, s + 0.005], [b, y, s + w - 0.005]] : [[s + 0.005, y - 0.04, a], [s + w - 0.005, y, b]];
    list.push(piece(min, max, tone(s + w / 2) * (0.8 + 0.4 * hash3(i, seed, 5)), 0));
    s += w;
  }
  return list;
}
/** Where the hearth stone lies before the stove's mouth, as in the plan. */
const HEARTH = { x: [STOVE.x[0] + 0.06, STOVE.x[1] - 0.04], z: [STOVE.z[1] - 0.02, STOVE.z[1] + 0.46] } as const;
function floor(): List {
  const list: List = [];
  list.push(["earth", earth([MID, END - 0.05], [-SIDE + 0.05, SIDE - 0.05], FLOOR - 0.035, () => 0.4)], ["earth", earth([FRONT + 0.02, MID], [-BOARDED + 0.02, BOARDED - 0.02], FLOOR - 0.035, () => 0.5)]);
  list.push(["earth", piece([FRONT + 0.03, -0.02, -BOARDED + 0.03], [MID, FLOOR - 0.06, BOARDED - 0.03], 0.5)]);
  // What closes the joint under the wall between the rooms.
  list.push(["earth", piece([MID - 0.05, 0, -SIDE + 0.05], [MID + 0.05, 0.17, SIDE - 0.05], 0.3)]);
  // Beside the stove the boards begin where its stones end, and at the hearth stone where that does.
  for (const g of planking("x", MID + 0.06, IN.x1 - 0.02, [-IN.z + 0.02, IN.z - 0.02], () => 0.62, 3, (z) => (z < HEARTH.z[1] - 0.04 ? STOVE.x[1] - MID - 0.04 : 0))) list.push(["planksX", shaded(g, (p) => mix(1, 0.72, ease(0.8, 0.2, Math.hypot(p.x - STOVE.x[1], p.z - STOVE.z[1]))))]);
  for (const g of planking("z", -BOARDED + 0.05, BOARDED - 0.06, [FRONT + 0.04, MID - 0.04], (x) => 0.6 + 0.2 * ease(1.1, 0.2, Math.abs(x - (ENTRY.from + ENTRY.to) / 2)), 8)) list.push(["planksZ", g]);
  // One flat hearth stone, pale with ash.
  list.push(["granite", shaded(blockStone([HEARTH.x[0], FLOOR - 0.12, HEARTH.z[0]], [HEARTH.x[1], FLOOR + 0.012, HEARTH.z[1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0]], 33, 0.14), (p) => mix(0.72, 0.4, (p.z - HEARTH.z[0]) / 0.5))]);
  return list;
}

/** The ceiling of thin logs on one beam, black below, with earth on it. */
function ceiling(): List {
  const list: List = [];
  const count = 25;
  const r = 0.067;
  for (let i = 0; i < count; i++) {
    const z = -IN.z + 0.06 + ((2 * IN.z - 0.12) * i) / (count - 1);
    const own = r * (0.92 + 0.12 * hash3(i, 1, 3));
    list.push(["logsX", shaded(tint(rod(V(MID + 0.03, CEILING + own, z), V(END - 0.03, CEILING + own, z), own, 7), 0.85 + 0.3 * hash3(i, 2, 3)), (_, n) => (n.y > 0.1 ? 0.4 : 0.15))]);
  }
  list.push(["logsZ", shaded(tint(rod(V(0.8, CEILING - 0.085, -SIDE), V(0.8, CEILING - 0.085, SIDE), 0.095, 10), 1), () => 0.17)]);
  list.push(["earth", earth([MID + 0.05, END], [-IN.z, IN.z], CEILING + 0.13, (x, z) => 0.4 + 0.2 * hash3(Math.round(x * 3), 1, Math.round(z * 3)))]);
  return list;
}

/** The window's frame through the wall, without its sash. */
function windowFrame(): List {
  const { from, to, bottom, top } = WINDOW;
  const list: List = [];
  const at = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => list.push(["boards", shaded(piece([x0, y0, SIDE + z0], [x1, y1, SIDE + z1], 1.2, 0.06), (p, n) => (n.z < -0.5 || p.z < SIDE - 0.02 ? 0.3 : mix(0.5, 1, smokeStain(p))))]);
  for (const [a, b] of [[from - 0.05, from + 0.012], [to - 0.012, to + 0.05]] as const) at(a, b, bottom - 0.02, top + 0.02, -R - 0.02, R + 0.02);
  at(from - 0.07, to + 0.07, top - 0.012, top + 0.05, -R - 0.024, R + 0.03);
  at(from - 0.09, to + 0.09, bottom - 0.045, bottom + 0.012, -R - 0.028, R + 0.05);
  return list;
}
/** The sash that was lifted out to let the smoke go, leaning on the logs under the window: four panes. */
function sash(): List {
  const [wide, high] = [WINDOW.to - WINDOW.from - 0.03, WINDOW.top - WINDOW.bottom - 0.03];
  const lean = 0.22;
  const put = (g: BufferGeometry) => g.rotateX(-lean).rotateY(0.05).translate(WINDOW.from - 0.28, 0.02, SIDE + R + 0.29);
  const bar = (x0: number, x1: number, y0: number, y1: number, t = 0.017): List[number] => ["boards", put(piece([x0, y0, -t], [x1, y1, t], 1.35, 0.05))];
  const [w, f] = [wide / 2, 0.042];
  return [bar(-w, -w + f, 0, high), bar(w - f, w, 0, high), bar(-w + f, w - f, 0, f, 0.016), bar(-w + f, w - f, high - f, high, 0.016), bar(-0.012, 0.012, f, high - f, 0.012), bar(-w + f, w - f, high / 2 - 0.012, high / 2 + 0.012, 0.0115), ["dark", tint(put(box({ min: [-w + f, f, -0.003], max: [w - f, high - f, 0.003] })), 2.2)]];
}

/** The low door's frame: posts the logs are tongued into, a lintel and a high sill, all black round the top. */
function doorCase(): List {
  const list: List = [];
  const out = R + 0.02;
  const post = (z0: number, z1: number, y0: number, y1: number, tone: number, by = out) => list.push(["boards", shaded(piece([MID - by, y0, z0], [MID + by, y1, z1], tone, 0.05), (p, n) => (n.x > 0.5 || p.x > MID + 0.05 ? 0.35 : 0.25 + 0.9 * smokeStain(p)))]);
  post(DOOR.from - 0.13, DOOR.from, 0.08, DOOR.top + 0.13, 1);
  post(DOOR.to, DOOR.to + 0.13, 0.08, DOOR.top + 0.13, 1.1);
  post(DOOR.from, DOOR.to, DOOR.top, DOOR.top + 0.125, 0.85, out - 0.006);
  list.push(["logsZ", shaded(piece([MID - R - 0.02, 0.02, DOOR.from - 0.02], [MID + R + 0.02, DOOR.bottom, DOOR.to + 0.02], 1.05, 0.04), (p) => (p.x > MID ? 0.6 : 1))]);
  return list;
}

// What stands and hangs about.

/** The bench of the front room along its boarded end, as in the plan. */
const BENCH = { x: [FRONT + 0.15, FRONT + 0.47], z: [-1.1, 1.5], top: FLOOR + 0.43 } as const;
const LANTERN: Point = [FRONT + 0.31, BENCH.top, -0.55];
function frontBench(): List {
  const list: List = [];
  list.push(["wood", shaded(piece([BENCH.x[0], BENCH.top - 0.06, BENCH.z[0]], [BENCH.x[1], BENCH.top, BENCH.z[1]], 0.95), (_, n) => (n.y > 0.5 ? 1 : 1.2))]);
  for (const z of [BENCH.z[0] + 0.25, BENCH.z[1] - 0.25]) for (const x of [BENCH.x[0] + 0.07, BENCH.x[1] - 0.07]) list.push(["wood", tint(rod(V(x + (x < FRONT + 0.3 ? -0.03 : 0.04), FLOOR - 0.03, z), V(x, BENCH.top - 0.05, z), 0.035, 6), 0.75)]);
  lantern(list, LANTERN);
  // A bucket for the water at its near end.
  coopered(list, [FRONT + 0.31, BENCH.top, 0.42], 0.115, 0.14, 0.24, 1, 0.18);
  return list;
}
/** The pole over the front room, for whisks and clothes, between its end and an arm out of the back wall. */
function whiskPole(): List {
  const list: List = [];
  const [y, z] = [1.86, -BOARDED + 0.42];
  const to = JOINT - 0.12;
  list.push(["logsX", pole(V(FRONT + 0.05, y, z), V(to, y, z), 0.026, 1)]);
  list.push(["wood", piece([to - 0.13, y - 0.075, -BOARDED + 0.03], [to - 0.07, y - 0.02, z + 0.07], 0.9)]);
  [-2.7, -2.47, -2.28, -1.62, -1.42].forEach((x, i) => whisk(list, [x, y + 0.03 + 0.02 * (i % 2), z + (i % 2 ? 0.034 : -0.034)], [0.05 * (hash3(i, 1, 1) - 0.5), -1, i % 2 ? 0.05 : -0.05], 60 + i, 0.52));
  towel(list, [-1.96, y + 0.028, z + 0.03], "x", 0.36, 0.74, 0.95);
  return list;
}
/** Split alder stacked against the back wall, in the corner behind the inner door. */
const WOOD = { x: [-1.86, -0.98], z: [-BOARDED + 0.08, -BOARDED + 0.5] } as const;
function woodpile(): List {
  const list: List = [];
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 8 - (row % 2) - (row > 4 ? 2 : 0); i++) {
      const h = (k: number) => hash3(i, row, k);
      const [x, y] = [WOOD.x[0] + 0.06 + (i + (row % 2) * 0.5) * 0.109 + 0.012 * h(1), FLOOR + 0.045 + row * 0.083];
      const g = rod(V(x, y, WOOD.z[0] + 0.03 * h(4)), V(x + 0.01, y, WOOD.z[1] - 0.05 * h(3)), 0.053 + 0.008 * h(2), 5);
      list.push(["logsZ", shaded(tint(g, 0.8 + 0.35 * h(5)), (_, n) => (n.z > 0.8 ? new Color(1.8, 1.35, 0.98) : 0.8))]);
    }
  return list;
}

/** Tubs by the stove: the tall one for hot water, wider at its foot, on short legs, where the plan has a tank, and a low one with two ears. */
const TUB = { x: STOVE.x[1] + 0.3, z: -IN.z + 0.3 } as const;
const WASH = { x: TUB.x + 0.53, z: -IN.z + 0.29 } as const;
function tubs(): List {
  const list: List = [];
  coopered(list, [TUB.x, FLOOR + 0.09, TUB.z], 0.245, 0.205, 0.56, 0.78, 0.44);
  for (let i = 0; i < 3; i++) list.push(["wood", tint(rod(V(TUB.x + Math.sin(i * 2.094) * 0.215, FLOOR - 0.01, TUB.z + Math.cos(i * 2.094) * 0.215), V(TUB.x + Math.sin(i * 2.094) * 0.215, FLOOR + 0.13, TUB.z + Math.cos(i * 2.094) * 0.215), 0.035, 6), 0.7)]);
  list.push(["wood", tint(rod(V(TUB.x + 0.03, FLOOR + 0.2, TUB.z + 0.225), V(TUB.x + 0.05, FLOOR + 0.2, TUB.z + 0.32), 0.015, 7), 1.25)]);
  coopered(list, [WASH.x, FLOOR, WASH.z], 0.19, 0.225, 0.21, 0.98, 0.12);
  for (const s of [-1, 1]) list.push(["wood", piece([WASH.x + s * 0.224 - 0.013, FLOOR + 0.17, WASH.z - 0.045], [WASH.x + s * 0.224 + 0.013, FLOOR + 0.29, WASH.z + 0.045], 1)]);
  // A whisk soaks in it.
  whisk(list, [WASH.x + 0.1, FLOOR + 0.5, WASH.z + 0.1], [-0.35, -1, -0.3], 71, 0.5);
  return list;
}

/** The bench under the window with the wash trough of 1903 on it, a bucket and a dipper. */
const LOW = { x: [0.24, 1.36], z: [IN.z - 0.35, IN.z - 0.03], top: FLOOR + 0.4 } as const;
function windowBench(): List {
  const list: List = [];
  list.push(["wood", shaded(piece([LOW.x[0], LOW.top - 0.055, LOW.z[0]], [LOW.x[1], LOW.top, LOW.z[1]], 0.72), (_, n) => (n.y > 0.5 ? 1 : 1.3))]);
  for (const x of [LOW.x[0] + 0.14, LOW.x[1] - 0.14]) for (const z of [LOW.z[0] + 0.06, LOW.z[1] - 0.06]) list.push(["wood", tint(rod(V(x + (x < 0.6 ? -0.07 : 0.07), FLOOR - 0.03, z), V(x, LOW.top - 0.045, z), 0.032, 6), 0.8)]);
  // The trough, hollowed out of half a log: a wide rim, sloping sides and four pegs for legs.
  const [x0, x1, z0, z1] = [0.6, 1.28, LOW.z[0] + 0.02, LOW.z[1] - 0.01];
  const [foot, rim] = [LOW.top + 0.055, LOW.top + 0.21];
  const [a, b] = [0.055, 0.12];
  const ring = (dx: number, dz: number, y: number): Point[] => [[x0 + dx, y, z1 - dz], [x1 - dx, y, z1 - dz], [x1 - dx, y, z0 + dz], [x0 + dx, y, z0 + dz]];
  const [outer, below, inner, bed] = [ring(0, 0, rim), ring(0.05, 0.07, foot), ring(a, a, rim), ring(b + 0.03, b, foot + 0.04)];
  const sides = (from: Point[], to: Point[]) => from.map((p, i): Point[] => [p, from[(i + 1) % 4]!, to[(i + 1) % 4]!, to[i]!]);
  list.push(["wood", tint(polygons([...sides(below, outer), ...sides(outer, inner)]), 1.05)], ["wood", tint(polygons([...sides(inner, bed), bed]), 0.6)]);
  for (const x of [x0 + 0.13, x1 - 0.13]) for (const z of [z0 + 0.09, z1 - 0.09]) list.push(["wood", tint(rod(V(x + (x < 0.9 ? -0.03 : 0.03), LOW.top - 0.004, z), V(x, foot + 0.02, z), 0.016, 6), 1)]);
  dipper(list, [0.44, LOW.top, (LOW.z[0] + LOW.z[1]) / 2 + 0.03], 3.5);
  return list;
}

/** Two whisks on the platform. */
function onPlatform(): List {
  const list: List = [];
  whisk(list, [PLATFORM.x[0] + 0.42, PLATFORM.top + 0.055, -0.62], [0.1, 0.02, 1], 11, 0.56);
  whisk(list, [PLATFORM.x[0] + 0.2, PLATFORM.top + 0.055, -0.4], [-0.12, 0.02, 1], 12, 0.54);
  return list;
}

/** Split poles leaning on the logs beside the window to dry, as in the photo of the front. */
function leaningPoles(): List {
  const face = SIDE + R;
  return ([[2.02, 1.62, 0.62, 1.12, 0.05], [2.16, 1.98, 0.7, 1.38, 0.045], [2.24, 2.32, 0.56, 1.5, 0.036], [2.46, 2.36, 0.66, 1.3, 0.05], [1.86, 2.44, 0.5, 1.02, 0.032], [2.62, 2.52, 0.48, 1.42, 0.04]] as const).map(([x, foot, out, high, r], i): List[number] => ["boards", pole(V(foot, 0, face + out), V(x, high, face + r + 0.025 + 0.012 * i), r, 1.35, i % 2 ? 5 : 7)]);
}

/** The roof's timbers: pairs of thin round rafters that run on past the walls to the eaves, each with a tie. */
function rafters(): List {
  const list: List = [];
  const r = 0.06;
  const drop = (r + 0.004) * SLANT;
  const foot = ROOF.depth / 2 - 0.12;
  [FRONT + 0.2, -2.1, -1.2, -0.3, 0.65, 1.6, END - 0.12].forEach((x, i) => {
    for (const s of [1, -1]) list.push(["boards", shaded(pole(V(x + s * 0.03, under(foot) - drop, s * foot), V(x + s * 0.03, under(0) - drop + 0.02, 0), r, 0.8), (p) => mix(1, 0.4, (p.y - 2.2) / 1.8))]);
    if (i > 0 && i < 6) list.push(["logsZ", pole(V(x + 0.09, 3.42, -0.92), V(x + 0.09, 3.42, 0.92), 0.045, 0.5)]);
  });
  return list;
}

// The parts.

const part = (name: string, list: () => List, boxes: PartBox[], more: Partial<BuildingPart> = {}): BuildingPart => ({ name, draw: () => drawings(list()), boxes, ...more });
/** A wall as the level knows it: its logs are drawn with their soot, so its pieces have only its line, without a course. */
const line = (w: Wall): BuildingPart["pieces"] => ({ walls: [{ ...w, courses: 0, openings: [] }] });

/** Plain wood that steam, soot and feet have turned grey-brown, as the floor and the benches in the photo of the inside. */
const aged = (list: () => List) => (): List => list().map(([surface, g]) => [surface, surface === "wood" || surface === "planksX" || surface === "planksZ" ? shaded(g, () => new Color(0.82, 0.94, 1.12)) : g]);

const DAY = "#dfe6ee";
const LAMP = "#ffb469";
const FIRE = "#ff8a45";

const BOOK = "https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf";
const book = (page: number, title: string, took: string) => ({ title: `${title}, Mi uma savvusann, PDF p. ${page}`, creator: "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", licence: "Licence: none stated, © the authors and Võro Selts VKKF", url: `${BOOK}#page=${page}`, took });

const about: WalkIn["about"] = {
  name: "Older smoke sauna entered from its long side",
  follows: "The Piilingi smoke sauna in Obinitsa, Setomaa, as photographed and measured for a book of 2012. The book calls it old and gives no year. Its stove follows a sauna stove of boulders drawn at Piirikivi farm in Lädina, Setomaa, in 1924, and its heap of stones one photographed in Serga, Setomaa, in 1952. Its tubs and trough follow a Seto drawing of 1903.",
  settings: ["yard", "village"],
  references: [
    book(43, "The Piilingi sauna from outside", "the long front with rough boards to the left, then thirteen logs, the window low in them and the black band over it; the long roof, its pitch and how far it stands out at the ends; the walls set on stones; poles leaning on the logs; and the text: the front room of boards has no ceiling, the steam room's ceiling is of thinner logs, and the inner door is old."),
    book(44, "The Piilingi sauna's corner, inside, plan and measures", "the plan of both rooms, with the doors, stove, hearth stone, ceiling beam, benches, platform and window; the height of the room and platform and the stove's proportions; the thick hewn logs with long, uneven, cracked ends; the platform of wide planks on splayed posts, the plank bench before it, the bench under the window and the board floor; and upright boards in the far gable and on the front room's back."),
    { title: "Sauna stove, ERM EJ 14:14, Piirikivi farm, Lädina, Setomaa", creator: "Richard Indreko, 1924, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/624934", took: "the low rounded box with a wide low mouth in its front, and the heap of stones on it." },
    { title: "Section of a sauna, ERM EJ 14:16, Piirikivi farm, Lädina, Setomaa", creator: "Richard Indreko, 1924, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/624936", took: "pairs of rafters that run on past the walls to the eaves, with ties near the ridge." },
    { title: "Sauna stove and window, ERM Fk 1214:186, Serga, Setomaa", creator: "Uudu Rips, 1952, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/712664", took: "the high heap with one great stone at its front, the long flat stone over the stove's front, stones pale below and black above, and walls that are black above and paler near the floor." },
    { title: "Plan of a sauna with a key, ERM EJ 50:10, Setomaa", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/606780", took: "the trough on four legs, the dipper, the low tub with two ears, and the pole over the front room's back." },
    { title: "Sauna stove with its tub, ERM EJ 50:15, Setomaa", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/607345", took: "the tall tub beside the stove, wider at its foot, on short legs, with a plug near the bottom." },
  ],
  changed: [
    "The steam room is 3.2 by 3.45 m inside, not about 2.7 by 2.9 m, so that Elli can walk between the stove, the benches and the platform.",
    "The front room is 2.25 m long, not 1.7 m, so that both doors can swing into it.",
    "The front door opens inward. In the plan it opens outward.",
    "The inner doorway is 1.5 m high, not 1.35 m, and stands nearer the middle of its wall, clear of the entrance.",
    "The logs are 0.25 m thick, to keep their weight in the larger building.",
    "The stove is 1.22 by 0.98 by 0.72 m, not 1.05 by 0.9 by 0.7 m, and is of boulders. The one in the photo is of squared blocks.",
    "A wooden tub stands where the plan has a metal tank with a pipe through the stove.",
    "The eaves reach 0.9 m past the long walls, further than in the photos, to shade the front room.",
    "The window is 0.54 m high. In the photos it looks somewhat taller.",
    "The window's sash is lifted out, as was done to let the smoke go. In the photos it is in place.",
    "The roof is of long boards or thatch. The real one has short boards in lapped rows.",
  ],
  guessed: [
    "How thick the logs really are, and the window's exact size: neither is given.",
    "The stove's back and sides, and how its boulders are laid.",
    "The front room's end wall, its frame, posts and rails.",
    "The earth on the ceiling.",
    "The front door's boards, and the flat stone before it.",
    "The firewood, the lantern, the bucket and the towel in the front room.",
  ],
  shared: ["Tubs, dipper, lantern, whisks, towel, the small stones of the heap and the way soot is laid are drawn as in the sauna entered through its gable."],
  tooNew: "The storm lantern and iron hoops are too new for a level set around 1900 or 1875: use a splint for light and wooden hoops then. A front room of sawn boards is also late: older saunas had one log room or a half-open shelter of poles before it. The log room, the stove of boulders and the platform suit all three times.",
};

export const saunaLongSide: WalkIn = {
  id: "sauna_long_side",
  about,
  coverings: ["plank", "thatch"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    part("floor", aged(floor), [solid([FRONT, -0.05, -BOARDED], [MID, FLOOR, BOARDED]), solid([MID, -0.05, -SIDE], [END, FLOOR, SIDE])]),
    part("sill-stones", () => [...footing("x", SIDE, MID - 0.22, END + 0.24, 0.22), ...footing("x", -SIDE, MID - 0.22, END + 0.24, 0.22), ...footing("z", END, -SIDE + 0.15, SIDE - 0.15, 0.14), ["granite", shaded(blockStone([ENTRY.from + 0.04, -0.25, BOARDED + 0.07], [ENTRY.to - 0.02, 0.055, BOARDED + 0.62], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1]], 21, 0.12), () => 0.62)]], [solid([MID, 0, SIDE - 0.12], [END, 0.2, SIDE + 0.12])], { solid: false }),
    part("front-end", frontEnd, [solid([FRONT - 0.05, 0, -BOARDED], [FRONT + 0.14, TOP, BOARDED]), ...gableBoxes(FRONT, 0.05)], { pieces: line(wall("z", FRONT, -SIDE, SIDE)) }),
    part("front-side", () => frontSide(1), [
      solid([FRONT, 0, SIDE - 0.07], [ENTRY.from, LONG_TOP, BOARDED + 0.03]),
      solid([ENTRY.to, 0, SIDE - 0.07], [MID - R, LONG_TOP, BOARDED + 0.03]),
      solid([ENTRY.from, ENTRY.top, SIDE - 0.07], [ENTRY.to, LONG_TOP, BOARDED + 0.03]),
      solid([ENTRY.from, 0, SIDE - 0.08], [ENTRY.to, ENTRY.bottom, BOARDED + 0.08]),
    ]),
    part("front-side-far", () => [...frontSide(-1), ...whiskPole()], [solid([FRONT, 0, -BOARDED - 0.03], [MID - R, LONG_TOP, -SIDE + 0.07])]),
    part("wall-window", () => [...logWall(WALLS.window), ...windowFrame(), ...sash()], [solid([MID - R, 0, SIDE - R], [END + R, LONG_TOP, SIDE + R])], { pieces: line(WALLS.window) }),
    part("wall-far", () => logWall(WALLS.far), [solid([MID - R, 0, -SIDE - R], [END + R, LONG_TOP, -SIDE + R])], { pieces: line(WALLS.far) }),
    part("wall-end", () => [...logWall(WALLS.end), ...farGable()], [solid([END - R, 0, -SIDE], [END + R, TOP, SIDE]), ...gableBoxes(END + 0.05, 0.06)], { pieces: line(WALLS.end) }),
    part("wall-middle", () => [...logWall(WALLS.middle), ...doorCase()], [
      solid([MID - R, 0, -SIDE], [MID + R, TOP, DOOR.from]),
      solid([MID - R, 0, DOOR.to], [MID + R, TOP, SIDE]),
      solid([MID - R, DOOR.top, DOOR.from], [MID + R, TOP, DOOR.to]),
      solid([MID - R - 0.02, 0, DOOR.from], [MID + R + 0.02, DOOR.bottom, DOOR.to]),
    ], { pieces: line(WALLS.middle) }),
    { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(rafters())], boxes: roofBoxes(ROOF), solid: false },
    part("ceiling", ceiling, [solid([MID + 0.05, CEILING, -SIDE], [END, CEILING + 0.14, SIDE])]),
    part("stove", stove, [solid([STOVE.x[0] - 0.01, 0, STOVE.z[0] - 0.01], [STOVE.x[1] + 0.01, STOVE.top, STOVE.z[1] + 0.01]), solid([STOVE.x[0] + 0.12, STOVE.top, STOVE.z[0] + 0.12], [STOVE.x[1] - 0.12, STOVE.top + 0.25, STOVE.z[1] - 0.12])]),
    part("tubs", aged(tubs), [solid([TUB.x - 0.23, 0, TUB.z - 0.23], [TUB.x + 0.23, FLOOR + 0.65, TUB.z + 0.23]), solid([WASH.x - 0.22, 0, WASH.z - 0.22], [WASH.x + 0.22, FLOOR + 0.21, WASH.z + 0.22])]),
    part("platform", aged(() => [...platform(), ...onPlatform()]), [solid([PLATFORM.x[0], PLATFORM.top - 0.14, -IN.z], [PLATFORM.x[1], PLATFORM.top, IN.z]), solid([STEP.x[0], 0, STEP.z[0]], [STEP.x[1], STEP.top, STEP.z[1]]), solid([PLATFORM.x[0], 0, -IN.z], [PLATFORM.x[0] + 0.12, PLATFORM.top - 0.14, IN.z])]),
    part("window-bench", aged(windowBench), [solid([LOW.x[0], 0, LOW.z[0]], [LOW.x[1], LOW.top, LOW.z[1]]), solid([0.6, LOW.top, LOW.z[0]], [1.28, LOW.top + 0.21, LOW.z[1]])]),
    part("front-bench", aged(frontBench), [solid([BENCH.x[0], 0, BENCH.z[0]], [BENCH.x[1], BENCH.top, BENCH.z[1]]), solid([LANTERN[0] - 0.07, BENCH.top, LANTERN[2] - 0.07], [LANTERN[0] + 0.07, BENCH.top + 0.26, LANTERN[2] + 0.07]), solid([LANTERN[0] - 0.13, BENCH.top, 0.29], [LANTERN[0] + 0.13, BENCH.top + 0.24, 0.55])]),
    part("woodpile", woodpile, [solid([WOOD.x[0], 0, WOOD.z[0]], [WOOD.x[1], FLOOR + 0.5, WOOD.z[1]])]),
    part("leaning-poles", leaningPoles, [solid([1.65, 0, SIDE + R], [2.6, 1.4, SIDE + R + 0.6])]),
  ],
  rooms: [
    { name: "front-room", area: { x: [FRONT, MID], z: [-BOARDED, BOARDED] }, floor: FLOOR, ceiling: TOP },
    { name: "steam-room", area: { x: [MID, END], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
  ],
  doorways: [
    { name: "entrance", panel: { axis: "x", at: BOARDED, facing: 1, from: ENTRY.from, to: ENTRY.to, bottom: ENTRY.bottom, top: ENTRY.top }, into: "front-room", door: { colour: "#5f574b", board: 0.23, battens: [0.2, 0.8] }, porch: { x: [ENTRY.from - 0.25, ENTRY.to + 0.25], z: [BOARDED, ROOF.depth / 2 - 0.1] } },
    // The plan has it swing into the front room, hung on the stove's side.
    { name: "steam-door", panel: { axis: "z", at: MID, facing: 1, from: DOOR.from, to: DOOR.to, bottom: DOOR.bottom, top: DOOR.top }, into: "front-room", from: "steam-room", door: { colour: "#625a4e", board: 0.22, battens: [0.22, 0.78] } },
  ],
  lights: [
    { name: "daylight", room: "front-room", at: [-1.75, 1.8, 0.2], colour: DAY, strength: 7, reach: 7, window: true },
    { name: "entrance-light", room: "front-room", at: [(ENTRY.from + ENTRY.to) / 2, 1.2, 1.35], colour: DAY, strength: 7, reach: 6, window: true, doorway: "entrance" },
    { name: "front-lantern", room: "front-room", at: [LANTERN[0] + 0.35, LANTERN[1] + 0.8, LANTERN[2] + 0.15], colour: LAMP, strength: 5.5, reach: 7 },
    { name: "window-light", room: "steam-room", at: [1.0, 1.35, 1.15], colour: DAY, strength: 18, reach: 9, window: true },
    { name: "door-light", room: "steam-room", at: [-0.25, 1.2, 0.75], colour: DAY, strength: 6, reach: 6, window: true, doorway: "steam-door" },
    { name: "embers", room: "steam-room", at: [STOVE_MID.x + 0.55, FLOOR + 1.65, STOVE.z[1] + 0.6], colour: FIRE, strength: 15, reach: 11 },
    { name: "lantern-through-door", room: "steam-room", at: [-0.2, 1.7, 0.45], colour: LAMP, strength: 11, reach: 10, doorway: "steam-door" },
  ],
};
