// The log smithy: a small, squat house of round logs that stood apart from the others for fear of
// fire. Its outside follows the smithy of the Sepa farm, from Kasaritsa on the edge of Võru in
// Võrumaa, not in Setomaa: a hipped roof that reaches far out over a wide double door, and a thick
// brick chimney. Its room is laid out as the smithy of Mäenurme farm in Tõganitsa, Setomaa: the
// forge in the far corner, the bellows beside it, the anvil a step from the fire.
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// The frame is that of the measured plan: x runs along its length, with the door at +x. Seen from
// the door the forge is on the right, at -z, and the window on the left, at +z.
//
// ./smithyLogTall.ts is a longer and higher one with its room laid out afresh, and draws most of
// itself with what is here. `more` is how much further each end is from the middle there: nothing here.

import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { wallLogs, wallTop, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import type { BuildingPart, PartBox, WalkIn } from "./building";
import type { Drawing } from "./coverings";
import type { DoorLook } from "./door";
import { block, board, box, merged, polygons, rod, tint, varied } from "./shapes";
import type { SmokeOutlet } from "./smoke";
import { BRICK, arch, blockStone, brickSurround, mortarWall, offOpening, type BrickOpening, type WallFrame } from "./stonework";
import type { SurfaceName } from "./surfaces";

// Measures, in metres.

const LOG: LogStyle = { diameter: 0.28, rise: 0.25, overhang: 0.3 };
const R = LOG.diameter / 2;
/** The axes of the end walls and of the long ones, and their inner faces. */
const HX = 3.07;
const HZ = 2.07;
const [IX, IZ] = [HX - R, HZ - R];
const BASE = 0.12;
const FLOOR = 0.06;
/** The underside of the ceiling's boards. */
const CEILING = 2.4;
/** How far the roof reaches past the walls' axes: over the door, and on the other three sides. */
const REACH = { front: 1.5, side: 0.65 } as const;
const PITCH = 0.8;
const EAVE = 2.13;
const DEPTH = 2 * (HZ + REACH.side);
const ROOF: Roof = { cx: (REACH.front - REACH.side) / 2, cz: 0, length: 2 * HX + REACH.front + REACH.side, depth: DEPTH, eave: EAVE, ridge: EAVE + (PITCH * DEPTH) / 2, gablet: 0.2, thatch: 0.2 };

const DOOR: Panel = { axis: "z", at: HX, facing: 1, from: -0.75, to: 0.75, bottom: 0.12, top: 2.02 };
const JAMB = 0.18;
const WINDOW = { from: 1.12, to: 1.84, bottom: 1.06, top: 1.9 } as const;

type List = [SurfaceName, BufferGeometry][];
const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Geometries by surface, one drawing for each. */
function drawings(list: List): Drawing[] {
  const by = new Map<SurfaceName, BufferGeometry[]>();
  for (const [surface, g] of list) by.set(surface, [...(by.get(surface) ?? []), g]);
  return [...by].map(([surface, gs]) => ({ surface, geometry: merged(gs) }));
}

/** A box between two corners in any order, a little lighter or darker than the next. */
function bar(a: Point, b: Point, tone = 1, amount = 0.12): BufferGeometry {
  const min = [0, 1, 2].map((k) => Math.min(a[k]!, b[k]!)) as Point;
  const max = [0, 1, 2].map((k) => Math.max(a[k]!, b[k]!)) as Point;
  return tint(box({ min, max }), tone * (1 + (hash3(min[0] + max[1], min[1] + max[2], min[2] + max[0]) - 0.5) * 2 * amount));
}
const solidBox = (a: Point, b: Point): PartBox => ({
  at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  size: [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])],
});
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7) => tint(rod(a, b, r, segments, r * 0.9), tone * (0.9 + 0.2 * hash3(a.x + b.y, a.y, a.z + b.x)));

/** A block whose top and bottom are rectangles of different sizes, each given as x0, x1, z0, z1. */
type Rect = readonly [number, number, number, number];
function wedge(low: Rect, y0: number, high: Rect, y1: number, tone: number): BufferGeometry {
  const ring = ([x0, x1, z0, z1]: Rect, y: number): Point[] => [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
  const [a, b] = [ring(low, y0), ring(high, y1)];
  return tint(polygons([b, [...a].reverse(), ...[0, 1, 2, 3].map((i) => [a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!])]), tone);
}

/** A rough lump, as of coal or slag. */
function lump(p: Point, r: number, tone: number, seed: number, flat = 0.75): BufferGeometry {
  const g = new IcosahedronGeometry(r, 0);
  g.scale(0.8 + 0.5 * hash3(seed, 1, p[0]), flat, 0.8 + 0.5 * hash3(seed, 2, p[2])).rotateY(seed * 2.4).rotateX(hash3(seed, 3, 1) - 0.5);
  return tint(g.translate(...p), tone);
}

/** A ring of round iron or wood, lying in the plane its normal stands on. `sweep` leaves part of it open. */
function ring(c: Point, r: number, thick: number, normal: Point, sweep = 2 * Math.PI, turn = 0, segments = 18): BufferGeometry {
  const g = new TorusGeometry(r, thick, 4, segments, sweep);
  g.deleteAttribute("uv");
  g.rotateZ(turn);
  g.lookAt(new Vector3(...normal));
  return g.translate(...c);
}
/** A horseshoe, open downwards. */
const horseshoe = (c: Point, normal: Point, turn = 0): BufferGeometry => tint(ring(c, 0.058, 0.0105, normal, 1.55 * Math.PI, -0.275 * Math.PI + turn, 9), 0.8 + 0.7 * hash3(...c));

// Soot, light and the logs.

/** The fire's place on the hearth, and the hearth's sides. */
const FIRE = { x: -1.98, z: -1.18 } as const;
const HEARTH = { x0: -IX, x1: -1.55, z0: -1.9, z1: -0.42, top: 0.8 } as const;
/** The brick wall between the fire and the bellows. */
const SCREEN = { z0: -0.44, z1: -0.24 } as const;
const HOOD = { foot: 1.7, low: [-IX, -1.4, -1.92, -0.22], high: [-IX, -1.72, -1.82, -0.56] } as const;

/** How black the smoke has made a place in the room, from 0 to 1: most over the forge, and up under the ceiling. */
function sooted(x: number, y: number, z: number, more = 0): number {
  const d = Math.hypot(x + more + 2.2, (z + 0.9) * 0.85);
  const rise = Math.min(1, Math.max(0, (y - 0.5) / 1.3));
  return Math.min(1, Math.max(0, 1.2 - d / 3) * (0.3 + 0.85 * rise) + 0.16 * rise);
}

/**
 * A wall's logs, each with a body of its own: a little thicker or thinner along its length, grey
 * outside, browner inside and black with soot near the forge. `inward` is the side of the wall the
 * room is on.
 */
function logs(wall: Wall, inward: 1 | -1, ends: (k: number) => readonly [number, number] = () => [0, 0], more = 0): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const sides = 10;
  const alongX = wall.axis === "x";
  for (const l of wallLogs(wall, LOG)) {
    const k = Math.round((l.y - LOG.diameter / 2 - wall.base) / LOG.rise - wall.offset);
    // Only the ends at the corners move, not those at a doorway or a window.
    const [e0, e1] = ends(k);
    const [from, to] = [l.from < wall.from ? l.from - e0 : l.from, l.to > wall.to ? l.to + e1 : l.to];
    const n = Math.max(1, Math.ceil((to - from) / 0.5));
    const thick = R * (1 + (hash3(l.at, l.y, 3) - 0.5) * 0.1);
    const tone = 0.84 + 0.3 * hash3(l.y, l.at, 5);
    const ringAt = (i: number) => {
      const s = from + ((to - from) * i) / n;
      const r = thick * (1 + (hash3(Math.round(s * 7), l.y, l.at) - 0.5) * 0.07);
      return Array.from({ length: sides }, (_, j) => {
        const a = (j / sides) * 2 * Math.PI;
        const [c, h] = [Math.cos(a), Math.sin(a)];
        const p: Point = alongX ? [s, l.y + r * h, l.at + r * c] : [l.at + r * c, l.y + r * h, s];
        const inside = Math.min(1, Math.max(0, c * inward * 1.6 + 0.2)) * (Math.abs(p[0]) < HX + more && Math.abs(p[2]) < HZ ? 1 : 0);
        const dark = 1 - 0.84 * inside * sooted(...p, more);
        const t = tone * (0.93 + 0.14 * hash3(Math.round(s * 5), j, l.y)) * dark;
        return { p, n: (alongX ? [0, h, c] : [c, h, 0]) as Point, c: [t * (0.84 + 0.3 * inside), t * (0.86 + 0.14 * inside), t * (0.93 - 0.05 * inside)] as Point };
      });
    };
    const put = (q: { p: Point; n: Point; c: Point }) => {
      pos.push(...q.p);
      nor.push(...q.n);
      col.push(...q.c);
    };
    let a = ringAt(0);
    const cap = (rim: ReturnType<typeof ringAt>, s: number, way: 1 | -1) => {
      const face: Point = alongX ? [way, 0, 0] : [0, 0, way];
      const light = 1.12 + 0.3 * hash3(l.y, s, 2);
      const mid = { p: (alongX ? [s, l.y, l.at] : [l.at, l.y, s]) as Point, n: face, c: [light * 0.7, light * 0.66, light * 0.6] as Point };
      for (let j = 0; j < sides; j++) {
        const [u, w] = [rim[j]!, rim[(j + 1) % sides]!].map((q) => ({ p: q.p, n: face, c: [light, light * 0.95, light * 0.86] as Point })) as [typeof mid, typeof mid];
        // Turning from z towards y goes round x one way, and from x towards y round z the other.
        const flip = (way > 0) === alongX;
        for (const q of flip ? [mid, w, u] : [mid, u, w]) put(q);
      }
    };
    cap(a, from, -1);
    for (let i = 0; i < n; i++) {
      const b = ringAt(i + 1);
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides;
        const quad = alongX ? [a[j]!, b[j]!, b[m]!, a[j]!, b[m]!, a[m]!] : [a[j]!, b[m]!, b[j]!, a[j]!, a[m]!, b[m]!];
        for (const q of quad) put(q);
      }
      a = b;
    }
    cap(a, to, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

// Bricks.

/** A colour for one brick: orange-red, burnt dark, or pale with old lime, as on the Sepa chimney. */
function brickTone(seed: number): Point {
  const r = hash3(seed, 1.5, 2.5);
  const by = 0.86 + 0.34 * hash3(seed, 4.5, 0.5);
  if (r > 0.86) return [1.5 * by, 1.36 * by, 1.24 * by];
  if (r < 0.14) return [0.92 * by, 0.7 * by, 0.66 * by];
  return [1.5 * by, 0.98 * by, 0.8 * by];
}

/**
 * Bricks laid in bond over a face, standing a little out of the mortar behind them. The face runs
 * from `from(y)` to `to(y)` at each height, so it may narrow upwards as a hood does. `free` leaves
 * bricks out, and `soot` darkens them, from 0 to 1.
 */
function bricks(frame: WallFrame, o: { from: (y: number) => number; to: (y: number) => number; bottom: number; top: number; free?: (u: number, y: number) => boolean; soot?: (u: number, y: number) => number }, seed: number): BufferGeometry {
  const list: BufferGeometry[] = [];
  const rows = Math.max(1, Math.round((o.top - o.bottom) / BRICK.rise));
  const rise = (o.top - o.bottom) / rows;
  for (let i = 0; i < rows; i++) {
    const [y0, y1] = [o.bottom + i * rise + 0.005, o.bottom + (i + 1) * rise - 0.005];
    const [a, b] = [o.from((y0 + y1) / 2), o.to((y0 + y1) / 2)];
    for (let u = a - (i % 2 ? BRICK.long / 2 : 0), k = 0; u < b - 0.02; u += BRICK.long, k++) {
      const [u0, u1] = [Math.max(a, u) + 0.005, Math.min(b, u + BRICK.long) - 0.005];
      if (u1 - u0 < 0.03) continue;
      const mid = (u0 + u1) / 2;
      if (o.free && ![u0, mid, u1].every((x) => o.free!(x, (y0 + y1) / 2))) continue;
      const s = seed + i * 13.7 + k * 3.1;
      const out = 0.004 + 0.006 * hash3(s, 8, 1);
      const f = ([[u0, y0], [u1, y0], [u1, y1], [u0, y1]] as const).map(([x, y]) => frame(x, y, out));
      const w = ([[u0, y0], [u1, y0], [u1, y1], [u0, y1]] as const).map(([x, y]) => frame(x, y, -0.004));
      const c = frame(mid, (y0 + y1) / 2, -0.05);
      const quads = [f, ...[0, 1, 2, 3].map((j) => [f[j]!, f[(j + 1) % 4]!, w[(j + 1) % 4]!, w[j]!])].map((q) => facing(q as Point[], c));
      const g = polygons(quads);
      const n = g.getAttribute("position").count;
      const dark = 1 - 0.8 * Math.min(1, o.soot?.(mid, (y0 + y1) / 2) ?? 0);
      const t = brickTone(s).map((x) => x * dark) as Point;
      g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n }, (_, j) => (j < 6 ? t : t.map((x) => x * 0.4))).flat(), 3));
      list.push(g);
    }
  }
  return merged(list);
}
/** A polygon wound so that it faces away from `c`. */
function facing(q: Point[], c: Point): Point[] {
  const n = at(...q[1]!).sub(at(...q[0]!)).cross(at(...q[2]!).sub(at(...q[0]!)));
  return n.dot(at(...q[0]!).sub(at(...c))) >= 0 ? q : [...q].reverse();
}

