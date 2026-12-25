// The low log animal shed of the old kind, without a stone base: thin, uneven logs that lie almost on
// the ground and have sunk into it, a roof that sways, a deep overhang at one gable and a lean-to for
// the pig at the other. It follows the shed of Koplioru farm in Härmä, Setomaa. Its rooms follow a
// plan from Leevaku, next to Setomaa: cows, sheep and hens in the one, horses in the other.
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// x runs along its length, with both doors in the long side at +z. The cows are at -x, the horses at
// +x. The building is laid out straight, and `settled` then lets it sink and sway as a whole, so that
// walls, frames and roof still meet.

import { BufferGeometry, Float32BufferAttribute, Matrix4, Quaternion, TorusGeometry, Vector3 } from "three";
import { wallLogs, wallTop, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS, type Covering, type Drawing } from "./coverings";
import type { DoorLook } from "./door";
import { hayInside, hayStalks, Straw, type HayHeap } from "./hay";
import { fork } from "./hayShed";
import { bar, drawings, solidBox, stone, tub, type List } from "./house";
import { courseOf } from "./looseLogs";
import { board, merged, polygons, rod, tint } from "./shapes";

// Measures, in metres.

const LOG: LogStyle = { diameter: 0.215, rise: 0.2, overhang: 0.3 };
const R = LOG.diameter / 2;
/** The axes of the end walls and of the long ones, and their inner faces. */
const HX = 4.8;
const HZ = 2.45;
const [IX, IZ] = [HX - R, HZ - R];
/** The wall between the two rooms. */
const MID = 0.6;
/** The lowest logs lie half in the ground. */
const BASE = -0.1;
const FLOOR = 0.04;

const DOOR: Panel = { axis: "x", at: HZ, facing: 1, from: -2.7, to: -1.4, bottom: FLOOR, top: 1.6 };
const GATE: Panel = { axis: "x", at: HZ, facing: 1, from: 1.9, to: 3.45, bottom: FLOOR, top: 1.6 };
const BETWEEN: Panel = { axis: "z", at: MID, facing: -1, from: 0.2, to: 1.15, bottom: FLOOR, top: 1.6 };

/** An opening one log high, where a piece of the log of course `k` was sawn out. */
const sawn = (k: number, offset: 0 | 0.5, from: number, to: number) => {
  const y = BASE + (k + offset) * LOG.rise + R;
  return { from, to, bottom: y - 0.095, top: y + 0.095 };
};
/** The small square hole beside the door, and the one by the gate. */
const HOLES = { front: [sawn(7, 0, -0.68, -0.44), sawn(7, 0, 1.12, 1.4)], left: [sawn(7, 0.5, -0.32, -0.06)], back: [sawn(6, 0, -1.6, -0.85), sawn(6, 0, 1.75, 2.45), sawn(6, 0, 3.5, 4.2)] };
const JAMB = 0.11;
const cut = (p: Panel) => ({ from: p.from - JAMB, to: p.to + JAMB, bottom: -1, top: p.top + 0.1 });

const WALLS = {
  front: { axis: "x", at: HZ, from: -HX, to: HX, base: BASE, courses: 11, offset: 0, openings: [cut(DOOR), cut(GATE), ...HOLES.front] },
  back: { axis: "x", at: -HZ, from: -HX, to: HX, base: BASE, courses: 11, offset: 0, openings: HOLES.back },
  left: { axis: "z", at: -HX, from: -HZ, to: HZ, base: BASE, courses: 10, offset: 0.5, gable: true, openings: HOLES.left },
  right: { axis: "z", at: HX, from: -HZ, to: HZ, base: BASE, courses: 10, offset: 0.5, gable: true },
  middle: { axis: "z", at: MID, from: -HZ, to: HZ, base: BASE, courses: 10, offset: 0.5, openings: [cut(BETWEEN)] },
} satisfies Record<string, Wall>;
const WALL_TOP = wallTop(WALLS.front, LOG);

const PITCH = 0.92;
const REACH = 0.5;
/** The roof's underside over the long walls' axes. */
const SEAT = WALL_TOP + 0.085;
const EAVE = SEAT - PITCH * REACH;
/** How far the roof runs past each gable: deep on the side of the woodpile. */
const VERGE = { left: 1.05, right: 0.55 } as const;
export const ROOF: Roof = { cx: (VERGE.right - VERGE.left) / 2, cz: 0, length: 2 * HX + VERGE.left + VERGE.right, depth: 2 * (HZ + REACH), eave: EAVE, ridge: EAVE + PITCH * (HZ + REACH), gablet: 1, thatch: 0.2 };
const under = (z: number) => EAVE + PITCH * (HZ + REACH - Math.abs(z));
/** The slope's length for each metre it runs. */
const SLANT = Math.hypot(1, PITCH);

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7, end = 0.88) => tint(rod(a, b, r, segments, r * end), tone * (0.86 + 0.28 * hash3(a.x + b.y, a.y, a.z + b.x)));
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const soft = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// How it has settled.

/** How far the ground has let it down at a spot: most at the far corner by the horses, a little at the woodpile's, and hardly at the doors. */
export const sunk = (x: number, z: number) => 0.17 * soft((x + 2.2) / 7) * soft((1.3 - z) / 3.6) + 0.07 * soft((-x - 2.9) / 1.9) * soft((1.9 - z) / 3);
/** Lets a point of the straight building down to where it is now: sunk at its corners, its ridge swayed between the gables, its walls out of line. */
export function settle(x: number, y: number, z: number): Point {
  const t = clamp((x + HX) / (2 * HX));
  const high = clamp((y - EAVE) / (ROOF.ridge - EAVE));
  const sway = (0.2 * Math.sin(Math.PI * t ** 0.85) + 0.025 * Math.sin(x * 1.45 + 0.6)) * high;
  const up = clamp(y / 2);
  return [x - 0.05 * up * soft((x - 2) / 3), y - sunk(x, z) - sway, z + 0.028 * Math.sin(x * 1.15 + 1.2) * up];
}

/** The same for geometry, once what is long has been cut finely enough along x to bend. */
export function settled(g: BufferGeometry, piece = 0.95): BufferGeometry {
  const from = merged([g]);
  const [p, n, c] = [from.getAttribute("position"), from.getAttribute("normal"), from.getAttribute("color")];
  // How its straw lies, if it is thatch: the stalks bend with it.
  const lay = from.hasAttribute("lay") ? from.getAttribute("lay") : null;
  const out = { p: [] as number[], n: [] as number[], c: [] as number[], lay: [] as number[] };
  type Corner = number[];
  const corner = (i: number): Corner => [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c.getX(i), c.getY(i), c.getZ(i), ...(lay ? [lay.getX(i), lay.getY(i)] : [])];
  const put = (t: readonly [Corner, Corner, Corner]) => {
    const long = [0, 1, 2].map((i) => Math.abs(t[i]![0]! - t[(i + 1) % 3]![0]!));
    const i = long.indexOf(Math.max(...long));
    if (long[i]! > piece) {
      // Halved across its longest side, which its neighbour halves at the same place.
      const [a, b, o] = [t[i]!, t[(i + 1) % 3]!, t[(i + 2) % 3]!];
      const m = a.map((v, k) => (v + b[k]!) / 2);
      put([a, m, o]);
      put([m, b, o]);
      return;
    }
    for (const q of t) {
      out.p.push(...settle(q[0]!, q[1]!, q[2]!));
      out.n.push(q[3]!, q[4]!, q[5]!);
      out.c.push(q[6]!, q[7]!, q[8]!);
      out.lay.push(...q.slice(9));
    }
  };
  for (let i = 0; i < p.count; i += 3) put([corner(i), corner(i + 1), corner(i + 2)]);
  const done = new BufferGeometry();
  done.setAttribute("position", new Float32BufferAttribute(out.p, 3));
  done.setAttribute("normal", new Float32BufferAttribute(out.n, 3));
  done.setAttribute("color", new Float32BufferAttribute(out.c, 3));
  if (lay) done.setAttribute("lay", new Float32BufferAttribute(out.lay, 2));
  return done;
}
const sinking = (list: readonly Drawing[], piece?: number): Drawing[] => list.map((d) => ({ surface: d.surface, geometry: settled(d.geometry, piece) }));

// The walls.

interface OldLogs {
  /** The side of the wall its room is on: browner there, grey outside. */
  inward: 1 | -1;
  style?: LogStyle;
  only?: (course: number) => boolean;
  piece?: number;
  tone?: number;
}

/**
 * A wall of old logs: no two as thick, each thicker at its root, a little crooked, with a crack along
 * it, and ends that run past the corner as far as they happened to. They lie tight, on moss.
 */
export function oldLogs(wall: Wall, o: OldLogs): BufferGeometry {
  const style = o.style ?? LOG;
  const sides = 8;
  const alongX = wall.axis === "x";
  const [pos, nor, col]: number[][] = [[], [], []];
  type Spot = { p: Point; n: Point; c: Point };
  const put = (...list: Spot[]) => {
    for (const q of list) {
      pos!.push(...q.p);
      nor!.push(...q.n);
      col!.push(...q.c);
    }
  };
  for (const l of wallLogs(wall, style, ROOF)) {
    const k = courseOf(wall, style, l);
    if (o.only && !o.only(k)) continue;
    const c = (n: number) => hash3(l.at * 3.1 + n * 2.7, k * 1.7 + n, n + (alongX ? 1 : 2));
    const thick = (style.diameter / 2) * (0.88 + 0.27 * c(1));
    let [from, to] = [l.from, l.to];
    const corner = k < wall.courses;
    if (corner && Math.abs(from - (wall.from - style.overhang)) < 0.01) from = wall.from - style.overhang * (0.55 + 0.95 * c(2));
    if (corner && Math.abs(to - (wall.to + style.overhang)) < 0.01) to = wall.to + style.overhang * (0.55 + 0.95 * c(3));
    if (!alongX && style === LOG) {
      // Under the roof all the same.
      while (to > wall.to && l.y + thick * 1.12 > under(to) - 0.02) to -= 0.02;
      while (from < wall.from && l.y + thick * 1.12 > under(from) - 0.02) from += 0.02;
    }
    const n = Math.max(1, Math.round((to - from) / (o.piece ?? 0.65)));
    const root = c(4) > 0.5 ? 1 : -1;
    // A few have been put in later, and are paler. The lowest are wet and dark.
    const tone = (o.tone ?? 1) * (c(5) > 0.88 ? 1.2 : 0.68 + 0.36 * c(6)) * (k < 1 ? 0.72 : k < 2 ? 0.88 : 1);
    const crack = Math.floor(c(7) * sides);
    const ring = (i: number): Spot[] => {
      const s = from + ((to - from) * i) / n;
      const u = ((s - wall.from) / (wall.to - wall.from)) * 2 - 1;
      const r = thick * (1 + 0.07 * root * u + 0.03 * Math.sin(s * 3.3 + c(8) * 6));
      const y = l.y + 0.014 * Math.sin(s * (0.8 + c(9)) + c(1) * 6.3) + 0.006 * Math.sin(s * 3.7 + c(2) * 6.3);
      const across = l.at + 0.016 * Math.sin(s * (1.1 + c(3)) + c(4) * 6.3) + 0.014 * (c(5) - 0.5);
      return Array.from({ length: sides }, (_, j) => {
        const turn = ((j + c(6)) / sides) * 2 * Math.PI;
        const [cx, sy] = [Math.cos(turn), Math.sin(turn)];
        const rough = r * (1 + 0.05 * (hash3(j, k, Math.round(s * 2)) - 0.5));
        const inside = clamp(cx * o.inward * 1.6 + 0.2);
        const t = tone * (j === crack ? 0.62 : 0.92 + 0.18 * hash3(Math.round(s * 4), j, l.y));
        return { p: alongX ? [s, y + rough * sy, across + rough * cx] : [across + rough * cx, y + rough * sy, s], n: alongX ? [0, sy, cx] : [cx, sy, 0], c: [t * (0.93 + 0.17 * inside), t * (0.93 + 0.04 * inside), t * (0.93 - 0.11 * inside)] };
      });
    };
    const cap = (rim: readonly Spot[], s: number, way: 1 | -1) => {
      const face: Point = alongX ? [way, 0, 0] : [0, 0, way];
      const light = tone * (0.95 + 0.35 * hash3(l.y, s, 2));
      // An axe's end, bulging a little, grey-brown with a dark heart.
      const mid = rim.reduce((m, q) => m.add(at(...q.p)), at(0, 0, 0)).divideScalar(sides);
      mid.addScaledVector(at(...face), 0.02 + 0.03 * hash3(l.y, s, 6));
      rim.forEach((q, j) => {
        const [a, b] = [q, rim[(j + 1) % sides]!].map((x): Spot => ({ p: x.p, n: face, c: [light, light * 0.93, light * 0.82] })) as [Spot, Spot];
        const heart: Spot = { p: [mid.x, mid.y, mid.z], n: face, c: [light * 0.62, light * 0.56, light * 0.48] };
        put(...((way > 0) === alongX ? [heart, b, a] : [heart, a, b]));
      });
    };
    let a = ring(0);
    cap(a, from, -1);
    for (let i = 1; i <= n; i++) {
      const b = ring(i);
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides;
        put(...(alongX ? [a[j]!, b[j]!, b[m]!, a[j]!, b[m]!, a[m]!] : [a[j]!, b[m]!, b[j]!, a[j]!, a[m]!, b[m]!]));
      }
      a = b;
    }
    cap(a, to, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos!, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor!, 3));
  g.setAttribute("color", new Float32BufferAttribute(col!, 3));
  return g;
}

const MOSS = "#4a4735";
/** Moss between the logs, as a thin wall inside them that lets no light through, with a gap at each opening. `top` is where it ends. */
function moss(wall: Wall, top: number, bottom = BASE): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const holes = [...(wall.openings ?? [])].sort((a, b) => a.from - b.from);
  const put = (a: number, b: number, y0: number, y1: number) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    const [d0, d1] = [wall.at - 0.022, wall.at + 0.022];
    list.push(tint(wall.axis === "x" ? bar([a, y0, d0], [b, y1, d1]) : bar([d0, y0, a], [d1, y1, b]), MOSS));
  };
  let from = wall.from;
  for (const h of holes) {
    put(from, h.from, bottom, top);
    put(h.from, h.to, bottom, h.bottom);
    put(h.from, h.to, h.top, top);
    from = h.to;
  }
  put(from, wall.to, bottom, top);
  return list;
}

const surfaceOf = (w: Wall) => (w.axis === "x" ? ("logsX" as const) : ("logsZ" as const));
/** A wall whole: its logs from the course `first` up, and its moss. */
function logWall(wall: Wall, inward: 1 | -1, top: number, first = 0): List {
  const surface = surfaceOf(wall);
  return [[surface, oldLogs(wall, { inward, only: (k) => k >= first })], ...moss(wall, top, first ? BASE + (first + wall.offset) * LOG.rise + 0.06 : BASE).map((g): List[number] => [surface, g])];
}

/** The posts and the lintel of a doorway, crooked, wide enough to lap over its door. */
function doorCase(p: Panel, tilt: number): List {
  const list: List = [];
  const wide = R + 0.035;
  const x = p.axis === "x";
  const spot = (along: number, y: number) => (x ? at(along, y, p.at) : at(p.at, y, along));
  const face = x ? at(1, 0, 0) : at(0, 0, 1);
  for (const [s, side] of [[p.from - JAMB / 2, -1], [p.to + JAMB / 2, 1]] as const) list.push(["boards", tint(board(spot(s + side * 0.012, -0.1), spot(s + side * 0.012 + tilt, p.top + 0.06), 2 * wide, JAMB + 0.05, face), 0.84 + 0.2 * hash3(s, 1, 2))]);
  list.push([x ? "boardsX" : "boardsZ", tint(board(spot(p.from - 0.24, p.top + 0.055 - tilt), spot(p.to + 0.2, p.top + 0.055 + tilt), 2 * wide + 0.02, 0.12, at(0, 1, 0)), 0.95)]);
  // Laths outside that the leaves shut against, so that no light comes round them.
  const out = p.at + p.facing * 0.055;
  const lath = (a: number, b: number, y0: number, y1: number) => bar(x ? [a, y0, out - 0.02] : [out - 0.02, y0, a], x ? [b, y1, out + 0.02] : [out + 0.02, y1, b], 0.8);
  list.push([x ? "boardsX" : "boardsZ", lath(p.from, p.to, p.top - 0.09, p.top + 0.03)], ["boards", lath(p.from - 0.02, p.from + 0.05, FLOOR, p.top)], ["boards", lath(p.to - 0.05, p.to + 0.02, FLOOR, p.top)]);
  // A worn beam for a sill, level with the floor.
  list.push([x ? "boardsX" : "boardsZ", tint(board(spot(p.from - 0.05, FLOOR - 0.02), spot(p.to + 0.05, FLOOR - 0.02), 2 * wide - 0.04, 0.07, at(0, 1, 0)), 0.9)]);
  return list;
}

/** Hewn posts pinned upright against the wall, which hold old logs in line: from the ground to the eave. */
function brace(x: number, z: number, wide: number, lean: number, tone: number): List[number] {
  const s = Math.sign(z);
  const y = under(z + s * 0.1) - 0.05;
  return ["boards", tint(board(at(x, -0.1, z), at(x + lean, y, z), wide, 0.1, at(0, 0, s)), tone)];
}

/** Short boards at the sides of an opening one log high, and a peg upright in the wide ones. */
function lined(wall: Wall, holes: readonly { from: number; to: number; bottom: number; top: number }[]): List {
  const list: List = [];
  for (const h of holes) {
    // The small holes are bare.
    if (h.to - h.from < 0.5) continue;
    const post = (s: number, half: number, deep: number) => {
      const [a, b]: [Point, Point] = wall.axis === "x" ? [[s - half, h.bottom - 0.03, wall.at - deep], [s + half, h.top + 0.03, wall.at + deep]] : [[wall.at - deep, h.bottom - 0.03, s - half], [wall.at + deep, h.top + 0.03, s + half]];
      list.push(["boards", bar(a, b, 0.75)]);
    };
    for (const s of [h.from, h.to]) post(s, 0.022, R - 0.012);
    post(h.from + (h.to - h.from) * 0.47, 0.016, 0.02);
  }
  return list;
}

/** Closes the eaves over the top log. */
const eaveLog = (side: 1 | -1): List[number] => ["logsX", tint(rod(at(-HX - 0.34, SEAT - 0.07, side * (HZ - 0.05)), at(HX + 0.3, SEAT - 0.07, side * (HZ - 0.05)), 0.062, 7), 0.66)];

const FRONT_Z = HZ + R + 0.045;
function frontWall(): List {
  return [
    ...logWall(WALLS.front, -1, SEAT - 0.035, 1),
    eaveLog(1),
    ...doorCase(DOOR, 0.03),
    ...doorCase(GATE, -0.02),
    ...lined(WALLS.front, HOLES.front),
    // Two side by side before the door, one after it, and one on each side of the gate.
    brace(-3.02, FRONT_Z, 0.13, 0.02, 0.8),
    brace(-2.87, FRONT_Z, 0.1, 0.05, 1.05),
    brace(-1.12, FRONT_Z, 0.15, -0.02, 0.9),
    brace(1.68, FRONT_Z, 0.13, -0.03, 0.85),
    brace(3.72, FRONT_Z, 0.14, 0.03, 1),
  ];
}
function backWall(): List {
  return [...logWall(WALLS.back, 1, SEAT - 0.035), eaveLog(-1), ...lined(WALLS.back, HOLES.back), brace(-3.1, -FRONT_Z, 0.14, 0.03, 0.9), brace(-0.2, -FRONT_Z, 0.13, -0.02, 0.8), brace(3, -FRONT_Z, 0.15, 0.02, 0.95)];
}

/** A gable of logs up to the ridge, its stepped ends closed by a pole under each slope. */
function gableWall(way: 1 | -1, first = 0): List {
  const wall = way < 0 ? WALLS.left : WALLS.right;
  const x = way * HX;
  const top = EAVE + PITCH * REACH;
  const list = logWall(wall, way < 0 ? 1 : -1, top - 0.1, first);
  const tri = (d: number): Point[] => [[x + d, top - 0.12, -HZ + 0.06], [x + d, top - 0.12, HZ - 0.06], [x + d, under(HZ - 0.06) - 0.02, HZ - 0.06], [x + d, ROOF.ridge - 0.02, 0], [x + d, under(HZ - 0.06) - 0.02, -HZ + 0.06]];
  list.push(["logsZ", tint(merged([polygons([tri(0.02).reverse()]), polygons([tri(-0.02)])]), MOSS)]);
  for (const s of [1, -1]) {
    const line = (z: number) => at(x + way * 0.02, under(z) - 0.07 * SLANT, s * z);
    list.push(["logsZ", pole(line(HZ + 0.3), line(0.02), 0.066, 0.8, 7, 0.95)]);
  }
  return list;
}

// The roof over them.

/** Laths and rafters of round poles. In the deep verge they show from below. */
function frame(): List {
  const list: List = [];
  const y = (z: number, r: number) => under(z) - (r + 0.006) * SLANT;
  for (const s of [1, -1]) {
    // Laths, close together, seen in the verges and from the side.
    for (let i = 0; i < 9; i++) {
      const z = 2.8 - i * 0.335;
      const j = hash3(i, s, 3);
      list.push(["logsX", pole(at(-HX - VERGE.left + 0.06 + 0.12 * j, y(z, 0.026), s * z), at(-HX + 0.2, y(z, 0.026) - 0.01, s * z), 0.028, 0.8 + 0.25 * j, 5)]);
      list.push(["logsX", pole(at(HX - 0.2, y(z, 0.024), s * z), at(HX + VERGE.right - 0.05 - 0.08 * j, y(z, 0.024), s * z), 0.026, 0.75 + 0.25 * j, 5)]);
    }
    for (const x of [-HX - 0.52, -3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6]) {
      const r = x < -HX ? 0.05 : 0.055;
      const low = 0.055;
      list.push(["logsZ", pole(at(x + 0.05 * s, y(HZ + REACH - 0.1, r + low), s * (HZ + REACH - 0.1)), at(x + 0.05 * s, y(0, r + low), -s * 0.04), r, 0.8, 6)]);
    }
  }
  return list;
}