// The walls. The long ones start half a course higher than the ones they cross.

const OPEN = { from: DOOR.from - JAMB, to: DOOR.to + JAMB, bottom: 0, top: DOOR.top + 0.14 };
const WALLS = {
  back: { axis: "z", at: -HX, from: -HZ, to: HZ, base: BASE, courses: 9, offset: 0 },
  door: { axis: "z", at: HX, from: -HZ, to: HZ, base: BASE, courses: 10, offset: 0, openings: [OPEN] },
  window: { axis: "x", at: HZ, from: -HX, to: HX, base: BASE, courses: 9, offset: 0.5, openings: [{ ...WINDOW, from: WINDOW.from - 0.05, to: WINDOW.to + 0.05, bottom: WINDOW.bottom - 0.02, top: WINDOW.top + 0.02 }] },
  right: { axis: "x", at: -HZ, from: -HX, to: HX, base: BASE, courses: 9, offset: 0.5 },
} satisfies Record<string, Wall>;

/** How much further the long walls' upper logs reach out at the door, a step more each, to carry the roof, and how the topmost stops short under the back eave. */
const consoles = (k: number): readonly [number, number] => [k === 8 ? -0.16 : 0, [0.1, 0.28, 0.46, 0.62][k - 5] ?? 0];
/** The topmost log of the door wall lies over the porch's ceiling, and its ends stay inside the long walls'. */
const doorEnds = (k: number): readonly [number, number] => (k === 9 ? [-0.36, -0.36] : [0, 0]);

/** The stones and the sill beam under a long wall, whose lowest log lies on `base`. */
function under(side: 1 | -1, more = 0, base = BASE): List {
  const hx = HX + more;
  const list: List = [["logsX", bar([-hx, 0, side * (HZ - 0.12)], [hx, base + 0.16, side * (HZ + 0.115)], 0.72)]];
  let x = -hx - 0.32;
  for (let i = 0; x < hx + 0.3; i++) {
    const wide = Math.min(0.3 + 0.36 * hash3(i, side, 4), hx + 0.34 - x);
    if (wide > 0.12) list.push(["granite", blockStone([x + 0.006, -0.12, Math.min(side * (HZ - 0.08), side * (HZ + 0.17))], [x + wide - 0.006, base + 0.01 + 0.03 * hash3(i, side, 6), Math.max(side * (HZ - 0.08), side * (HZ + 0.17))], [[0, 0, side], [0, 1, 0]], i * 2.7 + side)]);
    x += wide;
  }
  return list;
}
function underEnd(way: 1 | -1, base = BASE): List {
  const list: List = [];
  // A beam behind the stones fills the gap under the lowest log.
  const spans: [number, number][] = way > 0 ? [[-HZ - 0.2, OPEN.from + 0.05], [OPEN.to - 0.05, HZ + 0.2]] : [[-HZ - 0.2, HZ + 0.2]];
  for (const [a, b] of spans) list.push(["logsZ", bar([way * (HX - 0.1), 0, Math.max(a, -HZ)], [way * (HX + 0.1), base + 0.1, Math.min(b, HZ)], 0.6)]);
  for (const [a, b] of spans)
    for (let z = a, i = 0; z < b - 0.05; i++) {
      const wide = b - z < 0.5 ? b - z : 0.28 + 0.3 * hash3(i, way, 9);
      list.push(["granite", blockStone([Math.min(way * (HX - 0.08), way * (HX + 0.17)), -0.12, z + 0.006], [Math.max(way * (HX - 0.08), way * (HX + 0.17)), base + 0.03 * hash3(i, way, 7), z + wide - 0.006], [[way, 0, 0], [0, 1, 0]], i * 3.3 + way * 8)]);
      z += wide;
    }
  return list;
}

const top = (w: Wall) => wallTop(w, LOG);
function wallPart(name: string, wall: Wall, inward: 1 | -1, ends: ((k: number) => readonly [number, number]) | undefined, hung: () => List): BuildingPart {
  const long = wall.axis === "x";
  const span = (a: number, b: number, y0: number, y1: number) => (long ? solidBox([a, y0, wall.at - R], [b, y1, wall.at + R]) : solidBox([wall.at - R, y0, a], [wall.at + R, y1, b]));
  const boxes = name === "wall-door" ? [span(wall.from, DOOR.from, 0, top(wall)), span(DOOR.to, wall.to, 0, top(wall)), span(DOOR.from, DOOR.to, DOOR.top, top(wall))] : [span(wall.from, wall.to, 0, top(wall))];
  return { name, draw: () => drawings([[long ? "logsX" : "logsZ", logs(wall, inward, ends)], ...hung()]), boxes };
}

/** The boards that close the eaves over the long walls and the back one, up to the roof's laths. */
function eaveBoards(more = 0): List {
  const high = EAVE + PITCH * (REACH.side - 0.03) + 0.03;
  const hx = HX + more;
  return [
    ...[1, -1].map((s): List[number] => ["boardsX", bar([-hx + 0.1, 2.46, s * HZ - 0.03], [hx + 0.6, high, s * HZ + 0.03], 0.6)]),
    ["boards", bar([-hx - 0.03, 2.34, -HZ + 0.1], [-hx + 0.03, high, HZ - 0.1], 0.6)],
  ];
}

/** What hangs on the back wall, over the bellows and beside the hood. */
function backWall(base = BASE): List {
  const x = -IX + 0.012;
  const list: List = [...underEnd(-1, base)];
  for (const [z, y, r] of [[0.32, 1.86, 0.17], [0.4, 1.8, 0.13], [1.62, 1.72, 0.2]] as const) list.push(["iron", tint(ring([x + 0.02, y, z], r, 0.008, [1, 0, 0]), 0.9)]);
  for (const [i, z] of [0.72, 0.9, 1.08, 1.26].entries()) list.push(["iron", horseshoe([x, 2.05 - 0.02 * (i % 2), z], [1, 0, 0], 0.1 * (i - 1.5))]);
  for (const z of [0.32, 1.62]) list.push(["iron", rod(at(x - 0.05, 2.03 - (z > 1 ? 0.12 : 0), z), at(x + 0.05, 2.045 - (z > 1 ? 0.12 : 0), z), 0.008, 5)]);
  return list;
}

/** The window's frame, sill and bars: six small panes, left open. */
function windowFrame(): List {
  const { from: a, to: b, bottom: y0, top: y1 } = WINDOW;
  const list: List = [];
  const put = (p: Point, q: Point, tone = 1) => list.push(["boards", bar(p, q, 1.2 * tone, 0.06)]);
  for (const [z0, z1] of [[HZ + R - 0.03, HZ + R + 0.035], [HZ - R + 0.03, HZ - R - 0.03]] as const) {
    put([a - 0.09, y0 - 0.02, z0], [a, y1 + 0.02, z1]);
    put([b, y0 - 0.02, z0], [b + 0.09, y1 + 0.02, z1]);
    put([a - 0.12, y1 + 0.01, z0], [b + 0.12, y1 + 0.1, z1 + Math.sign(z1 - z0) * 0.01]);
    put([a - 0.12, y0 - 0.09, z0], [b + 0.12, y0 - 0.01, z1 + Math.sign(z1 - z0) * 0.03]);
  }
  put([a - 0.05, y0 - 0.03, HZ - R + 0.04], [a + 0.025, y1 + 0.03, HZ + R - 0.04], 0.85);
  put([b - 0.025, y0 - 0.03, HZ - R + 0.04], [b + 0.05, y1 + 0.03, HZ + R - 0.04], 0.85);
  put([a, y1 - 0.02, HZ - R + 0.04], [b, y1 + 0.03, HZ + R - 0.04], 0.85);
  put([a, y0 - 0.03, HZ - R + 0.04], [b, y0 + 0.025, HZ + R - 0.04], 0.85);
  const mid = (a + b) / 2;
  put([mid - 0.018, y0, HZ + 0.02], [mid + 0.018, y1, HZ + 0.055]);
  for (const t of [1 / 3, 2 / 3]) put([a, y0 + (y1 - y0) * t - 0.014, HZ + 0.024], [b, y0 + (y1 - y0) * t + 0.014, HZ + 0.05]);
  return list;
}

/** A hammer whose head is at `p`, its shaft running `along`. */
function hammer(p: Point, along: Point, across: Point, long: number, size: number): List {
  const [d, c] = [at(...along).normalize(), at(...across).normalize()];
  const h = at(...p);
  return [
    ["dryWood", tint(rod(h.clone().addScaledVector(d, -size * 0.5), h.clone().addScaledVector(d, long), 0.013, 6, 0.016), 1.1)],
    ["iron", tint(board(h.clone().addScaledVector(c, -size * 1.5), h.clone().addScaledVector(c, size * 1.5), size, size, d), 1.1 + 0.5 * hash3(...p))],
  ];
}