/** How high each covering's face lies over the roof's underside, straight out from the slope. */
const LIES: Readonly<Record<Covering, number>> = { thatch: 0.33, shingle: 0.075, plank: 0.085 };
/** Old poles and boards laid down the slope by the deep verge, to hold what the wind had lifted. */
function patches(covering: Covering): List {
  const list: List = [];
  const h = LIES[covering];
  const spot = (x: number, z: number, s: number) => at(x, under(z) + (h + 0.012) * SLANT, s * z);
  const up = (s: number) => at(0, 1, PITCH * s).normalize();
  const laid: readonly (readonly [number, number, number, number, number, number])[] = [
    // Where from and to along the building, how far down from and to, its side, its width.
    [-5.42, -5.5, 0.12, 2.2, 1, 0.1],
    [-5.05, -5.1, 0.14, 1.75, 1, 0.075],
    [-4.72, -4.42, 0.2, 2.78, 1, 0.11],
    [-4.25, -4.1, 0.85, 2.86, 1, 0.07],
    [2.9, 2.75, 0.15, 2.6, 1, 0.08],
    [-5.2, -5.3, 0.15, 2.5, -1, 0.1],
    [0.7, 0.6, 0.2, 2.7, -1, 0.08],
  ];
  for (const [a, b, z0, z1, s, wide] of laid)
    if (covering === "thatch") list.push(["logsZ", pole(spot(a, z0, s), spot(b, z1, s), 0.032 + 0.1 * (wide - 0.07), 1.05, 6)]);
    else list.push(["roofBoardsZ", tint(board(spot(a, z0, s), spot(b, z1, s), wide, 0.028, up(s)), 1.05 + 0.25 * hash3(a, b, 1))]);
  return list;
}
const roofing = (covering: Covering): Drawing[] => [...sinking(COVERINGS[covering].roof(ROOF)), ...sinking(drawings([...frame(), ...patches(covering)]), 1.9)];

/** Beams across the walls, loose poles over them, and hay on the poles over the horses. */
const BEAMS = [-3.35, -1.2, 2.3, 3.9] as const;
const LOFT = WALL_TOP + 0.05;
const HAYLOFT: HayHeap = { x: 3.05, z: 0, wide: 1.55, long: 2.0, high: 1.25, floor: LOFT + 0.05, under: (_, z) => under(z) - 0.2 };
function loft(): List {
  const list: List = BEAMS.map((x): List[number] => ["logsZ", pole(at(x, LOFT - 0.13, -HZ - 0.02), at(x, LOFT - 0.13, HZ + 0.02), 0.095, 0.85, 9, 0.92)]);
  const count = 24;
  for (let i = 0; i < count; i++) {
    const z = -2.15 + (4.3 * (i + 0.5)) / count;
    const c = (k: number) => hash3(i, k, 7);
    const r = 0.034 + 0.026 * c(1);
    // Two poles end to end, one lying past the other.
    list.push(["logsX", pole(at(-1.45 - 0.45 * c(2), LOFT + 0.01, z), at(1.9 + 0.3 * c(3), LOFT + 0.01, z + 0.08 * (c(4) - 0.5)), r, 0.85, 5)]);
    list.push(["logsX", pole(at(HX - 0.12, LOFT + 0.02, z + 0.04), at(1.7 - 0.3 * c(5), LOFT + 0.03, z + 0.05), r, 0.8, 5)]);
  }
  list.push(["hay", hayInside(HAYLOFT, [12, 14])], ["straw", hayStalks(HAYLOFT, { step: 0.31, beyond: 50, free: (x, z) => x > 1 && x < HX - 0.2 && Math.abs(z) < 2 })]);
  return list;
}

// The ground.

/** Earth banked up against the walls by the years, with a stone here and there: the building has sunk into it. */
function bank(): List {
  const list: List = [];
  const strip = (line: (s: number) => [number, number], out: Point, from: number, to: number, high: number, seed: number) => {
    const n = Math.max(2, Math.round((to - from) / 0.28));
    const rows = [[-0.06, 1], [0.07, 0.96], [0.2, 0.6], [0.36, 0.2], [0.52, -0.12]] as const;
    const spot = (i: number, j: number): Point => {
      const s = from + ((to - from) * i) / n;
      const [x, z] = line(s);
      const c = hash3(i, j, seed);
      const thin = Math.min(1, 3.2 * Math.min(i, n - i) / n + 0.05);
      const d = rows[j]![0] + 0.09 * (c - 0.5) * (j ? 1 : 0);
      return [x + out[0] * d, high * thin * rows[j]![1] * (0.7 + 0.6 * hash3(i, 9, seed)) + (j === 4 ? -0.02 : 0), z + out[2] * d];
    };
    const faces: Point[][] = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 4; j++) {
        const f = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)];
        const up = at(...f[1]!).sub(at(...f[0]!)).cross(at(...f[2]!).sub(at(...f[0]!))).y;
        faces.push(up >= 0 ? f : f.reverse());
      }
    faces.forEach((f, i) => list.push(["turf", tint(polygons([f]), 0.78 + 0.36 * hash3(i, seed, 4))]));
  };
  const face = R - 0.02;
  const front = (s: number): [number, number] => [s, HZ + face];
  const [out, back]: [Point, Point] = [[0, 0, 1], [0, 0, -1]];
  strip(front, out, -HX - 0.35, DOOR.from - 0.12, 0.13, 1);
  strip(front, out, DOOR.to + 0.12, GATE.from - 0.12, 0.15, 2);
  strip(front, out, GATE.to + 0.12, HX + 0.4, 0.17, 3);
  strip((s) => [s, -HZ - face], back, -HX - 0.35, HX + 0.4, 0.2, 4);
  strip((s) => [-HX - face, s], [-1, 0, 0], -HZ - 0.3, HZ + 0.3, 0.14, 5);
  strip((s) => [HX + face, s], [1, 0, 0], 0.5, HZ + 0.35, 0.17, 6);
  // The few stones: under the corners, and some that lie about.
  const rocks: readonly (readonly [number, number, number])[] = [[-HX - 0.05, HZ + 0.12, 0.46], [HX + 0.08, HZ + 0.12, 0.4], [-HX - 0.1, -HZ - 0.1, 0.42], [HX + 0.1, -HZ - 0.1, 0.38], [-3.4, HZ + 0.3, 0.26], [-0.2, HZ + 0.28, 0.3], [4.3, HZ + 0.32, 0.24]];
  for (const [x, z, r] of rocks) list.push(["granite", stone([x, 0.02, z], [r, 0.26, r * 0.8])]);
  return list;
}

/** The lowest log of the two walls on the camera's side, which stays in sight as the rooms' edge. */
const lowest = (): List => [
  ["logsX", oldLogs(WALLS.front, { inward: -1, only: (k) => k < 1 })],
  ["logsZ", oldLogs(WALLS.right, { inward: -1, only: (k) => k < 1 })],
];

/** Where it is trodden, wet or covered: 1 for the bare way, below 0 for dung. */
function worn(x: number, z: number): number {
  const way = Math.max(clamp(1.15 - Math.abs(x + 2.05) / 0.9) * clamp(z + 0.9), clamp(1.1 - Math.abs(z - 0.65) / 0.8) * clamp((x + 3.6) / 1.2), clamp(1.15 - Math.abs(x - 2.65) / 1) * clamp(z + 0.8));
  const wet = Math.max(clamp(1.25 - Math.abs(z + 0.42) / 0.36) * clamp((-1.45 - x) / 0.3), 0.8 * clamp(1.2 - Math.abs(z + 0.42) / 0.34) * clamp((x - 2) / 0.4), 0.8 * clamp(1 - Math.hypot(x + 3.7, z - 0.4) / 0.7));
  return way - 1.7 * wet;
}
/** Stamped earth, uneven, paler where it is trodden and dark where the animals stand. */
function ground(): List {
  const quads: BufferGeometry[] = [];
  const cell = 0.29;
  const y = (x: number, z: number) => FLOOR + 0.013 * (hash3(x, 3, z) - 0.6);
  const lay = (x0: number, x1: number, z0: number, z1: number) => {
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / cell)), Math.max(1, Math.round((z1 - z0) / cell))];
    // The corners of the net are moved about, so that no rows show.
    const spot = (i: number, j: number): Point => {
      const edge = i === 0 || j === 0 || i === nx || j === nz;
      const [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz];
      return edge ? [x, y(x, z), z] : [x + 0.13 * (hash3(x, z, 1) - 0.5), y(x, z), z + 0.13 * (hash3(x, z, 2) - 0.5)];
    };
    const tone = (p: Point): Point => {
      const w = worn(p[0], p[2]);
      const t = 0.76 + 0.24 * clamp(w) + 0.14 * (hash3(p[0], 5, p[2]) - 0.5) - 0.36 * clamp(-w);
      return [t, t * (1 - 0.02 * clamp(-w)), t * (0.98 - 0.16 * clamp(-w))];
    };
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const q = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)];
        const g = polygons([q]);
        g.setAttribute("color", new Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((k) => tone(q[k]!)), 3));
        quads.push(g);
      }
  };
  lay(-HX + 0.02, HX - 0.02, -HZ + 0.02, HZ - 0.02);
  for (const p of [DOOR, GATE]) lay(p.from - 0.1, p.to + 0.1, HZ - 0.02, HZ + 0.3);
  return [["earth", merged(quads)]];
}

/** Loose stalks over a rectangle, thicker towards its middle, some of them dark and wet. */
function scatter(straw: Straw, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], count: number, seed: number, light = 1, lift = 0) {
  for (let i = 0; i < count; i++) {
    const c = (k: number) => hash3(i * 1.7 + seed, k * 2.3 + 1, seed);
    const mix = (a: number, b: number, u: number, w: number) => a + (b - a) * (0.7 * u + 0.3 * w);
    const [x, z] = [mix(x0, x1, c(1), c(9)), mix(z0, z1, c(2), c(10))];
    const [turn, long] = [c(3) * 2 * Math.PI, 0.08 + 0.15 * c(4)];
    const y = FLOOR + lift + 0.006 + 0.018 * c(5);
    const way = at(Math.cos(turn), 0, Math.sin(turn));
    const a = at(x, y, z);
    const t = light * (0.4 + 0.42 * c(7));
    const mid = a.clone().addScaledVector(way, long * 0.5).add(at(-way.z * 0.05 * (c(6) - 0.5), 0.006 + 0.012 * c(8), way.x * 0.05 * (c(6) - 0.5)));
    const end = a.clone().addScaledVector(way, long);
    if (Math.abs(end.x) > IX - 0.02 || Math.abs(end.z) > IZ - 0.02 || Math.abs(end.x - MID) < 0.14) continue;
    straw.stalk(a, mid, end, at(0, 1, 0), 0.011 + 0.007 * c(8), [t, t * 0.95, t * 0.84], 0.3);
  }
}

/** A flat bed of straw, trodden down. */
const bed = (x: number, z: number, wide: number, long: number, high = 0.1): HayHeap => ({ x, z, wide, long, high, floor: FLOOR });
const BEDS: readonly HayHeap[] = [bed(-3.95, -1.35, 0.68, 0.72), bed(-2.4, -1.35, 0.68, 0.72), bed(-0.42, -1.45, 0.76, 0.72, 0.13), bed(2.78, -1.4, 0.55, 0.7), bed(4.02, -1.4, 0.55, 0.7), bed(0.18, 2.02, 0.3, 0.28, 0.1)];
function litter(): List {
  const straw = new Straw();
  scatter(straw, [-4.6, -1.6], [-2.2, -0.5], 360, 1, 0.95, 0.05);
  scatter(straw, [-1.3, 0.45], [-2.2, -0.65], 210, 2, 1.05, 0.07);
  scatter(straw, [-4.6, 0.4], [-0.6, 2.2], 200, 3, 0.8);
  scatter(straw, [2.2, 4.6], [-2.2, -0.5], 300, 4, 1, 0.05);
  scatter(straw, [0.8, 4.6], [-0.6, 2.2], 190, 5, 0.85);
  scatter(straw, [-0.3, 0.45], [1.6, 2.3], 60, 6, 1.1, 0.05);
  return [...BEDS.map((h): List[number] => ["hay", tint(hayInside(h, [10, 10]), 0.55)]), ["straw", straw.done()], ...dung()];
}
/** Cowpats behind the stalls. */
function dung(): List {
  const spots: readonly (readonly [number, number, number])[] = [[-4.1, -0.38, 0.15], [-3.72, -0.28, 0.11], [-2.52, -0.36, 0.14], [-3.2, 0.3, 0.12], [3.1, -0.35, 0.1], [2.95, -0.25, 0.07], [3.2, -0.2, 0.08]];
  return spots.flatMap(([x, z, r]): List => [[0, 1], [0.55, 0.62]].map(([h, w]): List[number] => ["earth", tint(rod(at(x, FLOOR - 0.01 + 0.03 * h!, z), at(x + 0.01, FLOOR + 0.022 + 0.03 * h!, z), r * w!, 9, r * w! * 0.8), "#927f58")]));
}

// What the animals eat from and are kept in.

/** A trough hollowed out of one log with an axe: it lies along x about the origin, its mouth up and its underside at 0. */
function hollowed(long: number, r: number, seed: number): BufferGeometry {
  const n = Math.max(3, Math.round(long / 0.4));
  const m = 7;
  const inner = r * 0.74;
  const end = 0.13;
  const outer = (i: number, j: number): Point => {
    const a = Math.PI + (Math.PI * j) / m;
    const rough = r * (1 + 0.05 * (hash3(i, j, seed) - 0.5) + 0.04 * Math.sin(i + seed));
    return [-long / 2 + (long * i) / n, r + Math.sin(a) * rough * 0.96, Math.cos(a) * rough];
  };
  const hollow = (i: number, j: number): Point => {
    const a = Math.PI + (Math.PI * j) / m;
    const rough = inner * (1 + 0.06 * (hash3(i, j, seed + 5) - 0.5));
    return [-long / 2 + end + ((long - 2 * end) * i) / n, r * 1.0 + Math.sin(a) * rough * 0.92, Math.cos(a) * rough];
  };
  const [bark, cutFace, deep]: [Point[][], Point[][], Point[][]] = [[], [], []];
  /** Wound so that it looks the way `to` points. */
  const facing = (f: Point[], to: Point) => (at(...f[1]!).sub(at(...f[0]!)).cross(at(...f[2]!).sub(at(...f[0]!))).dot(at(...to)) >= 0 ? f : [...f].reverse());
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const a = Math.PI + (Math.PI * (j + 0.5)) / m;
      bark.push(facing([outer(i, j), outer(i + 1, j), outer(i + 1, j + 1), outer(i, j + 1)], [0, Math.sin(a), Math.cos(a)]));
      deep.push(facing([hollow(i, j), hollow(i + 1, j), hollow(i + 1, j + 1), hollow(i, j + 1)], [0, -Math.sin(a), -Math.cos(a)]));
    }
    for (const j of [0, m]) cutFace.push(facing([outer(i, j), outer(i + 1, j), hollow(i + 1, j), hollow(i, j)], [0, 1, 0]));
  }
  for (const [i, s] of [[0, -1], [n, 1]] as const) {
    const disc = Array.from({ length: m + 1 }, (_, j) => outer(i, j));
    cutFace.push(facing(disc, [s, 0, 0]));
    const wall = Array.from({ length: m + 1 }, (_, j) => hollow(i, j));
    deep.push(facing(wall, [-s, 0, 0]));
    cutFace.push(facing([outer(i, 0), hollow(i, 0), hollow(i, m), outer(i, m)], [0, 1, 0]));
  }
  return merged([tint(polygons(bark), 0.72), tint(polygons(cutFace), 1.12), tint(polygons(deep), 0.82)]);
}

/** Tufts of hay in a trough along x, hanging over its edge. */
function fodder(straw: Straw, x0: number, x1: number, y: number, z: number, half: number, count: number, seed: number) {
  for (let i = 0; i < count; i++) {
    const c = (k: number) => hash3(i * 1.3 + seed, k * 1.9, seed);
    const w = (c(2) - 0.5) * 2;
    const a = at(x0 + (x1 - x0) * c(1), y + 0.07 * (1 - w * w), z + w * half * 0.75);
    const turn = c(3) * 2 * Math.PI;
    const way = at(Math.cos(turn), 0, Math.sin(turn) + 0.5 * w);
    const long = 0.13 + 0.17 * c(4);
    const mid = a.clone().addScaledVector(way, long * 0.5).add(at(0, 0.03 + 0.03 * c(5), 0));
    const end = a.clone().addScaledVector(way, long).add(at(0, -0.02 - 0.06 * c(6) * Math.abs(w), 0));
    const t = 0.5 + 0.42 * c(7);
    straw.stalk(a, mid, end, at(0, 1, 0.35 * w).normalize(), 0.014, [t, t * 1.0, t * 0.82], 0.3);
  }
}
const hayIn = (x0: number, x1: number, y: number, z: number, half: number): List[number] => {
  const n = 6;
  const line = (w: number, i: number): Point => [x0 + ((x1 - x0) * i) / n, y + 0.055 * (1 - w * w) + 0.02 * (hash3(i, w, 2) - 0.5), z + w * half];
  const faces: Point[][] = [];
  for (let i = 0; i < n; i++) for (const w of [-1, -0.33, 0.33]) faces.push([line(w, i), line(w + 0.66, i), line(w + 0.66, i + 1), line(w, i + 1)]);
  return ["hay", tint(polygons(faces), 0.62)];
};

const turnTo = (g: BufferGeometry, place: Vector3, along: Vector3, up: Vector3): BufferGeometry => {
  const x = along.clone().normalize();
  const z = x.clone().cross(up).normalize();
  const y = z.clone().cross(x).normalize();
  return g.applyMatrix4(new Matrix4().makeBasis(x, y, z).setPosition(place));
};

/** The cows' two stalls. Each has a trough of its own against the back wall. */
const STALLS = { from: -IX, to: -1.56, line: -0.62, posts: [-3.18, -1.56] } as const;
const COW_TROUGHS = [{ x: -3.96, long: 1.4 }, { x: -2.38, long: 1.36 }] as const;
const TROUGH_Z = -IZ + 0.27;
const LANTERNS = { cattle: [-1.56, 1.36, STALLS.line + 0.19], stable: [MID + R + 0.2, 1.42, -0.12] } as const satisfies Record<string, Point>;
/** A stall's side: a post at its end, two poles from it to the wall, and a stake halfway. */
function rails(x: number, line: number, heights: readonly number[], high: number): List {
  const list: List = [["dryWood", pole(at(x, -0.05, line), at(x + 0.02, high, line - 0.01), 0.07, 0.72, 8, 0.86)]];
  for (const [i, y] of heights.entries()) list.push(["dryWood", pole(at(x - 0.075 + 0.01 * i, y - 0.03, line + 0.16), at(x - 0.05, y + 0.06, -IZ + 0.01), 0.041, 0.78, 6)]);
  list.push(["dryWood", pole(at(x + 0.01, -0.05, (line - IZ) / 2 - 0.1), at(x + 0.01, heights[heights.length - 1]! + 0.14, (line - IZ) / 2 - 0.1), 0.036, 0.8, 6)]);
  // Withies that tie the poles to the post.
  for (const y of heights) for (const d of [-0.016, 0.016]) list.push(["dryWood", tint(rod(at(x - 0.004, y - 0.05 + d, line + 0.0), at(x - 0.004, y + 0.0 + d, line), 0.083, 9), 1.15)]);
  return list;
}
function cowStalls(): List {
  const list: List = [...rails(STALLS.posts[0], STALLS.line, [0.5, 0.92], 1.2), ...rails(STALLS.posts[1], STALLS.line, [0.5, 0.92], LOFT - 0.2)];
  const straw = new Straw();
  for (const [i, t] of COW_TROUGHS.entries()) {
    list.push(["dryWood", hollowed(t.long, 0.215, 3 + i).translate(t.x, FLOOR + 0.17, TROUGH_Z)]);
    // It lies on two short billets.
    for (const s of [-1, 1]) list.push(["dryWood", tint(rod(at(t.x + s * t.long * 0.32, FLOOR + 0.085, TROUGH_Z - 0.24), at(t.x + s * t.long * 0.32, FLOOR + 0.085, TROUGH_Z + 0.25), 0.095, 8), 0.7)]);
    list.push(hayIn(t.x - t.long / 2 + 0.16, t.x + t.long / 2 - 0.16, FLOOR + 0.35, TROUGH_Z, 0.145));
    fodder(straw, t.x - t.long / 2 + 0.18, t.x + t.long / 2 - 0.18, FLOOR + 0.36, TROUGH_Z, 0.17, 110, 11 + i);
  }
  // The pole over the troughs that the cows are tied to, with a halter's rope on it.
  list.push(["dryWood", pole(at(-IX, 0.86, TROUGH_Z + 0.31), at(STALLS.to + 0.06, 0.83, TROUGH_Z + 0.31), 0.042, 0.85, 7)]);
  for (const x of [-3.8, -2.3]) {
    list.push(["sacking", tint(rod(at(x, 0.83, TROUGH_Z + 0.31), at(x + 0.035, 0.83, TROUGH_Z + 0.31), 0.055, 8), 0.75)], ["sacking", tint(rod(at(x + 0.02, 0.8, TROUGH_Z + 0.36), at(x + 0.07, 0.4, TROUGH_Z + 0.42), 0.011, 5), 0.75)], ["sacking", tint(rod(at(x + 0.07, 0.4, TROUGH_Z + 0.42), at(x + 0.26, FLOOR + 0.1, TROUGH_Z + 0.55), 0.011, 5), 0.7)]);
  }
  // A squared log along the foot of the stalls keeps the litter in, and the wet runs off behind it.
  list.push(["dryWood", tint(board(at(-IX, FLOOR + 0.02, STALLS.line + 0.02), at(STALLS.to - 0.09, FLOOR + 0.02, STALLS.line + 0.05), 0.13, 0.1, at(0, 1, 0)), 0.6)]);
  list.push(["straw", straw.done()], ...lantern(LANTERNS.cattle, at(-1.56, 0, STALLS.line)));
  return list;
}