const LANTERN: Point = [0.42, 1.62, IZ - 0.14];
/** A shelf on the window wall, a thick board on two slanting sticks, with odds and ends on it, and a rail of hammers under it. */
function shelf(): List {
  const z = IZ;
  const list: List = [];
  list.push(["dryWood", bar([-2.05, 1.56, z - 0.27], [-0.25, 1.6, z + 0.03], 0.9)]);
  for (const x of [-1.85, -0.45]) list.push(["dryWood", pole(at(x, 1.2, z - 0.0), at(x, 1.57, z - 0.22), 0.022)]);
  list.push(["dryWood", bar([-0.72, 1.6, z - 0.24], [-0.4, 1.76, z - 0.04], 0.75)], ["dryWood", tint(rod(at(-1.62, 1.6, z - 0.13), at(-1.62, 1.82, z - 0.13), 0.09, 9, 0.075), 0.85)]);
  for (let i = 0; i < 7; i++) list.push(["iron", tint(rod(at(-1.45 + i * 0.09, 1.612 + 0.012 * (i % 2), z - 0.24), at(-1.38 + i * 0.085, 1.615 + 0.012 * (i % 2), z - 0.03), 0.011, 5), 0.8 + 0.5 * hash3(i, 2, 7))]);
  // A rail with hammers and chisels hung by their heads.
  list.push(["dryWood", bar([-1.7, 1.24, z - 0.05], [-0.5, 1.3, z + 0.03], 0.8)]);
  for (const [i, x] of [-1.52, -1.3, -1.08, -0.86, -0.66].entries()) list.push(...hammer([x, 1.33 + 0.01 * (i % 2), z - 0.085], [0.05 * (i - 2) * 0.3, -1, 0.02], [0, 0, 1], 0.32 + 0.05 * (i % 3), 0.042 + 0.008 * (i % 3)));
  return list;
}

/** What is fixed to the window wall: the frame, the shelf, horseshoes and the lantern. */
function windowWall(): List {
  const z = IZ;
  const list: List = [...under(1), ...windowFrame(), ...shelf()];
  // Horseshoes on nails, beside the window and over it.
  for (const [i, x] of [0.0, 0.17, 0.72, 0.89].entries()) list.push(["iron", horseshoe([x, 2.06 - 0.03 * (i % 2), z - 0.012], [0, 0, -1], 0.08 * (i - 1.5))]);
  list.push(...lantern(LANTERN));
  return list;
}

/** A tin lantern with a lit glass, on a peg in the wall behind it. */
function lantern([x, y, z]: Point): List {
  const iron = [rod(at(x, y - 0.13, z), at(x, y - 0.1, z), 0.06, 8), rod(at(x, y + 0.06, z), at(x, y + 0.13, z), 0.062, 8, 0.022), ring([x, y + 0.17, z], 0.04, 0.005, [1, 0, 0], 2 * Math.PI, 0, 8)];
  for (let i = 0; i < 4; i++) iron.push(rod(at(x + 0.052 * Math.cos(i * 1.571 + 0.78), y - 0.1, z + 0.052 * Math.sin(i * 1.571 + 0.78)), at(x + 0.052 * Math.cos(i * 1.571 + 0.78), y + 0.06, z + 0.052 * Math.sin(i * 1.571 + 0.78)), 0.006, 4));
  return [...iron.map((g): List[number] => ["iron", g]), ["lantern", rod(at(x, y - 0.1, z), at(x, y + 0.06, z), 0.04, 8)], ["dryWood", pole(at(x, y + 0.18, z + 0.2), at(x, y + 0.215, z - 0.04), 0.014)]];
}

/** The door's posts, lintel and sill. */
function doorWall(base = BASE): List {
  const list: List = [...underEnd(1, base)];
  const [x0, x1] = [HX - R + 0.01, HX + R + 0.03];
  for (const [a, b] of [[OPEN.from - 0.02, DOOR.from], [DOOR.to, OPEN.to + 0.02]] as const) list.push(["boards", bar([x0, 0.02, a], [x1, OPEN.top + 0.01, b], 0.8)]);
  list.push(["boardsZ", bar([x0 + 0.005, DOOR.top, DOOR.from], [x1 - 0.005, OPEN.top + 0.01, DOOR.to], 0.8)], ["boardsZ", bar([x0 - 0.01, -0.05, DOOR.from], [x1 + 0.02, DOOR.bottom, DOOR.to], 0.75)]);
  // Strips the shut leaves lie against, outside, so that no light comes round them.
  const stop: [number, number] = [HX + 0.045, x1 - 0.01];
  list.push(["boardsZ", bar([stop[0], DOOR.top - 0.07, DOOR.from], [stop[1], DOOR.top + 0.01, DOOR.to], 0.75)]);
  for (const s of [-1, 1]) list.push(["boards", bar([stop[0], DOOR.bottom, s * (DOOR.to - 0.045)], [stop[1], DOOR.top - 0.07, s * DOOR.to], 0.75)]);
  return list;
}

/** A cart wheel, its hub at `c`, standing across `normal`. */
function wheel(c: Point, r: number, normal: Point, tone = 1): List {
  const n = at(...normal).normalize();
  const u = Math.abs(n.y) > 0.9 ? at(1, 0, 0) : at(0, 1, 0).cross(n).normalize();
  const w = n.clone().cross(u);
  const spot = (a: number, d: number) => at(...c).addScaledVector(u, Math.cos(a) * d).addScaledVector(w, Math.sin(a) * d);
  const list: List = [["iron", tint(ring(c, r, 0.018, normal, 2 * Math.PI, 0, 22), 1)], ["dryWood", tint(ring(c, r - 0.045, 0.036, normal, 2 * Math.PI, 0, 22), 0.85 * tone)]];
  list.push(["dryWood", tint(rod(at(...c).addScaledVector(n, -0.09), at(...c).addScaledVector(n, 0.11), 0.075, 10, 0.06), 0.8 * tone)]);
  for (let i = 0; i < 10; i++) list.push(["dryWood", tint(rod(spot((i / 10) * 2 * Math.PI + 0.2, 0.05), spot((i / 10) * 2 * Math.PI + 0.2, r - 0.05), 0.018, 5), (0.85 + 0.25 * hash3(i, r, 3)) * tone)]);
  return list;
}

/** Outside the wall by the forge: a wheel and two iron tyres waiting for the smith, as in 2007. */
function wheels(): List {
  const z = -HZ - R;
  const lean = (r: number): { c: Point; n: Point } => ({ c: [0, r * 0.97 + 0.01, z - 0.08 - r * 0.16], n: [0, 0.17, -1] });
  const [a, b, c] = [lean(0.46), lean(0.5), lean(0.36)];
  return [...wheel([1.75, a.c[1], a.c[2] - 0.06], 0.46, a.n, 0.95), ["iron", tint(ring([1.02, b.c[1], b.c[2]], 0.5, 0.014, b.n, 2 * Math.PI, 0, 24), 1.1)], ["iron", tint(ring([0.05, c.c[1], c.c[2]], 0.36, 0.014, c.n, 2 * Math.PI, 0, 22), 1.4)]];
}
const rightWall = (): List => [...under(-1), ...wheels()];

// The floor.

/** Stamped earth in one skin, black round the forge and the anvil, paler where it is trodden from the door. */
function ground(more = 0, anvil: { x: number; z: number } = ANVIL): List {
  const [x0, x1, z0, z1] = [-IX - 0.05 - more, HX - R + 0.02 + more, -IZ - 0.05, IZ + 0.05];
  const [nx, nz] = [Math.round((30 * (HX + more)) / HX), 20];
  const points: Point[] = [];
  const col: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz];
      points.push([x, FLOOR + 0.016 * (hash3(i, j, 3) - 0.75), z]);
      const near = Math.max(0, 1 - Math.hypot(x + more + 1.2, (z + 0.85) * 0.9) / 2.3);
      const trodden = Math.max(0, 1 - Math.abs(z) / 1.1) * Math.max(0, Math.min(1, (x - more + 0.6) / 2.2));
      const t = 0.72 + 0.3 * trodden - 0.4 * near + 0.14 * (hash3(j, i, 8) - 0.5);
      col.push(t * (1 - 0.04 * near), t * (1 - 0.02 * near), t * (1 + 0.1 * near));
      const k = i * (nz + 1) + j;
      if (i < nx && j < nz) index.push(k, k + 1, k + nz + 2, k, k + nz + 2, k + nz + 1);
    }
  const skin = new BufferGeometry();
  skin.setAttribute("position", new Float32BufferAttribute(points.flat(), 3));
  skin.setAttribute("color", new Float32BufferAttribute(col, 3));
  skin.setIndex(index);
  skin.computeVertexNormals();
  const list: List = [["earth", skin]];
  // Scale off the hot iron round the anvil, and crumbs of coal between the box and the hearth.
  const flecks = (count: number, c: readonly [number, number], spread: number, surface: SurfaceName, size: number, seed: number) => {
    for (let i = 0; i < count; i++) {
      const [a, d] = [hash3(i, seed, 1) * 2 * Math.PI, Math.sqrt(hash3(i, seed, 2)) * spread];
      const [x, z] = [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d];
      if (Math.abs(x) > IX + more - 0.1 || Math.abs(z) > IZ - 0.06 || (x + more < HEARTH.x1 + 0.03 && z < SCREEN.z1)) continue;
      const s = size * (0.5 + hash3(i, seed, 3));
      if (surface === "soot") list.push([surface, lump([x, FLOOR + s * 0.25, z], s, 1.2 + 1.4 * hash3(i, seed, 5), i + seed, 0.7)]);
      else {
        const p = (k: number): Point => [x + Math.cos(a + k * 2.1) * s, FLOOR + 0.006 + 0.004 * k, z + Math.sin(a + k * 2.1) * s];
        list.push([surface, tint(polygons([facing([p(0), p(1), p(2)], [x, -5, z])]), 0.9 + 1.5 * hash3(i, seed, 4))]);
      }
    }
  };
  flecks(130, [anvil.x, anvil.z], 0.85, "iron", 0.018, 3);
  flecks(46, [-1.05 - more, -1.2], 0.62, "soot", 0.026, 5);
  flecks(20, [-1.35 - more, -0.7], 0.5, "soot", 0.02, 7);
  // Flat stones before the door.
  for (const [i, [x, z, w, d]] of ([[3.3, -0.72, 0.62, 0.7], [3.28, 0.04, 0.55, 0.66], [3.92, -0.4, 0.5, 0.62], [3.9, 0.3, 0.62, 0.5], [4.5, -0.05, 0.46, 0.56], [4.48, -0.75, 0.42, 0.44]] as const).entries())
    list.push(["granite", blockStone([x + more, -0.12, z], [x + more + w, 0.022 + 0.012 * hash3(i, 1, 1), z + d], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 5.1, 0.12)]);
  return list;
}

// The forge.