/** A tin lantern with a lit glass, on a peg from what stands or hangs behind it. */
function lantern([x, y, z]: Point, from: Vector3): List {
  const side = (i: number, h: number) => at(x + 0.052 * Math.cos(i * 1.571 + 0.78), h, z + 0.052 * Math.sin(i * 1.571 + 0.78));
  const list: List = [["iron", rod(at(x, y - 0.13, z), at(x, y - 0.1, z), 0.06, 8)], ["iron", rod(at(x, y + 0.06, z), at(x, y + 0.13, z), 0.062, 8, 0.022)], ["iron", rod(at(x, y + 0.12, z), at(x, y + 0.215, z), 0.006, 4)]];
  for (let i = 0; i < 4; i++) list.push(["iron", rod(side(i, y - 0.1), side(i, y + 0.06), 0.006, 4)]);
  const root = at(from.x, y + 0.18, from.z);
  const tip = at(x, y + 0.215, z).addScaledVector(at(x, y + 0.18, z).sub(root).normalize(), 0.04);
  return [...list, ["lantern", rod(at(x, y - 0.1, z), at(x, y + 0.06, z), 0.04, 8)], ["dryWood", pole(root, tip, 0.015, 0.9, 5)]];
}

/** The sheep pen in the far corner, as the plan has one: round poles laid between posts, with loose ones for a gate. */
const PEN = { x: [-1.3, MID - R], z: -0.66, high: 0.78, gate: -0.42 } as const;
function pen(): List {
  const [x0, x1] = PEN.x;
  const { z, high, gate } = PEN;
  const list: List = [];
  const post = (x: number, zz: number, h: number) => list.push(["dryWood", pole(at(x, -0.05, zz), at(x + 0.02, h, zz), 0.058, 0.85, 7, 0.9)]);
  post(x0, z, high + 0.16);
  post(gate, z, high + 0.12);
  post(gate + 0.03, z + 0.13, high + 0.05);
  post(x1 - 0.07, z, high + 0.13);
  post(x0, -IZ + 0.09, high + 0.1);
  for (let i = 0; i < 4; i++) {
    const y = 0.2 + i * 0.175;
    const c = (k: number) => hash3(i, k, 12);
    list.push(["dryWood", pole(at(x0 - 0.12 * c(1), y + 0.02 * c(2), z + 0.06), at(gate + 0.1, y - 0.02 * c(3), z + 0.065), 0.031 + 0.01 * c(4), 0.95, 6)]);
    list.push(["dryWood", pole(at(x0 - 0.055, y + 0.03, z + 0.1), at(x0 - 0.06, y + 0.02 * c(5), -IZ + 0.02), 0.03 + 0.01 * c(6), 0.9, 6)]);
    // The gate's poles slide out between the two posts. The lowest three are in place.
    if (i < 3) list.push(["dryWood", pole(at(gate - 0.16 - 0.1 * c(7), y + 0.03, z + 0.128 - 0.065), at(x1 - 0.02, y + 0.02 * c(8), z + 0.068), 0.028, 1.12, 6)]);
  }
  // A low rack for the sheep's hay across the corner, of sticks between two poles.
  const [a, b] = [at(-1.18, 0.42, -IZ + 0.12), at(0.3, 0.42, -IZ + 0.12)];
  list.push(["dryWood", pole(a, b, 0.03, 0.85)], ["dryWood", pole(at(-1.2, 0.84, -IZ + 0.4), at(0.34, 0.82, -IZ + 0.4), 0.03, 0.9)]);
  for (let i = 0; i < 10; i++) list.push(["dryWood", pole(at(-1.12 + i * 0.152, 0.42, -IZ + 0.12), at(-1.12 + i * 0.152 + 0.02 * hash3(i, 1, 1), 0.86, -IZ + 0.41), 0.012, 1, 4)]);
  for (const x of [-1.16, 0.28]) list.push(["dryWood", pole(at(x, 0.82, -IZ + 0.42), at(x, 0.95, -IZ - 0.02), 0.022, 0.8, 5)], ["dryWood", pole(at(x, 0.3, -IZ - 0.02), at(x, 0.42, -IZ + 0.14), 0.025, 0.8, 5)]);
  const straw = new Straw();
  list.push(hayIn(-1.1, 0.24, 0.68, -IZ + 0.18, 0.15));
  fodder(straw, -1.1, 0.24, 0.7, -IZ + 0.2, 0.17, 130, 31);
  list.push(["straw", straw.done()]);
  return list;
}

/** The hens' corner behind boards set aslant by the door, as on the plan, with two poles to roost on. */
const HENS = { a: [-0.5, IZ - 0.03], b: [MID - R - 0.02, 1.32], high: 0.62 } as const;
function hens(): List {
  const list: List = [];
  const [a, b] = [at(HENS.a[0], 0, HENS.a[1]), at(HENS.b[0], 0, HENS.b[1])];
  const out = at(-1, 0, -1).normalize();
  for (let i = 0; i < 3; i++) {
    const y = 0.14 + i * 0.205;
    const lift = (p: Vector3, d: number) => p.clone().add(at(0, y + d, 0));
    list.push(["dryWood", tint(board(lift(a, 0.02 * hash3(i, 1, 1)), lift(b, 0.02 * hash3(i, 2, 1)), 0.185, 0.024, out), 0.72 + 0.28 * hash3(i, 3, 1))]);
  }
  for (const t of [0.12, 0.86]) {
    const p = a.clone().lerp(b, t).addScaledVector(out, -0.05);
    list.push(["dryWood", pole(p.clone().setY(-0.05), p.clone().setY(t < 0.5 ? 0.98 : 1.1), 0.036, 0.75, 6)]);
  }
  const roost = (d: number, y: number) => {
    const by = out.clone().multiplyScalar(-d);
    const [p, q] = [a.clone().add(by), b.clone().add(by)];
    // Shorter the further into the corner.
    list.push(["dryWood", pole(p.lerp(q, d * 0.62).setY(y), b.clone().add(by).lerp(a.clone().add(by), d * 0.62).setY(y + 0.03), 0.021, 1.05, 6)]);
  };
  roost(0.12, 0.9);
  roost(0.4, 1.12);
  return list;
}

/** What stands by the cows' far wall: a dung fork, a wooden shovel, a besom, and a pail with the milking stool. */
function tools(): List {
  const list: List = [];
  const wall = -IX + 0.03;
  // The fork: iron, with three tines, on an ash shaft.
  const [foot, head] = [at(-4.32, 0.36, 0.42), at(wall + 0.03, 1.55, 0.36)];
  list.push(["dryWood", pole(foot, head, 0.02, 1.15, 6)]);
  list.push(["iron", rod(at(foot.x + 0.012, 0.32, 0.422), foot, 0.022, 6)], ["iron", rod(at(foot.x + 0.012, 0.33, 0.32), at(foot.x + 0.012, 0.33, 0.52), 0.011, 5)]);
  for (const d of [-0.1, 0, 0.1]) list.push(["iron", rod(at(foot.x + 0.012, 0.33, 0.42 + d), at(foot.x + 0.075, FLOOR + 0.005, 0.42 + d * 1.1), 0.0095, 5, 0.005)]);
  // The shovel, of one piece of wood.
  const [low, top] = [at(-4.34, 0.4, 0.86), at(wall + 0.03, 1.42, 0.95)];
  list.push(["dryWood", pole(low, top, 0.022, 1.1, 6)], ["dryWood", tint(board(at(-4.25, FLOOR + 0.01, 0.84), at(-4.345, 0.44, 0.86), 0.25, 0.022, at(1, 0.2, 0)), 1.05)]);
  // The besom of twigs.
  const [knot, end] = [at(-4.42, 0.52, 1.36), at(wall + 0.03, 1.3, 1.3)];
  list.push(["dryWood", pole(knot, end, 0.017, 1, 6)]);
  for (let i = 0; i < 26; i++) {
    const c = (k: number) => hash3(i, k, 41);
    const turn = c(1) * 2 * Math.PI;
    list.push(["dryWood", tint(rod(knot.clone().add(at(0.022 * Math.cos(turn), 0.06 * c(2), 0.022 * Math.sin(turn))), at(-4.36 + 0.1 * Math.cos(turn), FLOOR + 0.02 + 0.05 * c(3), 1.37 + 0.13 * Math.sin(turn)), 0.006, 3, 0.003), 0.42 + 0.3 * c(4))]);
  }
  list.push(["sacking", tint(rod(at(-4.43, 0.47, 1.36), at(-4.445, 0.55, 1.355), 0.036, 8), 0.8)]);
  tub(list, [-4.2, FLOOR, 1.88], 0.135, 0.165, 0.27);
  // A block of wood on three pegs.
  const [sx, sz] = [-3.72, 1.98];
  list.push(["dryWood", tint(rod(at(sx, 0.27, sz), at(sx, 0.33, sz), 0.15, 9, 0.145), 1.12)]);
  for (let i = 0; i < 3; i++) list.push(["dryWood", pole(at(sx + 0.14 * Math.cos(i * 2.1), FLOOR, sz + 0.14 * Math.sin(i * 2.1)), at(sx + 0.07 * Math.cos(i * 2.1), 0.28, sz + 0.07 * Math.sin(i * 2.1)), 0.017, 0.95, 5)]);
  return list;
}

/** The horses' two stalls: a high trough and a rack over it along the back wall, and round posts up to the beams. */
const HORSES = { from: 2.14, line: -0.62, posts: [2.2, 3.42], trough: 0.62 } as const;
function horseStalls(): List {
  const list: List = [...rails(HORSES.posts[0], HORSES.line, [0.62, 1.08], LOFT - 0.2), ...rails(HORSES.posts[1], HORSES.line, [0.62, 1.08], 1.42)];
  const straw = new Straw();
  const y = HORSES.trough;
  // One long trough on forked stakes.
  list.push(["dryWood", hollowed(2.36, 0.19, 9).translate(3.44, y, TROUGH_Z - 0.03)]);
  for (const x of [2.5, 3.5, 4.4]) for (const s of [-1, 1]) list.push(["dryWood", pole(at(x + 0.03 * s, -0.05, TROUGH_Z - 0.03 + s * 0.17), at(x, y + 0.12, TROUGH_Z - 0.03 + s * 0.185), 0.036, 0.75, 6)]);
  for (const x of [2.5, 3.5, 4.4]) list.push(["dryWood", pole(at(x - 0.02, y - 0.03, TROUGH_Z - 0.26), at(x - 0.02, y - 0.03, TROUGH_Z + 0.22), 0.034, 0.7, 6)]);
  // The rack, as a ladder leant from the wall, full of hay.
  const rail = (yy: number, z: number, r: number) => list.push(["dryWood", pole(at(2.3, yy, z), at(4.62, yy + 0.03, z), r, 0.9, 7)]);
  rail(1.18, -IZ + 0.1, 0.034);
  rail(1.68, -IZ + 0.42, 0.036);
  for (let i = 0; i < 13; i++) list.push(["dryWood", pole(at(2.42 + i * 0.176, 1.18, -IZ + 0.11), at(2.42 + i * 0.176 + 0.03 * (hash3(i, 5, 5) - 0.5), 1.71, -IZ + 0.43), 0.014, 1, 4)]);
  for (const x of [2.38, 3.45, 4.54]) list.push(["dryWood", pole(at(x, 1.66, -IZ + 0.45), at(x, 1.76, -IZ - 0.02), 0.024, 0.8, 5)]);
  list.push(hayIn(2.42, 4.5, 1.5, -IZ + 0.18, 0.15));
  fodder(straw, 2.42, 4.5, 1.52, -IZ + 0.2, 0.18, 190, 51);
  fodder(straw, 2.42, 4.5, 1.36, -IZ + 0.22, 0.05, 70, 52);
  // Oats and chaff in the trough.
  list.push(hayIn(2.44, 4.44, y + 0.13, TROUGH_Z - 0.03, 0.125));
  fodder(straw, 2.46, 4.4, y + 0.14, TROUGH_Z - 0.03, 0.12, 80, 53);
  list.push(["dryWood", tint(board(at(HORSES.from + 0.1, FLOOR + 0.015, HORSES.line + 0.03), at(IX, FLOOR + 0.015, HORSES.line + 0.05), 0.12, 0.09, at(0, 1, 0)), 0.62)], ["straw", straw.done()]);
  return list;
}

// The harness on the wall between the rooms.

const WALL = MID + R;
/** A line of straps or bent wood through several points. */
const bent = (points: readonly Vector3[], r: number, tone: number, segments = 5): BufferGeometry => merged(points.slice(1).map((p, i) => tint(rod(points[i]!, p, r, segments), tone * (0.94 + 0.12 * (i % 2)))));
/** A strap: flat, its face to the room. */
const strap = (points: readonly Vector3[], wide: number, tone: number): BufferGeometry => merged(points.slice(1).map((p, i) => tint(board(points[i]!, p, wide, 0.008, at(1, 0, 0)), tone * (0.9 + 0.2 * (i % 2)))));
function ring([x, y, z]: Point, r: number, thick: number, tall = 1, segments = 14): BufferGeometry {
  const g = new TorusGeometry(r, thick, 5, segments);
  g.deleteAttribute("uv");
  return g.applyQuaternion(new Quaternion().setFromAxisAngle(at(0, 1, 0), Math.PI / 2)).scale(1, tall, 1).translate(x, y, z);
}
function harness(): List {
  const list: List = [];
  const x = WALL + 0.06;
  const peg = (y: number, z: number, out = 0.17) => list.push(["dryWood", pole(at(WALL - 0.06, y - 0.03, z), at(WALL + out, y + 0.02, z), 0.017, 1, 6)]);
  // The shaft bow, with its iron ring, hung by its middle.
  const bow = Array.from({ length: 13 }, (_, i) => {
    const u = i / 6 - 1;
    return at(x + 0.02, 1.7 - 0.44 * Math.abs(u) ** 1.55, -1.56 + 0.47 * u);
  });
  peg(1.665, -1.56);
  list.push(["dryWood", bent(bow, 0.024, 1.02, 7)], ["iron", ring([x + 0.05, 1.63, -1.56], 0.032, 0.006)]);
  // The collar: a stuffed leather ring between two bowed woods, tied at the foot.
  const c = { y: 1.17, z: -0.72 };
  peg(c.y + 0.32, c.z, 0.2);
  list.push(["leather", tint(ring([x + 0.02, c.y, c.z], 0.165, 0.052, 1.5, 16), 0.82)]);
  for (const s of [-1, 1]) {
    const wood = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      return at(x + 0.075, c.y - 0.3 + 0.68 * t, c.z + s * (0.03 + 0.205 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) ** 0.8));
    });
    list.push(["dryWood", merged(wood.slice(1).map((p, i) => tint(board(wood[i]!, p, 0.05, 0.026, at(1, 0, 0)), 1.1 - 0.05 * (i % 2))))]);
  }
  list.push(["leather", strap([at(x + 0.1, c.y - 0.285, c.z - 0.06), at(x + 0.1, c.y - 0.285, c.z + 0.06)], 0.03, 0.7)]);
  // The bridle: a headpiece, two cheeks, a noseband, and the bit between its rings.
  const b = { y: 1.6, z: -0.36 };
  peg(b.y, b.z, 0.12);
  const b0 = x + 0.01;
  for (const s of [-1, 1]) list.push(["leather", strap([at(b0, b.y + 0.02, b.z), at(b0, b.y - 0.1, b.z + s * 0.075), at(b0, b.y - 0.42, b.z + s * 0.085)], 0.024, 0.85)], ["iron", ring([b0 + 0.012, b.y - 0.45, b.z + s * 0.085], 0.03, 0.006, 1, 10)]);
  list.push(["leather", strap([at(b0, b.y - 0.13, b.z - 0.08), at(b0, b.y - 0.14, b.z + 0.08)], 0.022, 0.75)], ["leather", strap([at(b0, b.y - 0.33, b.z - 0.085), at(b0 + 0.02, b.y - 0.35, b.z), at(b0, b.y - 0.33, b.z + 0.085)], 0.022, 0.8)], ["iron", bent([at(b0, b.y - 0.46, b.z - 0.07), at(b0, b.y - 0.5, b.z), at(b0, b.y - 0.46, b.z + 0.07)], 0.008, 1.2)]);
  // The reins, coiled.
  peg(1.5, -2.14, 0.14);
  for (let i = 0; i < 4; i++) list.push(["leather", tint(ring([x - 0.01 + 0.014 * i, 1.33 - 0.012 * i, -2.14 + 0.008 * i], 0.105 + 0.006 * i, 0.0085, 1.6, 14), 0.7 + 0.12 * i)]);
  return [...list, ...lantern(LANTERNS.stable, at(WALL - 0.05, 0, -0.12))];
}

/** A cart's wheel that waits for a new spoke, leant on the wall by the gate, and a tub of water. */
const WHEEL = { z: 1.78, r: 0.43 } as const;
function wheel(): List {
  const list: List = [];
  const lean = 0.2;
  const mid = at(WALL + 0.17, FLOOR + WHEEL.r * Math.cos(lean) + 0.02, WHEEL.z);
  const up = at(-Math.sin(lean), Math.cos(lean), 0);
  const spot = (turn: number, r: number, out = 0) => mid.clone().addScaledVector(up, Math.sin(turn) * r).add(at(0, 0, Math.cos(turn) * r)).addScaledVector(at(Math.cos(lean), Math.sin(lean), 0), out);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * 2 * Math.PI, ((i + 1.04) / n) * 2 * Math.PI];
    list.push(["dryWood", tint(board(spot(a, WHEEL.r - 0.035), spot(b, WHEEL.r - 0.035), 0.055, 0.062, spot((a + b) / 2, 1).sub(mid)), 0.86 + 0.16 * hash3(Math.floor(i / 4), 2, 2))]);
    list.push(["iron", board(spot(a, WHEEL.r), spot(b, WHEEL.r), 0.052, 0.01, spot((a + b) / 2, 1).sub(mid))]);
  }
  for (let i = 0; i < 10; i++) if (i !== 3) list.push(["dryWood", pole(spot((i / 10) * 2 * Math.PI + 0.1, 0.05), spot((i / 10) * 2 * Math.PI + 0.1, WHEEL.r - 0.05), 0.019, 0.95, 6)]);
  list.push(["dryWood", tint(rod(spot(0, 0, -0.1), spot(0, 0, 0.12), 0.072, 10, 0.06), 0.85)], ["dark", rod(spot(0, 0, 0.118), spot(0, 0, 0.123), 0.03, 8)]);
  return list;
}

const HEAP: HayHeap = { x: 4.16, z: 1.35, wide: 0.44, long: 0.56, high: 0.46, floor: FLOOR };
/** Hay thrown down from the poles, with a wooden fork in it. */
function thrown(): List {
  const free = (x: number, z: number) => x < IX - 0.05 && z < IZ - 0.05;
  return [["hay", hayInside(HEAP, [12, 12])], ["straw", hayStalks(HEAP, { step: 0.14, beyond: 60, free })], ...fork(at(4.42, 1.62, 1.05), at(4.12, FLOOR + 0.14, 1.36), 0.09, at(0.8, 0.2, 0.5).normalize())];
}

// Outside, against the walls.

/** Split wood stacked under the deep verge, its lower end tumbled, and poles that stand against the roof. */
const PILE = { x: -HX - R - 0.32, from: -1.5, to: 1.95 } as const;
function woodpile(): List {
  const list: List = [];
  const billet = (x: number, y: number, z: number, long: number, r: number, seed: number, skew = 0) => {
    const c = (k: number) => hash3(seed, k, 61);
    const sides = c(1) > 0.86 ? 7 : 3 + Math.floor(c(2) * 2);
    const g = rod(at(-long / 2, 0, 0), at(long / 2, 0, 0), r, sides, r * (0.85 + 0.15 * c(3)));
    g.rotateX(c(4) * 6.3).rotateY(skew + (c(5) - 0.5) * 0.2).rotateZ((c(6) - 0.5) * 0.12).translate(x + 0.09 * (c(7) - 0.5), y, z);
    const pale = 0.85 + 0.75 * c(8);
    list.push(["dryWood", tint(g, pale)]);
  };
  let i = 0;
  for (let row = 0; row < 8; row++)
    for (let z = PILE.from + 0.08 * (row % 2); z < PILE.to; z += 0.118 + 0.03 * hash3(row, z, 1)) {
      // Highest near its middle, falling to both ends.
      const top = 0.9 * clamp((PILE.to + 0.1 - z) / 1.0) ** 0.7 * clamp((z - PILE.from + 0.25) / 0.7) * (0.85 + 0.2 * Math.sin(z * 2.3));
      const y = 0.06 + row * 0.106;
      if (y > top) continue;
      billet(PILE.x, y, z, 0.46, 0.074 + 0.014 * hash3(row, z, 2), ++i);
    }
  for (const [x, z, turn] of [[-5.75, 0.9, 0.9], [-5.68, 0.2, 1.3], [-5.9, 1.45, 0.3], [-5.72, -0.7, 1.7], [-5.62, 1.9, 2.2]] as const) billet(x, 0.06, z, 0.44, 0.075, ++i, turn);
  // Poles and boards that lean on the verge at both corners.
  for (const [x0, z0, x1, z1, r] of [[-5.72, 2.5, -5.36, 2.02, 0.034], [-5.62, 2.62, -5.18, 2.3, 0.028], [-5.95, -2.5, -5.42, -1.9, 0.036], [-5.8, -2.2, -5.3, -2.05, 0.03]] as const) list.push(["dryWood", pole(at(x0, 0, z0), at(x1, under(z1) - 0.16, z1), r, 0.8, 6)]);
  for (const [x, dz, h] of [[-5.02, 0.24, 1.42], [-4.93, 0.3, 1.18]] as const) list.push(["dryWood", tint(board(at(x - 0.02, 0, HZ + dz + 0.08), at(x + 0.03, h, HZ + dz - 0.08), 0.12, 0.024, at(-0.3, 0, 1)), 0.95 + 0.2 * h)]);
  return list;
}