const RECESS: BrickOpening = { from: -1.55, to: -0.82, bottom: FLOOR, foot: 0.36, crown: 0.52, slim: true };
/** The forge, its hood up to a `ceiling`. */
function forge(ceiling: number = CEILING): List {
  const list: List = [];
  const { x0, x1, z0, z1, top: high } = HEARTH;
  const wide = SCREEN.z1;
  const front: WallFrame = (u, y, w) => [x1 + w, y, u];
  const right: WallFrame = (u, y, w) => [u, y, z0 - w];
  const left: WallFrame = (u, y, w) => [u, y, SCREEN.z1 + w];
  // The hearth: a block with an arched hollow for ash and coal in its front.
  const hollow = { from: RECESS.from, to: RECESS.to, bottom: FLOOR - 0.06, top: arch(RECESS.from, RECESS.to, RECESS.foot, RECESS.crown), pieces: 6 };
  list.push(["mortar", tint(mortarWall(front, z0, wide, FLOOR - 0.06, high, 0.5, [hollow]), 0.7)]);
  list.push(["mortar", tint(box({ min: [x0, 0, z0], max: [x1 - 0.5, high, wide] }), 0.7)]);
  list.push(["soot", box({ min: [x1 - 0.52, FLOOR, RECESS.from], max: [x1 - 0.49, 0.53, RECESS.to] })]);
  list.push(["brick", merged(brickSurround(front, { ...RECESS, deep: 0.3, proud: 0.012 }, 17).map((g) => warmed(g, 0.8)))]);
  const off = offOpening(RECESS);
  const smoke = (_: number, y: number) => 0.12 + 0.4 * Math.max(0, (y - 0.45) / 0.35);
  list.push(["brick", bricks(front, { from: () => z0, to: () => wide, bottom: FLOOR, top: high - 0.06, free: off, soot: smoke }, 31)]);
  list.push(["brick", bricks(right, { from: () => x0, to: () => x1, bottom: FLOOR, top: high - 0.06, soot: smoke }, 47)]);
  // An iron band round its edge keeps the coals in.
  list.push(["iron", bar([x1 - 0.01, high - 0.065, z0 - 0.022], [x1 + 0.024, high + 0.045, wide + 0.012], 1)], ["iron", bar([x0, high - 0.065, z0 - 0.024], [x1 - 0.01, high + 0.045, z0 + 0.008], 1)]);
  list.push(["soot", tint(box({ min: [x0, high - 0.02, z0], max: [x1, high + 0.004, z1] }), 1.5)]);

  // The screen between the fire and the bellows, and the wall behind the fire, both up to the hood.
  const foot = HOOD.foot;
  list.push(["mortar", tint(box({ min: [x0, high, SCREEN.z0], max: [x1, foot + 0.01, SCREEN.z1] }), 0.6)], ["mortar", tint(box({ min: [x0, high, z0], max: [x0 + 0.17, foot + 0.01, SCREEN.z0] }), 0.4)]);
  const black = (x: number, y: number) => Math.min(1, 1.15 - 0.55 * Math.hypot(x - FIRE.x, y - 1.5));
  list.push(["brick", bricks((u, y, w) => [u, y, SCREEN.z0 - w], { from: () => x0 + 0.17, to: () => x1, bottom: high, top: foot, soot: black }, 53)]);
  list.push(["brick", bricks((u, y, w) => [x0 + 0.17 + w, y, u], { from: () => z0, to: () => SCREEN.z0, bottom: high, top: foot, soot: (u, y) => black(FIRE.x + (u - FIRE.z), y) }, 59)]);
  list.push(["brick", bricks((u, y, w) => [x1 + w, y, u], { from: () => SCREEN.z0, to: () => SCREEN.z1, bottom: high + 0.05, top: foot, soot: () => 0.25 }, 61)]);
  list.push(["brick", bricks(left, { from: () => x0, to: () => x1, bottom: FLOOR, top: foot, soot: (_, y) => 0.15 + 0.15 * y }, 67)]);

  // The hood: brick on an iron frame, narrower towards the chimney, black inside.
  const [lx0, lx1, lz0, lz1] = HOOD.low;
  const [hx0, hx1, hz0, hz1] = HOOD.high;
  const [y0, y1] = [foot + 0.07, ceiling + 0.02];
  const t = (y: number) => (y - y0) / (y1 - y0);
  const mix = (a: number, b: number) => (y: number) => a + (b - a) * t(y);
  const ringAt = (y: number, inset: number): Point[] => [[mix(lx0, hx0)(y) + inset * 0.6, y, mix(lz1, hz1)(y) - inset], [mix(lx1, hx1)(y) - inset, y, mix(lz1, hz1)(y) - inset], [mix(lx1, hx1)(y) - inset, y, mix(lz0, hz0)(y) + inset], [mix(lx0, hx0)(y) + inset * 0.6, y, mix(lz0, hz0)(y) + inset]];
  const shell = (inset: number, inside: boolean, tone: number) => {
    const [a, b] = [ringAt(y0, inset), ringAt(y1, inset)];
    const c: Point = [-2.4, 2, -1.1];
    return tint(polygons([0, 1, 2, 3].map((i) => { const q = facing([a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!], c); return inside ? q.reverse() : q; })), tone);
  };
  list.push(["mortar", shell(0, false, 0.85)], ["soot", shell(0.1, true, 1)]);
  // Its rim over the ceiling's line, seen when the roof is away, and the black flue.
  const rim = ringAt(y1, 0);
  const hole = ringAt(y1, 0.1);
  list.push(["mortar", tint(polygons([0, 1, 2, 3].map((i) => facing([rim[i]!, rim[(i + 1) % 4]!, hole[(i + 1) % 4]!, hole[i]!], [-2.4, 0, -1.1]))), 0.6)]);
  list.push(["soot", polygons([facing(ringAt(y1 - 0.12, 0.1), [-2.4, 0, -1.1])])]);
  const dim = (_: number, y: number) => 0.42 - 0.3 * t(y);
  list.push(["brick", bricks((u, y, w) => [mix(lx1, hx1)(y) + w, y, u], { from: mix(lz0, hz0), to: mix(lz1, hz1), bottom: y0, top: y1, soot: dim }, 71)]);
  list.push(["brick", bricks((u, y, w) => [u, y, mix(lz1, hz1)(y) + w], { from: mix(lx0, hx0), to: mix(lx1, hx1), bottom: y0, top: y1, soot: dim }, 73)]);
  list.push(["brick", bricks((u, y, w) => [u, y, mix(lz0, hz0)(y) - w], { from: mix(lx0, hx0), to: mix(lx1, hx1), bottom: y0, top: y1, soot: dim }, 79)]);
  for (const [p, q] of [[[lx1 - 0.05, lz0 - 0.02], [lx1 + 0.025, lz1 + 0.02]], [[lx0, lz1 - 0.05], [lx1 - 0.05, lz1 + 0.02]], [[lx0, lz0 - 0.02], [lx1 - 0.05, lz0 + 0.05]]] as const) list.push(["iron", bar([p[0], foot, p[1]], [q[0], foot + 0.07, q[1]], 1.1)]);
  // The post that carries its free corner.
  list.push(["iron", tint(rod(at(x1 - 0.05, high, z0 + 0.05), at(x1 - 0.05, foot + 0.02, z0 + 0.05), 0.019, 8), 1.1)]);

  // Tongs on an iron rod under the hood's edge, before the screen, as in the Sepa smithy.
  const rod0 = { x: x1 + 0.055, y: 1.6 } as const;
  list.push(["iron", tint(rod(at(rod0.x, rod0.y, -0.8), at(rod0.x, rod0.y, SCREEN.z1 + 0.01), 0.009, 6), 1.2)]);
  for (const z of [-0.78, SCREEN.z1 - 0.01]) list.push(["iron", rod(at(rod0.x, rod0.y, z), at(rod0.x, foot + 0.01, z), 0.007, 5)]);
  for (const [i, z] of [-0.68, -0.55, -0.42, -0.29].entries()) list.push(...tongs([rod0.x + 0.02, rod0.y + 0.01, z], 0.42 + 0.1 * hash3(i, 1, 4), i));

  // The nozzle's stone in the screen, and the fire: coals heaped round embers, with low flames.
  list.push(["granite", blockStone([FIRE.x - 0.14, high, SCREEN.z0 - 0.1], [FIRE.x + 0.14, high + 0.2, SCREEN.z0 + 0.02], [[0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]], 5)], ["iron", rod(at(FIRE.x, high + 0.1, SCREEN.z0 - 0.09), at(FIRE.x, high + 0.075, SCREEN.z0 - 0.24), 0.036, 8, 0.028)]);
  const heap = (x: number, z: number) => 0.17 * Math.exp(-(((x - FIRE.x) / 0.36) ** 2) - ((z - FIRE.z) / 0.42) ** 2) + 0.015;
  for (let i = 0; i < 190; i++) {
    const [x, z] = [x0 + 0.24 + (x1 - x0 - 0.3) * hash3(i, 5, 1), z0 + 0.05 + (z1 - z0 - 0.12) * hash3(i, 5, 2)];
    const d = Math.hypot((x - FIRE.x) / 1.05, z - FIRE.z);
    if (d < 0.17 || (d > 0.42 && hash3(i, 5, 3) > 0.62)) continue;
    list.push(["soot", lump([x, high + heap(x, z), z], 0.026 + 0.022 * hash3(i, 5, 4), 1.1 + 1.6 * hash3(i, 5, 6), i)]);
  }
  for (let i = 0; i < 46; i++) {
    const [a, d] = [i * 2.4, 0.21 * Math.sqrt(i / 46)];
    const [x, z] = [FIRE.x + Math.cos(a) * d * 1.05, FIRE.z + Math.sin(a) * d];
    list.push(["embers", lump([x, high + heap(x, z) - 0.012 + 0.012 * hash3(i, 6, 1), z], 0.034, 0.45 + 0.75 * hash3(i, 6, 2) * (1.2 - d * 3), i + 300)]);
  }
  for (const [i, [x, z, h]] of ([[0.02, 0.01, 0.17], [-0.07, 0.06, 0.12], [0.08, -0.05, 0.13], [-0.02, -0.09, 0.09], [0.06, 0.09, 0.08]] as const).entries())
    list.push([i % 2 ? "embers" : "flame", tint(rod(at(FIRE.x + x, high + 0.15, FIRE.z + z), at(FIRE.x + x + 0.02 * (i - 2), high + 0.17 + h, FIRE.z + z - 0.015 * (i - 2)), 0.026, 5, 0.002), 0.95)]);
  // A bar in the fire, red at its end, with the tongs that hold it lying over the edge.
  const [near, far] = [at(FIRE.x + 0.62, high + 0.09, FIRE.z - 0.2), at(FIRE.x + 0.06, high + 0.16, FIRE.z - 0.03)];
  const part = (k: number) => near.clone().lerp(far, k);
  list.push(["iron", tint(rod(part(0), part(0.62), 0.012, 6), 1)], ["embers", rod(part(0.62), part(1), 0.0125, 6)]);
  // Ash and spare coal in the hollow.
  for (let i = 0; i < 30; i++) list.push(["soot", lump([x1 - 0.12 - 0.3 * hash3(i, 7, 1), FLOOR + 0.02 + 0.1 * hash3(i, 7, 2) * hash3(i, 7, 5), -1.45 + 0.52 * hash3(i, 7, 3)], 0.035, 1.3 + 2.6 * hash3(i, 7, 4), i + 500)]);
  return list;
}
/** The same red as this building's other bricks, on bricks from ./stonework.ts. */
function warmed(g: BufferGeometry, by: number): BufferGeometry {
  const c = g.getAttribute("color");
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 1.7 * by, c.getY(i) * 1.05 * by, c.getZ(i) * 0.86 * by);
  return g;
}

// The bellows, their frame and pole.

const BELLOWS = { x: -2.36, nose: SCREEN.z1 + 0.16, tail: 1.32, half: 0.4, y: 0.88 } as const;
/** Half the bellows' width at a share of the way from the nose to the tail: a pear, blunt behind. */
const pear = (t: number) => BELLOWS.half * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.68) / 0.32) ** 2.6)) * (0.2 + 0.8 * Math.sin(Math.min(1, t / 0.68) * (Math.PI / 2)) ** 1.3);
function outline(): [number, number][] {
  const ts = [0, 0.12, 0.26, 0.4, 0.54, 0.68, 0.8, 0.89, 0.955, 0.99];
  const side = (s: 1 | -1) => ts.map((t): [number, number] => [BELLOWS.x + s * pear(t), BELLOWS.nose + (BELLOWS.tail - BELLOWS.nose) * t]);
  return [...side(1), ...side(-1).reverse()];
}
const POSTS = { z: 0.62, x: [-2.84, -1.86], high: 1.78 } as const;
const HANDLE = { pivot: at(-2.2, 1.86, POSTS.z), end: at(-1.42, 1.5, -0.12) } as const;
function bellows(): List {
  const list: List = [];
  const rim = outline();
  const share = (z: number) => (z - BELLOWS.nose) / (BELLOWS.tail - BELLOWS.nose);
  // Three boards: the middle one lies level, the others open towards the tail.
  const levels = { low: (z: number) => BELLOWS.y - 0.05 - 0.27 * share(z), mid: () => BELLOWS.y, high: (z: number) => BELLOWS.y + 0.06 + 0.3 * share(z) };
  const slab = (y: (z: number) => number, tone: number) => {
    const [up, down] = [rim.map(([x, z]): Point => [x, y(z) + 0.016, z]), rim.map(([x, z]): Point => [x, y(z) - 0.016, z])];
    const c: Point = [BELLOWS.x, y(0.7), 0.7];
    list.push(["dryWood", tint(polygons([facing(up, [c[0], -9, c[2]]), facing(down, [c[0], 9, c[2]]), ...rim.map((_, i) => { const j = (i + 1) % rim.length; return facing([down[i]!, down[j]!, up[j]!, up[i]!], c); })]), tone)]);
  };
  slab(levels.low, 0.6);
  slab(levels.mid, 0.72);
  slab(levels.high, 0.7);
  // Leather in folds between them, nailed to the boards' edges.
  for (const [a, b, folds] of [[levels.low, levels.mid, 3], [levels.mid, levels.high, 3]] as const) {
    const steps = folds * 2;
    const spot = (i: number, k: number): Point => {
      const [x, z] = rim[i % rim.length]!;
      const y = a(z) + ((b(z) - a(z)) * k) / steps;
      const inset = k % 2 ? 0.055 * Math.min(1, 0.25 + share(z)) : -0.004;
      const [dx, dz] = [x - BELLOWS.x, z - 0.72];
      const d = Math.hypot(dx, dz) || 1;
      return [x - (dx / d) * inset, y, z - (dz / d) * inset];
    };
    for (let k = 0; k < steps; k++) {
      const quads = rim.map((_, i) => facing([spot(i, k), spot(i + 1, k), spot(i + 1, k + 1), spot(i, k + 1)], [BELLOWS.x, spot(i, k)[1] + (k % 2 ? -0.02 : 0.02), 0.72]));
      list.push(["leather", tint(polygons(quads), k % 2 ? 1.12 : 0.82)]);
    }
    for (const [i, [x, z]] of rim.entries()) if (i % 2 === 0 && z > BELLOWS.nose + 0.1) list.push(["iron", tint(block([0.016, 0.016, 0.016], [x + Math.sign(x - BELLOWS.x) * 0.006, b(z), z]), 1.6)]);
  }
  // Battens over the top board, and a stone to weigh it down.
  for (const t of [0.36, 0.76]) {
    const z = BELLOWS.nose + (BELLOWS.tail - BELLOWS.nose) * t;
    list.push(["dryWood", bar([BELLOWS.x - pear(t) + 0.03, levels.high(z) + 0.01, z - 0.035], [BELLOWS.x + pear(t) - 0.03, levels.high(z) + 0.05, z + 0.035], 0.95)]);
  }
  const s = BELLOWS.nose + (BELLOWS.tail - BELLOWS.nose) * 0.58;
  list.push(["granite", blockStone([BELLOWS.x - 0.13, levels.high(s) + 0.0, s - 0.1], [BELLOWS.x + 0.1, levels.high(s) + 0.13, s + 0.1], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], 12, 0.2)]);
  // The snout, into the screen.
  list.push(["iron", tint(rod(at(BELLOWS.x, BELLOWS.y, BELLOWS.nose + 0.06), at(BELLOWS.x + 0.1, BELLOWS.y, SCREEN.z1 - 0.02), 0.075, 9, 0.04), 1)]);

  // Its frame: two posts with a beam over them, and two bars the middle board rests on.
  const [a, b] = POSTS.x;
  for (const x of [a, b]) list.push(["dryWood", pole(at(x, FLOOR - 0.03, POSTS.z), at(x, POSTS.high, POSTS.z), 0.055, 0.85, 8)]);
  list.push(["dryWood", pole(at(a - 0.05, POSTS.high, POSTS.z), at(b + 0.14, POSTS.high, POSTS.z), 0.045, 0.95, 8)]);
  for (const z of [POSTS.z - 0.08, POSTS.z + 0.08]) list.push(["dryWood", pole(at(a - 0.04, BELLOWS.y - 0.046, z), at(b + 0.04, BELLOWS.y - 0.046, z), 0.026, 0.9)]);
  // The pole: pulled down by the fire, it lifts the lower board by a rope at the tail.
  const way = HANDLE.pivot.clone().sub(HANDLE.end).normalize();
  const tail = HANDLE.pivot.clone().addScaledVector(way, 0.94);
  list.push(["dryWood", tint(rod(HANDLE.end, tail, 0.021, 8, 0.032), 1.35)]);
  const low = at(BELLOWS.x - 0.12, levels.low(BELLOWS.tail) - 0.0, BELLOWS.tail + 0.03);
  list.push(["sacking", rod(tail.clone().addScaledVector(way, -0.05), low, 0.009, 5)], ["sacking", rod(tail.clone().addScaledVector(way, -0.08).add(at(0, 0.034, 0)), tail.clone().addScaledVector(way, -0.02).add(at(0, 0.034, 0)), 0.014, 5)], ["iron", ring([low.x, low.y - 0.0, low.z], 0.025, 0.006, [1, 0, 0], 2 * Math.PI, 0, 8)]);

  return list;
}

/** Tongs hung over a rod by their jaws, their two long handles down. */
function tongs([x, y, z]: Point, long: number, seed: number): List {
  const open = 0.028 + 0.02 * hash3(seed, 2, 2);
  const tone = 0.95 + 0.8 * hash3(seed, 3, 3);
  const list: BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const joint = at(x, y - 0.1, z);
    list.push(rod(at(x, y - 0.02, z - s * 0.03), joint, 0.01, 5, 0.012), rod(at(x - 0.05, y + 0.012, z - s * 0.026), at(x, y - 0.015, z - s * 0.03), 0.009, 5), rod(joint, at(x + 0.012, y - 0.1 - long, z + s * open), 0.0095, 5, 0.007));
  }
  list.push(rod(at(x - 0.016, y - 0.1, z), at(x + 0.018, y - 0.1, z), 0.016, 7));
  return [["iron", tint(merged(list), tone)]];
}

// The anvil, the trough and the workbench.

const ANVIL = { x: -0.42, z: -0.74, stump: 0.5, high: 0.8 } as const;
function anvil(): List {
  const { x, z } = ANVIL;
  const list: List = [];
  // The stump: a section of a trunk, its bark gone, wider at the root.
  const y = FLOOR + ANVIL.stump - 0.06;
  const trunk = new CylinderGeometry(0.25, 0.29, y - FLOOR + 0.03, 14, 3);
  const p = trunk.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.035 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 3);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  trunk.deleteAttribute("uv");
  list.push(["dryWood", tint(trunk.translate(x, (y + FLOOR - 0.03) / 2, z), 0.92)]);
  list.push(["iron", tint(rod(at(x, y - 0.1, z), at(x, y - 0.06, z), 0.272, 14, 0.27), 1)]);
  // The anvil: foot, waist and body, its horn towards the door and its worn face bright.
  const top = ANVIL.high;
  const rect = (hx: number, hz: number, dx = 0): Rect => [x + dx - hx, x + dx + hx, z - hz, z + hz];
  list.push(["iron", wedge(rect(0.15, 0.1), y, rect(0.14, 0.09), y + 0.05, 0.9)], ["iron", wedge(rect(0.14, 0.09), y + 0.05, rect(0.075, 0.05), y + 0.12, 0.85)]);
  list.push(["iron", wedge(rect(0.075, 0.05), y + 0.12, rect(0.19, 0.058, -0.03), top - 0.1, 0.85)], ["iron", wedge(rect(0.19, 0.058, -0.03), top - 0.1, rect(0.2, 0.06, -0.03), top - 0.012, 1.05)]);
  list.push(["iron", wedge(rect(0.2, 0.06, -0.03), top - 0.012, rect(0.198, 0.058, -0.03), top, 2.1)]);
  list.push(["iron", tint(rod(at(x + 0.16, top - 0.058, z), at(x + 0.4, top - 0.022, z), 0.052, 10, 0.008), 1.35)]);
  // A shoe half made on it and the hammer beside, and a sledge against the stump.
  list.push(["iron", tint(ring([x + 0.02, top + 0.012, z], 0.055, 0.0105, [0, 1, 0], 1.5 * Math.PI, 0.6, 9), 1.5)]);
  list.push(...hammer([x - 0.16, top + 0.024, z - 0.02], [-0.2, 0.02, 1], [1, 0, 0.2], 0.3, 0.046));
  list.push(...hammer([x + 0.36, FLOOR + 0.045, z + 0.17], [-0.12, 1, -0.17], [0.7, 0, 0.7], 0.66, 0.078));
  return list;
}