/** What lies and leans along the front: a chopping block, old billets, a hewn trough, a ladder and poles. */
const LADDER = { x: 0.62, wide: 0.2, foot: HZ + 1.02 } as const;
function yardThings(): List {
  const list: List = [];
  list.push(["dryWood", tint(rod(at(-3.62, 0, HZ + 0.52), at(-3.6, 0.42, HZ + 0.52), 0.165, 10, 0.155), 0.8)]);
  for (const [x, z, turn, r] of [[-4.35, 0.42, 0.25, 0.12], [-4.1, 0.62, -0.5, 0.09], [-4.6, 0.6, 1, 0.08]] as const) list.push(["dryWood", tint(rod(at(x - 0.24 * Math.cos(turn), r * 0.9, HZ + z - 0.24 * Math.sin(turn)), at(x + 0.24 * Math.cos(turn), r * 0.9, HZ + z + 0.24 * Math.sin(turn)), r, 8, r * 0.9), 0.7 + 2 * r)]);
  // The trough stands on its end, its hollow to the yard.
  list.push(["dryWood", turnTo(hollowed(1.12, 0.17, 17), at(-0.32, 0.55, HZ + 0.24), at(0.05, 1, -0.16), at(0, 0.16, 1))]);
  // The ladder up to the eave: two split poles and round rungs.
  const top = EAVE + 0.72;
  const spot = (t: number, s: number) => at(LADDER.x + s * LADDER.wide * (1 - 0.12 * t) + 0.08 * t, 0.01 + top * t, LADDER.foot - 0.36 * t);
  for (const s of [-1, 1]) list.push(["dryWood", pole(spot(0, s), spot(1, s), 0.032, 1.05, 7)]);
  for (let i = 0; i < 7; i++) list.push(["dryWood", pole(spot(0.1 + i * 0.135, -1.25), spot(0.1 + i * 0.135, 1.25), 0.016, 1.15, 5)]);
  for (const [a, b, h] of [[4.15, 4.5, 1.62], [4.3, 4.42, 1.5]] as const) list.push(["dryWood", pole(at(a, 0, HZ + 0.52), at(b, h, HZ + 0.2), 0.026, 0.9, 6)]);
  return list;
}

// The pig's lean-to at the other gable.

const STY = { x: 6.35, z: [-1.95, 0.42], top: 1.66, low: 1.02 } as const;
const THIN: LogStyle = { diameter: 0.135, rise: 0.126, overhang: 0.14 };
const HATCH = { from: 5.42, to: 6.02, top: 0.76 } as const;
const styRoof = (x: number) => STY.top - ((x - HX) / (STY.x + 0.38 - HX)) * (STY.top - STY.low);
function sty(covering: Covering): Drawing[] {
  const list: List = [];
  const wall = (w: Omit<Wall, "base" | "courses" | "offset">, offset: 0 | 0.5, inward: 1 | -1): Wall => {
    const whole: Wall = { ...w, base: offset ? -0.1 : -0.05, courses: 8, offset };
    list.push([surfaceOf(whole), oldLogs(whole, { inward, style: THIN, tone: 0.92 })], ...moss(whole, 0.98, -0.05).map((g): List[number] => [surfaceOf(whole), g]));
    return whole;
  };
  const [z0, z1] = STY.z;
  const from = HX + R + 0.02;
  wall({ axis: "x", at: z1, from, to: STY.x, ends: [false, true], openings: [{ from: HATCH.from, to: HATCH.to, bottom: -1, top: HATCH.top }] }, 0, -1);
  wall({ axis: "x", at: z0, from, to: STY.x, ends: [false, true] }, 0, 1);
  wall({ axis: "z", at: STY.x, from: z0, to: z1 }, 0.5, -1);
  // Boards close what is left between the logs and the slope.
  for (const [z, s] of [[z1, 1], [z0, -1]] as const) {
    for (let x = from, i = 0; x < STY.x + 0.05; i++) {
      const wide = 0.15 + 0.08 * hash3(i, z, 1);
      const mid = x + wide / 2;
      if (styRoof(mid) > 1) list.push(["boards", bar([x + 0.004, 0.9 - 0.06 * hash3(i, z, 2), z + s * 0.072], [x + wide - 0.004, styRoof(x + wide) - 0.01, z + s * 0.095], 0.8 + 0.4 * hash3(i, z, 3))]);
      x += wide;
    }
  }
  list.push(["boardsZ", bar([STY.x - 0.03, 0.98, z0 - 0.05], [STY.x + 0.03, styRoof(STY.x) + 0.02, z1 + 0.05], 0.75)]);
  // The hatch the pig goes by: two broad boards on battens, in a frame.
  for (const x of [HATCH.from - 0.05, HATCH.to + 0.05]) list.push(["boards", bar([x - 0.05, -0.05, z1 - 0.1], [x + 0.05, HATCH.top + 0.08, z1 + 0.1], 0.85)]);
  list.push(["boardsX", bar([HATCH.from - 0.12, HATCH.top, z1 - 0.1], [HATCH.to + 0.14, HATCH.top + 0.09, z1 + 0.11], 0.95)]);
  const half = (HATCH.from + HATCH.to) / 2 + 0.03;
  for (const [a, b] of [[HATCH.from + 0.006, half - 0.004], [half + 0.004, HATCH.to - 0.006]] as const) list.push(["boards", bar([a, 0.05, z1 + 0.03], [b, HATCH.top - 0.015, z1 + 0.06], 1.15)]);
  for (const y of [0.17, 0.53]) list.push(["boardsX", bar([HATCH.from + 0.03, y, z1 + 0.06], [HATCH.to - 0.03, y + 0.085, z1 + 0.088], 1)]);
  list.push(["boards", bar([HATCH.from, 0, z1 - 0.02], [HATCH.to, HATCH.top, z1 + 0.02], 0.4)]);
  // Never thatch on so small and flat a roof: boards then.
  const [e, t] = [STY.x + 0.38, HX + R + 0.01];
  const [a, b] = [z1 + 0.28, z0 - 0.26];
  const cover = COVERINGS[covering === "thatch" ? "plank" : covering].slope([[e, STY.low, a], [e, STY.low, b], [t, styRoof(t), b], [t, styRoof(t), a]]);
  for (const z of [z1 + 0.1, (z0 + z1) / 2, z0 - 0.1]) list.push(["logsX", pole(at(t, styRoof(t) - 0.06, z), at(e - 0.08, STY.low - 0.05, z), 0.04, 0.8, 6)]);
  return [...cover, ...drawings(list)];
}

// The parts' boxes.

const span = (a: number, b: number, y0: number, y1: number, z: number) => solidBox([a, y0, z - R], [b, y1, z + R]);
/** A gable's boxes: its wall, and steps under the roof. */
const gableBoxes = (s: 1 | -1, from: number): PartBox[] => {
  const [x0, x1] = [s * HX - R, s * HX + R];
  const steps = [SEAT, 2.75, 3.35, 3.95];
  return [solidBox([x0, from, -HZ - R], [x1, SEAT, HZ + R]), ...steps.slice(1).map((y, i) => solidBox([x0, steps[i]!, -(ROOF.ridge - y) / PITCH], [x1, y, (ROOF.ridge - y) / PITCH]))];
};
const furniture = (name: string, draw: () => List, boxes: PartBox[], solid = true): BuildingPart => ({ name, draw: () => drawings(draw()), boxes, ...(solid ? {} : { solid: false }) });
const LOW_LOG = BASE + LOG.diameter;

const LEAF: DoorLook = { colour: "#6a6256", board: 0.26, battens: [0.12, 0.84] };
const LEAVES: DoorLook = { leaves: 2, colour: "#7d7566", board: 0.2, battens: [0.14, 0.82] };
const DAY = "#dfe6ee";

const BOOKLET = "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf";
const muis = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const ERM = "Estonian National Museum";
const NC = "CC BY-NC 4.0";