const TROUGH = { x0: -1.52, x1: -1.1, z0: 0.26, z1: 1.16, high: 0.4 } as const;
/** The trough, hewn from a thick log, with water to cool the iron. */
function trough(): List {
  const { x0, x1, z0, z1, high } = TROUGH;
  const y = FLOOR + high;
  const n = 7;
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  // Its round underside, from rim to rim.
  const side = (i: number, z: number, k = 1): Point => { const a = Math.PI * (1 + i / n); return [mid + Math.cos(a) * half * k, Math.max(FLOOR - 0.005, y + Math.sin(a) * high * 1.12 * k), z]; };
  const c: Point = [mid, y, (z0 + z1) / 2];
  const outer = Array.from({ length: n }, (_, i) => facing([side(i, z0), side(i + 1, z0), side(i + 1, z1), side(i, z1)], c));
  const inner = Array.from({ length: n }, (_, i) => facing([side(i, z0 + 0.09, 0.8), side(i + 1, z0 + 0.09, 0.8), side(i + 1, z1 - 0.09, 0.8), side(i, z1 - 0.09, 0.8)], c).reverse());
  const cap = (z: number) => facing(Array.from({ length: n + 1 }, (_, i) => side(i, z)), c);
  const lip = [[mid - half, mid - half * 0.8, z0, z1], [mid + half * 0.8, mid + half, z0, z1], [mid - half * 0.8, mid + half * 0.8, z0, z0 + 0.09], [mid - half * 0.8, mid + half * 0.8, z1 - 0.09, z1]].map(([a, b, d, e]): Point[] => facing([[a!, y, d!], [b!, y, d!], [b!, y, e!], [a!, y, e!]], [mid, 0, 0.7]));
  return [
    ["dryWood", tint(polygons(outer), 0.62)],
    ["dryWood", tint(polygons([...inner, ...lip, cap(z0), cap(z1)]), 0.85)],
    ["dark", polygons([facing([[mid - half * 0.79, y - 0.07, z0 + 0.09], [mid + half * 0.79, y - 0.07, z0 + 0.09], [mid + half * 0.79, y - 0.07, z1 - 0.09], [mid - half * 0.79, y - 0.07, z1 - 0.09]], [mid, 0, 0.7])])],
  ];
}

const BENCH = { x0: 0.3, x1: 2.12, z0: 1.34, high: 0.8 } as const;
function bench(): List {
  const { x0, x1, z0, high } = BENCH;
  const [y, z1] = [FLOOR + high - 0.06, IZ - 0.02];
  const list: List = [];
  const deep = (z1 - z0) / 3;
  for (let i = 0; i < 3; i++) list.push(["wood", bar([x0 - 0.03 * (i % 2), y - 0.06, z0 + i * deep + 0.003], [x1 + 0.02 * (i % 2), y, z0 + (i + 1) * deep - 0.003], 0.8, 0.16)]);
  for (const x of [x0 + 0.14, x1 - 0.14]) {
    for (const z of [z0 + 0.08, z1 - 0.07]) list.push(["wood", bar([x - 0.05, FLOOR - 0.02, z - 0.05], [x + 0.05, y - 0.06, z + 0.05], 0.72)]);
    list.push(["wood", bar([x - 0.03, 0.26, z0 + 0.13], [x + 0.03, 0.34, z1 - 0.12], 0.7)]);
  }
  list.push(["wood", bar([x0 + 0.19, y - 0.18, z0 + 0.05], [x1 - 0.19, y - 0.06, z0 + 0.09], 0.72)]);
  // The leg vice at its front edge: two jaws, the screw with its bar, and a leg down to the floor.
  const [v, f] = [x0 + 0.34, z0];
  list.push(["iron", wedge([v - 0.035, v + 0.035, f - 0.03, f + 0.02], y - 0.3, [v - 0.065, v + 0.065, f - 0.035, f + 0.03], y + 0.1, 1.05)], ["iron", wedge([v - 0.03, v + 0.03, f - 0.1, f - 0.065], y - 0.4, [v - 0.065, v + 0.065, f - 0.105, f - 0.05], y + 0.1, 1.2)]);
  list.push(["iron", tint(rod(at(v, y - 0.08, f + 0.02), at(v, y - 0.08, f - 0.21), 0.022, 8), 1.2)], ["iron", tint(rod(at(v - 0.13, y - 0.12, f - 0.195), at(v + 0.13, y - 0.04, f - 0.195), 0.009, 6), 1.6)], ["iron", tint(rod(at(v, y - 0.3, f - 0.02), at(v, FLOOR, f - 0.03), 0.021, 6), 0.95)]);
  // What lies on it: files, a hammer, punches, shoes and a small box of nails.
  for (let i = 0; i < 5; i++) list.push(["iron", tint(board(at(1.05 + i * 0.075, y + 0.007, z0 + 0.1 + 0.03 * (i % 2)), at(1.09 + i * 0.07, y + 0.007, z0 + 0.36), 0.022, 0.012, at(0, 1, 0)), 1.1 + 0.7 * hash3(i, 8, 1))], ["dryWood", tint(rod(at(1.05 + i * 0.075, y + 0.012, z0 + 0.1 + 0.03 * (i % 2)), at(1.043 + i * 0.075, y + 0.014, z0 + 0.03 + 0.03 * (i % 2)), 0.012, 6), 1.3)]);
  list.push(...hammer([1.62, y + 0.024, z0 + 0.16], [0.9, 0, 0.3], [-0.3, 0, 0.9], 0.27, 0.046));
  for (const [i, [x, z]] of ([[0.9, 0.4], [0.86, 0.36], [0.94, 0.33]] as const).entries()) list.push(["iron", tint(ring([x, y + 0.012 + i * 0.02, z0 + z], 0.056, 0.0105, [0, 1, 0], 1.5 * Math.PI, i * 1.3, 9), 1.1 + 0.3 * i)]);
  list.push(...crate([1.72, 2.0], [z0 + 0.33, z0 + 0.52], y, 0.1), ["iron", tint(box({ min: [1.74, y + 0.05, z0 + 0.35], max: [1.98, y + 0.075, z0 + 0.5] }), 1.4)]);
  // Under it, a crate of old iron.
  list.push(...crate([1.0, 1.62], [z0 + 0.12, z0 + 0.46], FLOOR, 0.26));
  for (let i = 0; i < 14; i++) list.push(["iron", tint(rod(at(1.05 + 0.5 * hash3(i, 9, 1), FLOOR + 0.17 + 0.03 * hash3(i, 9, 2), z0 + 0.17 + 0.24 * hash3(i, 9, 3)), at(1.05 + 0.5 * hash3(i, 9, 4), FLOOR + 0.22 + 0.1 * hash3(i, 9, 5), z0 + 0.17 + 0.24 * hash3(i, 9, 6)), 0.012, 5), 0.8 + 0.9 * hash3(i, 9, 7))]);
  return list;
}

/** An open box of boards on the floor or a shelf. */
function crate([x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], y: number, high: number, tone = 0.8): List {
  const t = high > 0.15 ? 0.022 : 0.012;
  const rows = Math.max(1, Math.round(high / 0.17));
  const list: List = [["dryWood", bar([x0, y, z0], [x1, y + t, z1], tone * 0.7)]];
  for (let i = 0; i < rows; i++) {
    const [a, b] = [y + (high * i) / rows + 0.002, y + (high * (i + 1)) / rows - 0.002];
    list.push(["dryWood", bar([x0, a, z0], [x1, b, z0 + t], tone)], ["dryWood", bar([x0, a, z1 - t], [x1, b, z1], tone)], ["dryWood", bar([x0, a, z0 + t], [x0 + t, b, z1 - t], tone)], ["dryWood", bar([x1 - t, a, z0 + t], [x1, b, z1 - t], tone)]);
  }
  return list;
}

const COAL = { x: [-1.38, -0.42], z: [-IZ + 0.04, -1.3], high: 0.46 } as const;
/** The coal box in its place by the hearth, heaped, with a shovel in it. */
function coalBox(): List {
  const [x0, x1] = COAL.x;
  const [z0, z1] = COAL.z;
  const y = FLOOR + COAL.high;
  const list = crate(COAL.x, COAL.z, FLOOR, COAL.high, 0.72);
  for (const x of [x0 - 0.012, x1 - 0.05]) for (const z of [z0 - 0.0, z1 - 0.0]) list.push(["dryWood", bar([x, FLOOR, z - 0.02], [x + 0.062, y + 0.02, z + 0.02], 0.85)]);
  list.push(["soot", tint(box({ min: [x0 + 0.03, y - 0.12, z0 + 0.03], max: [x1 - 0.03, y - 0.07, z1 - 0.03] }), 1.2)]);
  for (let i = 0; i < 130; i++) {
    const [u, w] = [hash3(i, 11, 1), hash3(i, 11, 2)];
    const high = 0.15 * Math.sin(Math.PI * u) * Math.sin(Math.PI * w);
    list.push(["soot", lump([x0 + 0.05 + (x1 - x0 - 0.1) * u, y - 0.07 + high, z0 + 0.05 + (z1 - z0 - 0.1) * w], 0.03 + 0.026 * hash3(i, 11, 3), 1.1 + 1.9 * hash3(i, 11, 4), i + 700)]);
  }
  const [a, b] = [at(-0.86, y + 0.02, -1.62), at(-0.3, y + 0.62, -1.78)];
  list.push(["dryWood", tint(rod(a, b, 0.016, 7), 1.2)], ["iron", tint(board(a.clone().add(at(-0.2, -0.1, 0.05)), a.clone().add(at(0.02, 0.012, 0)), 0.19, 0.008, at(-0.4, 1, 0)), 1.3)]);
  return list;
}

const BARREL = { x: 0.52, z: -1.58, r: 0.25, high: 0.64 } as const;
/** A barrel with odd lengths of iron in it. */
function barrel(): List {
  const { x, z, r, high } = BARREL;
  const list: List = [];
  const staves = new LatheGeometry([[r * 0.86, 0], [r, high * 0.32], [r * 1.02, high * 0.55], [r * 0.9, high], [r * 0.82, high], [r * 0.9, high * 0.6], [r * 0.8, 0.12], [0, 0.12]].map(([a, b]) => new Vector2(a, b)), 16);
  list.push(["dryWood", tint(staves.translate(x, FLOOR, z), 0.82)]);
  for (const [h, k] of [[0.12, 0.925], [0.3, 1.0], [0.72, 0.99], [0.9, 0.94]] as const) list.push(["iron", tint(rod(at(x, FLOOR + high * h - 0.017, z), at(x, FLOOR + high * h + 0.017, z), r * k + 0.006, 16), 1)]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    list.push(["iron", tint(rod(at(x + 0.05 * Math.cos(a), FLOOR + 0.14, z + 0.05 * Math.sin(a)), at(x + 0.2 * Math.cos(a), FLOOR + 0.85 + 0.35 * hash3(i, 13, 1), z + 0.17 * Math.sin(a)), 0.008 + 0.006 * hash3(i, 13, 2), 5), 0.8 + 0.9 * hash3(i, 13, 3))]);
  }
  return list;
}
/** By the wall across from the bench: the barrel, a crate of old horseshoes and a chopping block to sit on. */
function stores(): List {
  const list = barrel();
  list.push(...crate([1.1, 1.72], [-IZ + 0.05, -1.46], FLOOR, 0.3, 0.88));
  list.push(["iron", tint(box({ min: [1.13, FLOOR + 0.12, -IZ + 0.08], max: [1.69, FLOOR + 0.16, -1.49] }), 0.55)]);
  for (let i = 0; i < 16; i++) list.push(["iron", tint(ring([1.2 + 0.42 * hash3(i, 14, 1), FLOOR + 0.19 + 0.07 * hash3(i, 14, 2), -IZ + 0.14 + 0.24 * hash3(i, 14, 3)], 0.06, 0.011, [hash3(i, 14, 4) - 0.5, 1, hash3(i, 14, 5) - 0.5], 1.5 * Math.PI, i * 1.7, 8), 0.9 + 1.1 * hash3(i, 14, 6))]);
  list.push(["dryWood", varied(rod(at(2.2, FLOOR - 0.02, -1.6), at(2.2, FLOOR + 0.4, -1.6), 0.2, 12, 0.19), [2.2, 1, 1])], ["dryWood", tint(rod(at(2.2, FLOOR + 0.399, -1.6), at(2.2, FLOOR + 0.405, -1.6), 0.185, 12), 1.35)]);
  return list;
}

/** Bars of iron on end in the corner behind the bellows. */
function bars(): List {
  const list: List = [];
  for (let i = 0; i < 13; i++) {
    const [z, long] = [1.5 + 0.34 * hash3(i, 15, 1), 1.3 + 0.75 * hash3(i, 15, 2)];
    const foot = -IX + 0.2 + 0.24 * hash3(i, 15, 3);
    list.push(["iron", tint(rod(at(foot, FLOOR, z), at(-IX + 0.03 + 0.04 * hash3(i, 15, 5), FLOOR + long, z + 0.1 * (hash3(i, 15, 4) - 0.6)), 0.008 + 0.007 * hash3(i, 15, 6), 5), 0.8 + 0.8 * hash3(i, 15, 7))]);
  }
  return list;
}
/** The same, with a wheel that waits for its tyre. */
const corner = (): List => [...bars(), ...wheel([-1.92, FLOOR + 0.45 + 0.01, IZ - 0.17], 0.45, [0, 0.2, -1])];

// Over the walls: the ceiling, the rafters' feet, the porch and the chimney.

const BEAMS = [-0.95, 1.15];
const BEAM = { r: 0.12, under: 0.11 } as const;
const beams = (xs: readonly number[] = BEAMS): List => xs.map((x) => ["logsZ", tint(rod(at(x, CEILING - BEAM.under, -HZ), at(x, CEILING - BEAM.under, HZ), BEAM.r, 10), 0.75)]);
function boarding(more = 0): List {
  const list: List = [];
  const hx = HX + more;
  const hood = HOOD.high[1] - more;
  const count = Math.round((27 * hx) / HX);
  const each = (2 * hx - 0.1) / count;
  // The boards lie along the room's width, black over the forge. Round the hood they stop short.
  for (let i = 0; i < count; i++) {
    const [a, b] = [-hx + 0.05 + i * each, -hx + 0.05 + (i + 1) * each];
    const cut = a < hood + 0.04;
    const z0 = cut ? HOOD.high[3] + 0.02 : -HZ + 0.06;
    const dark = 1 - 0.7 * sooted((a + b) / 2, CEILING, cut ? 0 : -0.5, more);
    list.push(["planksZ", bar([a + 0.003, CEILING, z0], [b - 0.003, CEILING + 0.028 + 0.004 * hash3(i, 1, 1), HZ - 0.06], 0.8 * dark, 0.14)]);
    if (cut) list.push(["planksZ", bar([a + 0.003, CEILING, -HZ + 0.06], [b - 0.003, CEILING + 0.03, HOOD.high[2] - 0.02], 0.3)]);
  }
  list.push(["planksZ", tint(box({ min: [hood + 0.04, CEILING + 0.026, -HZ + 0.08], max: [hx - 0.06, CEILING + 0.034, HZ - 0.08] }), 0.3)], ["planksZ", tint(box({ min: [-hx + 0.06, CEILING + 0.026, HOOD.high[3] + 0.03], max: [hood + 0.04, CEILING + 0.034, HZ - 0.08] }), 0.3)]);
  return list;
}
const ceiling = (): List => [...beams(), ...boarding()];

const STACK = { x0: -1.58, x1: -0.5, z0: -1.78, z1: -0.92, top: 4.42 } as const;
/** The iron plate over the chimney: how far over its top it lies, and how far past its sides it reaches. */
const LID = { gap: 0.145, past: 0.17 } as const;
/** The forge's smoke comes out on all sides under that plate. */
export const SMOKE: SmokeOutlet = { at: [(STACK.x0 + STACK.x1) / 2, STACK.top + LID.gap / 2, (STACK.z0 + STACK.z1) / 2], size: [STACK.x1 - STACK.x0, STACK.z1 - STACK.z0], cover: LID.past };
/** The roof's covering over its underside, about, where the chimney goes through. */
const COVER = 0.12;
const slopeAt = (z: number) => EAVE + PITCH * (DEPTH / 2 - Math.abs(z)) + COVER * Math.hypot(1, PITCH);
function chimney(): List {
  const { x0, x1, z0, z1, top: high } = STACK;
  const list: List = [["mortar", tint(box({ min: [x0, 2.5, z0], max: [x1, high, z1] }), 1.05)]];
  // Pairs of small holes near the top let the smoke out on every side.
  const vents = (a: number, b: number) => [0.3, 0.7].map((t) => a + (b - a) * t);
  const face = (frame: WallFrame, a: number, b: number, foot: number, seed: number) => {
    list.push(["brick", bricks(frame, { from: () => a, to: () => b, bottom: foot, top: high, soot: (_, y) => Math.max(0, (y - high + 0.4) / 0.9) }, seed)]);
    for (const v of vents(a, b)) {
      const q = [[v - 0.06, high - 0.235], [v + 0.06, high - 0.235], [v + 0.06, high - 0.105], [v - 0.06, high - 0.105]].map(([u, y]) => frame(u!, y!, 0.018));
      list.push(["soot", polygons([facing(q, frame(v, high, -0.5))])]);
    }
  };
  face((u, y, w) => [u, y, z0 - w], x0, x1, slopeAt(z0) - 0.12, 101);
  face((u, y, w) => [u, y, z1 + w], x0, x1, slopeAt(z1) - 0.12, 103);
  face((u, y, w) => [x1 + w, y, u], z0, z1, slopeAt(z0) - 0.12, 107);
  face((u, y, w) => [x0 - w, y, u], z0, z1, slopeAt(z0) - 0.12, 109);
  // Lime round its foot, down over the covering.
  const [y0, y1, m] = [slopeAt(z0), slopeAt(z1), 0.075];
  const skirt: Point[][] = [
    [[x0 - m, y0 - m * PITCH, z0 - m], [x1 + m, y0 - m * PITCH, z0 - m], [x1, y0 + 0.075, z0 - 0.012], [x0, y0 + 0.075, z0 - 0.012]],
    [[x0 - m, y1 + m * PITCH, z1 + m], [x1 + m, y1 + m * PITCH, z1 + m], [x1, y1 + 0.1, z1 + 0.012], [x0, y1 + 0.1, z1 + 0.012]],
    ...([[x0, -1], [x1, 1]] as const).map(([x, s]): Point[] => [[x + s * m, y0 - m * PITCH, z0 - m], [x + s * m, y1 + m * PITCH, z1 + m], [x + s * 0.012, y1 + 0.1, z1], [x + s * 0.012, y0 + 0.075, z0]]),
  ];
  list.push(["mortar", tint(polygons(skirt.map((q) => facing(q, [(x0 + x1) / 2, 2.4, (z0 + z1) / 2]))), 1.45)]);
  // An iron band, four short posts and a plate against rain and sparks.
  for (const [p, q] of [[[x0 - 0.02, z0 - 0.022], [x1 + 0.02, z0 - 0.004]], [[x0 - 0.02, z1 + 0.004], [x1 + 0.02, z1 + 0.022]], [[x0 - 0.022, z0], [x0 - 0.004, z1]], [[x1 + 0.004, z0], [x1 + 0.022, z1]]] as const) list.push(["iron", bar([p[0], high - 0.32, p[1]], [q[0], high - 0.275, q[1]], 0.9)]);
  for (const x of [x0 - 0.01, x1 + 0.01]) for (const z of [z0 - 0.01, z1 + 0.01]) list.push(["iron", bar([x - 0.017, high - 0.42, z - 0.017], [x + 0.017, high + 0.17, z + 0.017], 0.9)]);
  const lid: Rect = [x0 - LID.past, x1 + LID.past, z0 - LID.past, z1 + LID.past];
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  list.push(["iron", wedge(lid, high + 0.16, [mx - 0.12, mx + 0.12, mz - 0.05, mz + 0.05], high + 0.27, 0.85)], ["iron", wedge([lid[0], lid[1], lid[2], lid[3]], high + LID.gap, lid, high + 0.16, 0.75)]);
  return list;
}

/** The rafters' feet under the eaves, and the porch: a beam on the long walls' upper logs, and boards over it. */
function eaves(more = 0): List {
  const list: List = [];
  const under = 0.055;
  const hx = HX + more;
  const feet = Math.round(8 + (2 * more) / 0.93);
  // Along the sides and the back, each foot runs from the wall out to near the eave.
  const foot = (inner: Vector3, outer: Vector3) => list.push(["boards", tint(rod(inner, outer, 0.05, 7, 0.046), 0.8 + 0.3 * hash3(inner.x, inner.z, 2))]);
  const y = (d: number) => EAVE + PITCH * d - under * Math.hypot(1, PITCH);
  for (const s of [1, -1]) for (let i = 0; i < feet; i++) { const x = -2.75 - more + i * 0.93; foot(at(x, y(0.62), s * (DEPTH / 2 - 0.62)), at(x, y(0.07), s * (DEPTH / 2 - 0.07))); }
  for (let i = 0; i < 4; i++) { const z = -1.4 + i * 0.93; foot(at(-hx - REACH.side + 0.62, y(0.62), z), at(-hx - REACH.side + 0.07, y(0.07), z)); }
  for (let i = 0; i < 5; i++) { const z = -1.72 + i * 0.86; foot(at(hx + REACH.front - 0.75, y(0.75), z), at(hx + REACH.front - 0.07, y(0.07), z)); }
  const beam = hx + 0.78;
  list.push(["logsZ", tint(rod(at(beam, 2.4, -HZ - 0.22), at(beam, 2.4, HZ + 0.22), 0.105, 10), 0.85)]);
  const count = 17;
  const each = (2 * HZ - 0.24) / count;
  for (let i = 0; i < count; i++) {
    const z = -HZ + 0.12 + i * each;
    list.push(["boardsX", bar([hx + 0.05, 2.507, z + 0.003], [hx + 0.93, 2.53 + 0.004 * hash3(i, 2, 2), z + each - 0.003], 0.8, 0.16)]);
  }
  return list;
}

const furniture = (name: string, draw: () => List, boxes: PartBox[], hiddenFrom?: readonly string[]): BuildingPart => ({ name, draw: () => drawings(draw()), boxes, ...(hiddenFrom ? { hiddenFrom } : {}) });

const LEAF: DoorLook = { leaves: 2, colour: "#6f6655", board: 0.25, battens: [0.14, 0.5, 0.86], straps: [0.14, 0.84] };
const DAY = "#dfe6ee";
const GLOW = "#ff9448";