const about: WalkIn["about"] = {
  name: "Low log animal shed",
  follows: "The old shed of Koplioru farm in Härmä village, Setomaa, photographed in 2008. Its year isn't known. Sheds of this older kind, without a stone base, are rare now. The rooms follow a shed, stable and barn in one row at Leevaku, in Räpina parish next to Setomaa, measured in 1958. What stands inside follows sheds of other counties, since no source from Setomaa shows it.",
  settings: ["yard", "village"],
  references: [
    { title: "Setomaa arhitektuur, p. 49: shed of Koplioru farm, Härmä", creator: "Ahto Raudoja, 2008", licence: "Licence: none stated", url: `${BOOKLET}#page=49`, took: "the outside: thin, uneven logs almost on the ground, their long ends at the corner, the low plank door in its crooked frame, the hewn posts upright beside it, a small square hole beside the door and one in the gable, the log gable under a deep overhang with its laths showing, the roof's height over the wall, the loose laths on the roof, the split wood stacked under the gable, the poles leaning there, and the block and billets by the wall." },
    { title: "Setomaa arhitektuur, pp. 46–49: animal sheds", creator: "Ahto Raudoja, 2014", licence: "Licence: none stated", url: `${BOOKLET}#page=46`, took: "from the text: crossed corners, thin and poor logs of several kinds of wood, a door in the long side, wide low windows that were sometimes only a piece sawn out of a log, one shed for all the animals, and the pig in a small lean-to against another building." },
    { title: "Plan of a shed, stable and barn, ERM EJ 181:4, Leevaku, Räpina parish", creator: `Linda Kohk, 1958, ${ERM}`, licence: NC, url: muis(657220), took: "the shed at one end with its door off the middle of the long side, a pen in its far corner with a window over it, a corner by the door closed off aslant, the stable with a double door in the middle of the long side, two windows in the back and a small opening beside the door, a narrow door in the wall between rooms, and beams across." },
    { title: "Long log shed, ERM Fk 1214:368, Tsiistre, Vastseliina parish", creator: `Uudu Rips, 1952, ${ERM}`, licence: "CC BY 4.0", url: muis(713419), took: "the double door of rough boards between posts, the posts that hold the logs in line, the ends of a cross wall in the front, the few stones under the logs, and the ladder, the hewn trough and the poles that lean along the front." },
    { title: "Inside a log shed, ERM Fk 1164:12, Rapla county", creator: `Uudu Rips, 1950, ${ERM}`, licence: "CC BY 4.0", url: muis(689320), took: "cows side by side with their heads to the window wall, the squared log that ends their bedding, the wet strip and the trodden way behind it, the browner logs inside, and light from one side." },
    { title: "Two plans, ERM EJ 188:122, Karula parish", creator: `Eve Oruvee and Maie Vill, 1959, ${ERM}`, licence: NC, url: muis(657808), took: "two cows only, each with a manger of its own, posts under the beams at the ends of the stalls, and hens and sheep in the same shed." },
    { title: "Plan and section of a shed, ERM EJ 205:9, Kodavere parish", creator: `Mai Susi, 1960, ${ERM}`, licence: NC, url: muis(684892), took: "mangers in a row along the back wall, and how low the room is under its beams." },
    { title: "Sheep pen in the Estonian Open Air Museum (Eesti Vabaõhumuuseum 6)", creator: "SofiRussia, 2012, Wikimedia Commons", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_6.jpg", took: "the pen's height, and its round posts that stand higher than its poles." },
    { title: "Cow stall in the Estonian Open Air Museum (Rocca al Mare panoramio 28)", creator: "bynyalcin, 2014, Wikimedia Commons", licence: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:Rocca_al_Mare,_Tallinn,_Estonia_-_panoramio_(28).jpg", took: "the loose thin poles over a round beam, and a hole in the wall one log high." },
    { title: "Shaft bow, Estonian Museum of Rural Life, EPM TR 373:1 E 119:1", creator: "Maker and year not stated", licence: "Licence: none stated", url: muis(1224748), took: "the plain bow with a ring at its top." },
    { title: "Collar wood, ERM 8180:1, Rõuge parish", creator: `Maker not stated, collected in 1912–1913, ${ERM}`, licence: "Public domain", url: muis(560382), took: "the bowed wood on each side of the collar. Its ornament is left out." },
    { title: "Bridle with a bit, Estonian Museum of Rural Life, EPM TR 389:14 E 120:14", creator: "Maker and year not stated", licence: "Licence: none stated", url: muis(1214412), took: "the straps, the two rings and the jointed bit." },
    { title: "Horse and wooden cart, ERM Fk 451:31, Änge, Pärnumaa", creator: `Ilmari Manninen, 1925, ${ERM}`, licence: "CC BY 4.0", url: muis(648370), took: "the cart's wheel with thin spokes and a narrow iron tyre, and how collar and bow belong together." },
  ],
  changed: [
    "The doors open inward. A shed's door opens outward in the sources, for taking out the dung.",
    "The rooms are smaller than on the plan: the cows' room is 5.2 by 4.7 m where the plan has about 4.6 by 6.1 m, and the stable 4 by 4.7 m where it has about 7.9 by 6 m. The two barns of the plan are left out, and the shed and the stable stand side by side.",
    "The door is 1.3 m wide and 1.56 m high, and hangs straight. In the photo it looks about 1.1 by 1.4 m, has its battens outside, and hangs askew.",
    "The roof has thatch, shingle or plank. In 2008 it had roofing felt under laths, which was left out.",
    "The roof is whole. In the photo its corner by the gable has come open.",
    "The walls have sunk 17 cm at most, and the ridge sways by 20 cm. The photo shows a straighter ridge.",
    "The lowest logs of the front and of the right end stay in sight while Elli is inside.",
  ],
  guessed: [
    "The size, 9.6 by 4.9 m between the walls' middles: the photo shows one end and part of the front, and no source measures the building.",
    "The right half of the front, the back and the right end. The photo doesn't show them.",
    "The lean-to for the pig, its size and its hatch. The booklet only says that there were such.",
    "The horses' stalls, their trough and rack, and where the harness hangs.",
    "The troughs hewn from logs inside: the plans only mark where mangers stood. The trough at Tsiistre leans outside.",
    "The pen's poles laid flat, with loose ones for a gate, and the rack in it.",
    "That the closed corner by the door was for hens. The plan doesn't say what it was for.",
    "The hay on poles over the horses.",
    "The fork, shovel, besom, pail and stool. They follow no picture.",
    "The lanterns.",
  ],
  shared: ["The lantern, from the fieldstone animal shed.", "The wooden fork, from the small log hay shed."],
  tooNew: "The lanterns with a glass suit 1900 and later. For 1900 and 1875 take thatch or plank. All else suits them.",
};

export const shedLog: WalkIn = {
  id: "shed_log",
  about,
  coverings: ["thatch", "shingle", "plank"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    { name: "floor", draw: () => drawings([...ground(), ...litter()]), boxes: [solidBox([-HX, -0.05, -HZ], [HX, FLOOR, HZ + 0.12])], hiddenFrom: [] },
    { name: "footing", draw: () => drawings([...bank(), ...sinking(drawings(lowest())).map((d): List[number] => [d.surface, d.geometry])]), boxes: [span(-HX, DOOR.from, -0.05, LOW_LOG, HZ), span(DOOR.to, GATE.from, -0.05, LOW_LOG, HZ), span(GATE.to, HX, -0.05, LOW_LOG, HZ), solidBox([HX - R, -0.05, -HZ], [HX + R, LOW_LOG + 0.1, HZ])], hiddenFrom: [] },
    { name: "wall-front", draw: () => sinking(drawings(frontWall())), boxes: [span(-HX, DOOR.from, 0, SEAT, HZ), span(DOOR.to, GATE.from, 0, SEAT, HZ), span(GATE.to, HX, 0, SEAT, HZ), span(DOOR.from, DOOR.to, DOOR.top, SEAT, HZ), span(GATE.from, GATE.to, GATE.top, SEAT, HZ)] },
    { name: "wall-back", draw: () => sinking(drawings(backWall())), boxes: [span(-HX, HX, 0, SEAT, -HZ)] },
    { name: "wall-left", draw: () => sinking(drawings(gableWall(-1))), boxes: gableBoxes(-1, 0) },
    { name: "wall-right", draw: () => sinking(drawings(gableWall(1, 1))), boxes: gableBoxes(1, LOW_LOG + 0.1) },
    {
      name: "wall-middle",
      draw: () => sinking(drawings([...logWall(WALLS.middle, 1, WALL_TOP - 0.12), ...doorCase(BETWEEN, 0.02)])),
      boxes: [solidBox([MID - R, 0, -HZ], [MID + R, WALL_TOP - 0.1, BETWEEN.from]), solidBox([MID - R, 0, BETWEEN.to], [MID + R, WALL_TOP - 0.1, HZ]), solidBox([MID - R, BETWEEN.top, BETWEEN.from], [MID + R, WALL_TOP - 0.1, BETWEEN.to])],
    },
    // Drawn here and not from pieces, so that it sways and its gables stay log.
    { name: "roof", draw: roofing, boxes: roofBoxes(ROOF), solid: false },
    { name: "loft", draw: () => sinking(drawings(loft()), 1.9), boxes: [solidBox([-1.7, LOFT - 0.2, -2.2], [IX, LOFT + 0.1, 2.2]), solidBox([BEAMS[0] - 0.1, LOFT - 0.22, -IZ], [BEAMS[0] + 0.1, LOFT - 0.04, IZ])], solid: false },
    { name: "sty", draw: sty, boxes: [solidBox([HX + R, 0, STY.z[0] - 0.07], [STY.x + 0.07, STY.low, STY.z[1] + 0.09]), solidBox([HX + R, STY.low, STY.z[0] - 0.2], [HX + 1, 1.4, STY.z[1] + 0.2])] },
    furniture("woodpile", woodpile, [solidBox([PILE.x - 0.26, 0, PILE.from - 0.1], [-HX - R, 0.75, PILE.to])]),
    furniture("yard-things", yardThings, [
      solidBox([-3.78, 0, HZ + 0.35], [-3.44, 0.42, HZ + 0.69]),
      solidBox([-4.7, 0, HZ + 0.3], [-3.95, 0.22, HZ + 0.72]),
      solidBox([-0.5, 0, HZ + 0.12], [-0.12, 1.1, HZ + 0.42]),
      solidBox([LADDER.x - 0.26, 0, HZ + 0.62], [LADDER.x + 0.34, 1.7, LADDER.foot + 0.04]),
    ]),
    furniture("cow-stalls", cowStalls, [
      ...STALLS.posts.map((x) => solidBox([x - 0.1, 0, -IZ], [x + 0.08, 1, STALLS.line + 0.12])),
      ...COW_TROUGHS.map((t) => solidBox([t.x - t.long / 2, 0, -IZ], [t.x + t.long / 2, FLOOR + 0.39, TROUGH_Z + 0.24])),
    ]),
    furniture("sheep-pen", pen, [solidBox([PEN.x[0] - 0.08, 0, PEN.z - 0.05], [PEN.x[1], PEN.high, PEN.z + 0.12]), solidBox([PEN.x[0] - 0.09, 0, -IZ], [PEN.x[0] + 0.06, PEN.high, PEN.z])]),
    // Two boxes that step along the slanting boards.
    furniture("hens", hens, [solidBox([-0.48, 0, 1.92], [MID - R, 0.68, IZ]), solidBox([-0.02, 0, 1.42], [MID - R, 0.68, 1.92])]),
    furniture("tools", tools, [solidBox([-IX, 0, 0.26], [-4.2, 1.4, 1.52]), solidBox([-4.38, 0, 1.7], [-4.02, 0.3, 2.06]), solidBox([-3.88, 0, 1.82], [-3.56, 0.33, 2.14])]),
    furniture("horse-stalls", horseStalls, [
      ...HORSES.posts.map((x) => solidBox([x - 0.1, 0, -IZ], [x + 0.08, 1.15, HORSES.line + 0.12])),
      solidBox([2.26, 0, -IZ], [IX, HORSES.trough + 0.2, TROUGH_Z + 0.2]),
    ]),
    furniture("harness", harness, [solidBox([WALL, 0.75, -2.3], [WALL + 0.16, 1.75, -0.1])], false),
    furniture("wheel", wheel, [solidBox([WALL, 0, WHEEL.z - WHEEL.r], [WALL + 0.32, 0.88, WHEEL.z + WHEEL.r])]),
    furniture("hay", thrown, [solidBox([HEAP.x - 0.32, 0, HEAP.z - 0.42], [HEAP.x + 0.34, 0.36, HEAP.z + 0.4])]),
  ],
  rooms: [
    { name: "cattle", area: { x: [-HX, MID], z: [-HZ, HZ] }, floor: FLOOR, ceiling: WALL_TOP - 0.05 },
    { name: "stable", area: { x: [MID, HX], z: [-HZ, HZ] }, floor: FLOOR, ceiling: WALL_TOP - 0.05 },
  ],
  doorways: [
    { name: "cattle-door", panel: DOOR, into: "cattle", door: LEAF },
    { name: "stable-gate", panel: GATE, into: "stable", door: LEAVES },
    { name: "door-between", panel: BETWEEN, into: "stable", from: "cattle", door: { colour: "#75695a", board: 0.24, battens: [0.16, 0.8] } },
  ],
  lights: [
    { name: "cattle-doorway", room: "cattle", at: [-2.05, 1.3, 1.7], colour: DAY, strength: 7, reach: 7, window: true, doorway: "cattle-door" },
    { name: "gable-hole", room: "cattle", at: [-3.6, 1.8, 0.3], colour: DAY, strength: 9, reach: 8, window: true },
    { name: "front-hole", room: "cattle", at: [-0.1, 1.95, 1.6], colour: DAY, strength: 8, reach: 8, window: true },
    { name: "cattle-lantern", room: "cattle", at: [-1.5, 1.95, 0.6], colour: "#ffb469", strength: 11.5, reach: 9 },
    { name: "stable-gateway", room: "stable", at: [2.65, 1.3, 1.7], colour: DAY, strength: 7, reach: 7, window: true, doorway: "stable-gate" },
    { name: "stable-windows", room: "stable", at: [3.2, 1.85, -0.5], colour: DAY, strength: 10, reach: 8, window: true },
    { name: "stable-hole", room: "stable", at: [3.7, 1.9, 1.9], colour: DAY, strength: 8, reach: 7, window: true },
    { name: "stable-lantern", room: "stable", at: [2.0, 1.95, 0.55], colour: "#ffb469", strength: 11.5, reach: 9 },
  ],
};