const about: WalkIn["about"] = {
  name: "Log smithy from Võrumaa",
  follows: "The outside is the smithy of the Sepa farm, from Kasaritsa on the edge of Võru town in Võrumaa, not from Setomaa. Its year isn't known. It was photographed there in 1988 and now stands in the Estonian Open Air Museum. The inside is laid out as the smithy of Mäenurme farm in Tõganitsa village, Setomaa, sketched with measures in 1957.",
  settings: ["yard", "village"],
  references: [
    { title: "Mõõga farm's smithy, front, EVM N 326:4", creator: "Mihkel Leetmaa, 1988, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2261305", took: "the hipped roof that comes down over the door's top, the double door between two thick posts, and the round log ends at both corners. The museum files this smithy under the name Mõõga." },
    { title: "Mõõga farm's smithy, right side, EVM N 326:6", creator: "Maker not stated, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2261307", took: "the right wall without a window, and the roof's far end, which slopes too." },
    { title: "Sepa talu sepikoda 2007", creator: "Charlie, 2007, Wikimedia Commons", licence: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Sepa_talu_sepikoda_2007.jpg", took: "how far the roof reaches out over the door, the upper logs that step out to carry it, the small gable at the ridge's end, the thick brick chimney with its iron lid and holes, the low stones under the logs, the wall without a window, and the wheel and tyres that lean on it." },
    { title: "Smithy, plan and sections, EVM EJ 118:7", creator: "Jüri Irik, 1995, Estonian Open Air Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/2307060", took: "the room's length and width, the walls' height, the roof's height and slope, the door's width and height, the place of the window, and the two beams. It shows the replacement built in Võru, whose gabled roof is not followed." },
    { title: "Smithy, four sides, EVM EJ 118:8", creator: "Jüri Irik, 1995, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2307061", took: "three upright boards and two iron straps on each leaf, and a window of six panes." },
    { title: "Smithy of Mäenurme farm, Tõganitsa, EVM EJV 1:1", creator: "Karl Tihase, 1957, Estonian Open Air Museum", licence: "Public domain", url: "https://www.muis.ee/museaalview/1713343", took: "the room's layout: the forge in the far right corner, 1.5 m wide and 0.8 m high, the bellows beside it along the back wall, the anvil on its stump before them, and the coal box by the right wall." },
    { title: "Tallinn Ethnografisches Museum Rocca al Mare 34", creator: "Zairon, 2014, Wikimedia Commons", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Tallinn_Ethnografisches_Museum_Rocca_al_Mare_34.JPG", took: "the inside of the Sepa smithy: the workbench and its vice on the left, the shelf on sticks, tongs that hang under the hood's edge, bars of iron on end, a wheel, the barrel and crates, the board ceiling on a beam, and the black floor." },
    { title: "The Sepa farm's forge", creator: "Estonian Open Air Museum; maker not stated, undated", licence: "Licence: none stated", url: "https://evm.ee/ekspositsioon/louna-eesti/sepa-talu", took: "the brick hearth with its iron edge, the brick hood on an iron frame that narrows upwards, the iron post at its corner, and the bellows on a frame with a stone on top." },
    { title: "Plan of the Võidu farm's smithy, ERM EJ 194:55, Veelikse", creator: "A. Lüüs and E. Vaino, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/643021", took: "the anvil a step from the hearth with its horn towards the door, the pear shape of the bellows, and the workbench under a window." },
    { title: "Forge of the Võidu farm's smithy, ERM EJ 194:16, Veelikse", creator: "A. Lüüs and E. Vaino, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/642184", took: "the arched hollow under the hearth, the bellows' posts, and the pole that works them." },
    { title: "Kalmistu smithy, ERM EJ 195:3, Lüganuse parish", creator: "Tiiu Pallo, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/643878", took: "the masonry between the fire and the bellows, the open side with an iron post, the bellows' leather nailed in folds, and the anvil's shape." },
    { title: "Smithy of Kalmi Lunte farm, ERM EJ 188:100, Karula parish", creator: "Eve Oruvee, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/657516", took: "how the hood slopes in on three sides, and the hammer that lies on the anvil." },
  ],
  changed: [
    "The outside and the inside come from two smithies. The room has the Sepa smithy's size, 5.9 by 3.9 m, where Mäenurme's is about 3.9 by 3.9 m, so its things stand further apart.",
    "The bench stands on the left under the Sepa window. In Mäenurme the vice stands on the right by the door, under a window of its own.",
    "The doors open inward. They open outward in the 1995 plan.",
    "Both leaves have upright boards, as in the drawing and in 2007. The outer face of the leaves of 1988 has boards that lie across.",
    "The roof has shingle or plank. In 1988 it had roofing felt, which was left out, and so was a lower part built on behind.",
    "The window is 0.72 m wide and 0.84 m high. The one drawn in 1995 is 0.85 by about 1.25 m.",
    "The window has bars and no glass.",
    "The hollow under the hearth is smaller than in Veelikse.",
  ],
  guessed: [
    "The window wall and the back wall of the old building: the photos show the front and the right side, and the others only behind bushes or not at all. The window's place is the replacement's.",
    "The small gable at the roof's far end, which is made like the one in front.",
    "The chimney's exact place. The flue bends forward by about 1 m over the ceiling to meet it, which is never seen.",
    "The hammers, horseshoes, trough and crates, and where they lie. The trough hewn from a log follows no picture.",
    "The lantern.",
  ],
  shared: ["The lantern's shape, from the fieldstone animal shed."],
  tooNew: "The iron lid on the chimney and the lantern with a glass suit 1900 and later. The window of six panes, the straight hard-burnt bricks of the hood and chimney, and shingles suit neither 1875 nor most farms of 1900. For those years take plank. Leather bellows, forge, anvil and log walls suit all of them.",
};

const SOLID = {
  trough: solidBox([TROUGH.x0 - 0.06, 0, TROUGH.z0], [TROUGH.x1, FLOOR + TROUGH.high, TROUGH.z1]),
} as const;

export const smithyLog: WalkIn = {
  id: "smithy_log",
  about,
  coverings: ["shingle", "plank"],
  front: -Math.PI / 2,
  log: LOG,
  roof: ROOF,
  parts: [
    { name: "floor", draw: () => drawings(ground()), boxes: [solidBox([-IX, -0.05, -IZ], [HX + 0.05, FLOOR, IZ])] },
    wallPart("wall-back", WALLS.back, 1, undefined, backWall),
    wallPart("wall-door", WALLS.door, -1, doorEnds, doorWall),
    wallPart("wall-window", WALLS.window, -1, consoles, windowWall),
    wallPart("wall-forge-side", WALLS.right, 1, consoles, rightWall),
    { name: "roof", pieces: { roof: ROOF }, draw: () => drawings([...chimney(), ...eaves(), ...eaveBoards()]), smoke: SMOKE },
    { name: "ceiling", draw: () => drawings(ceiling()), boxes: [solidBox([-HX, CEILING, -HZ], [HX, CEILING + 0.03, HZ])] },
    furniture("forge", forge, [solidBox([HEARTH.x0, 0, HEARTH.z0], [HEARTH.x1, HEARTH.top, SCREEN.z1]), solidBox([HEARTH.x0, HEARTH.top, SCREEN.z0], [HEARTH.x1, HOOD.foot, SCREEN.z1]), solidBox([-IX, HOOD.foot, HOOD.low[2]], [HOOD.low[1], CEILING, HOOD.low[3]])], []),
    furniture("bellows", bellows, [solidBox([-IX, 0, SCREEN.z1], [-1.6, 1.2, 1.36])], []),
    furniture("anvil", anvil, [solidBox([ANVIL.x - 0.26, 0, ANVIL.z - 0.26], [ANVIL.x + 0.26, FLOOR + ANVIL.stump - 0.06, ANVIL.z + 0.26]), solidBox([ANVIL.x - 0.23, 0.5, ANVIL.z - 0.07], [ANVIL.x + 0.38, ANVIL.high, ANVIL.z + 0.07])]),
    furniture("trough", trough, [SOLID.trough]),
    furniture("workbench", bench, [solidBox([BENCH.x0, 0, BENCH.z0 - 0.05], [BENCH.x1, FLOOR + BENCH.high - 0.06, IZ]), solidBox([BENCH.x0 + 0.24, 0, BENCH.z0 - 0.2], [BENCH.x0 + 0.44, 0.85, BENCH.z0])]),
    furniture("coal-box", coalBox, [solidBox([COAL.x[0], 0, -IZ], [COAL.x[1], FLOOR + COAL.high + 0.06, COAL.z[1]])]),
    furniture("stores", stores, [solidBox([BARREL.x - 0.25, 0, -IZ], [BARREL.x + 0.25, FLOOR + BARREL.high, BARREL.z + 0.25]), solidBox([1.1, 0, -IZ], [1.72, FLOOR + 0.3, -1.46]), solidBox([2.02, 0, -1.78], [2.38, FLOOR + 0.4, -1.42])]),
    furniture("iron-and-wheel", corner, [solidBox([-IX, 0, 1.4], [-2.42, 1.4, IZ]), solidBox([-2.4, 0, IZ - 0.3], [-1.45, 0.95, IZ])]),
  ],
  rooms: [{ name: "smithy", area: { x: [-HX, HX], z: [-HZ, HZ] }, floor: FLOOR, ceiling: CEILING }],
  doorways: [{ name: "entrance", panel: DOOR, into: "smithy", door: LEAF, porch: { x: [HX, HX + REACH.front], z: [-HZ, HZ] } }],
  lights: [
    { name: "forge", room: "smithy", at: [-1.3, 1.25, -1.05], colour: GLOW, strength: 16, reach: 9.5 },
    { name: "doorway", room: "smithy", at: [2.15, 1.5, 0], colour: DAY, strength: 8, reach: 8, window: true, doorway: "entrance" },
    { name: "window", room: "smithy", at: [1.3, 1.7, 0.95], colour: DAY, strength: 9, reach: 9, window: true },
    { name: "lantern", room: "smithy", at: [LANTERN[0], LANTERN[1], LANTERN[2] - 0.45], colour: "#ffb469", strength: 5, reach: 7.5 },
  ],
};

/** What the fieldstone smithy, ./smithyFieldstone.ts, draws in the same way. */
export { bricks, crate, facing, hammer, horseshoe, lump, ring, tongs, wedge };
/** What the tall one, ./smithyLogTall.ts, takes: its measures, and most of what stands in it. */
export { ANVIL, BARREL, BASE, BEAM, BELLOWS, BENCH, CEILING, COAL, DOOR, EAVE, FLOOR, HEARTH, HOOD, HX, HZ, IX, IZ, LANTERN, LEAF, LOG, PITCH, R, REACH, ROOF, SCREEN, TROUGH, WINDOW };
export { anvil, backWall, bars, barrel, beams, bellows, bench, boarding, chimney, coalBox, consoles, doorEnds, doorWall, drawings, eaveBoards, eaves, forge, ground, lantern, logs, shelf, solidBox, trough, under, wheels, windowFrame, type List };
