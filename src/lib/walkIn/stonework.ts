// Walls of fieldstone set in lime mortar: a mortar wall with openings through it, and real stones
// laid over its faces, each its own shape, with chips in the gaps between the large ones, larger
// blocks at the corners and brick round the openings. Pure, so a wall can be tested and its
// triangles counted. First made for the fieldstone shed, after the Setu farm's cattle shed.

import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { Point } from "../buildings";
import { hash3, mulberry32 } from "../random";
import { polygons } from "./shapes";

/** Where a point of a wall's own frame lies: `u` along it, `y` up, `w` out of its outer face, all in metres. */
export type WallFrame = (u: number, y: number, w: number) => Point;

/** An opening through a wall, under a flat or an arched top. */
export interface WallHole {
  from: number;
  to: number;
  bottom: number;
  top: (u: number) => number;
  /** How many straight pieces its arch is made of. */
  pieces?: number;
}

/** The underside of an arch over an opening: part of a circle from `foot` at both sides up to `crown`. */
export function arch(from: number, to: number, foot: number, crown: number): (u: number) => number {
  const half = (to - from) / 2;
  const rise = crown - foot;
  if (rise <= 0) return () => foot;
  const r = (half * half + rise * rise) / (2 * rise);
  return (u) => crown - r + Math.sqrt(Math.max(0, r * r - Math.min(Math.abs(u - (from + to) / 2), half) ** 2));
}

/**
 * The mortar a wall is made of: `long` by `high`, from its outer face `thick` inwards, with a hole
 * for each opening and its reveals. Its frame's `w` is 0 at the outer face.
 */
export function mortarWall(at: WallFrame, from: number, to: number, bottom: number, high: number, thick: number, holes: readonly WallHole[] = []): BufferGeometry {
  const quads: Point[][] = [];
  const mid = at((from + to) / 2, (bottom + high) / 2, -thick / 2);
  // Each quad is wound to face `out`, a point outside it.
  const quad = (a: Point, b: Point, c: Point, d: Point, out: Point) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2] as const;
    const side = n[0] * (out[0] - m[0]) + n[1] * (out[1] - m[1]) + n[2] * (out[2] - m[2]);
    if (Math.hypot(...n) < 1e-7) return;
    quads.push(side >= 0 ? [a, b, c, d] : [d, c, b, a]);
  };
  const faces = (u0: number, u1: number, y0: readonly [number, number], y1: readonly [number, number]) => {
    for (const w of [0, -thick]) quad(at(u0, y0[0], w), at(u1, y0[1], w), at(u1, y1[1], w), at(u0, y1[0], w), at((u0 + u1) / 2, (y0[0] + y1[0]) / 2, w === 0 ? 9 : -9));
  };
  const cuts = [from, to];
  for (const h of holes) for (let i = 0; i <= (h.pieces ?? 1); i++) cuts.push(h.from + ((h.to - h.from) * i) / (h.pieces ?? 1));
  const us = [...new Set(cuts.map((u) => Math.round(u * 1e5) / 1e5))].sort((a, b) => a - b);
  for (let i = 0; i + 1 < us.length; i++) {
    const [u0, u1] = [us[i]!, us[i + 1]!];
    const hole = holes.find((h) => (u0 + u1) / 2 > h.from && (u0 + u1) / 2 < h.to);
    if (!hole) {
      faces(u0, u1, [bottom, bottom], [high, high]);
      continue;
    }
    const [t0, t1] = [hole.top(u0), hole.top(u1)];
    if (hole.bottom > bottom) {
      faces(u0, u1, [bottom, bottom], [hole.bottom, hole.bottom]);
      quad(at(u0, hole.bottom, 0), at(u1, hole.bottom, 0), at(u1, hole.bottom, -thick), at(u0, hole.bottom, -thick), at(u0, hole.bottom + 9, -thick / 2));
    }
    faces(u0, u1, [t0, t1], [high, high]);
    quad(at(u0, t0, 0), at(u1, t1, 0), at(u1, t1, -thick), at(u0, t0, -thick), at((u0 + u1) / 2, t0 - 9, -thick / 2));
  }
  for (const h of holes)
    for (const [u, inward] of [
      [h.from, 9],
      [h.to, -9],
    ] as const)
      quad(at(u, h.bottom, 0), at(u, h.top(u), 0), at(u, h.top(u), -thick), at(u, h.bottom, -thick), at(u + inward, h.bottom, -thick / 2));
  quad(at(from, high, 0), at(to, high, 0), at(to, high, -thick), at(from, high, -thick), [mid[0], high + 9, mid[2]]);
  for (const [u, out] of [
    [from, -9],
    [to, 9],
  ] as const)
    quad(at(u, bottom, 0), at(u, high, 0), at(u, high, -thick), at(u, bottom, -thick), at(u + out, bottom, -thick / 2));
  return polygons(quads);
}

/** The colours of the stones, after the Setu farm's walls: greys, blue-greys, browns and a dull rust. They tint a pale surface. */
const STONES = ["#b0ada6", "#c0bbb1", "#9f9f9c", "#aca097", "#bba99c", "#9d958d", "#a6a7a5", "#93908c", "#c4b6a8", "#b39f95", "#cdc8bd", "#9c968e"].map((c) => new Color(c));

/** How closely a face is laid. `sides` are how many corners a large stone, a middling one and a chip have. */
export interface Laying {
  /** The radii of its large stones, in metres. */
  large: readonly [number, number];
  /** How many of each to try for in a square metre. */
  tries: readonly [large: number, middling: number, chips: number];
  sides: readonly [number, number, number];
  /** How far the large stones stand out of the mortar. */
  out: number;
  /** How square its stones are where they meet: low for rounded ones with more mortar between, high for close-set ones. */
  square: number;
  /** A ring of its own round each large stone's flat face, which rounds its edge. */
  rounded?: boolean;
}

/** The outside of a wall that is seen near. */
export const OUTSIDE: Laying = { large: [0.18, 0.34], tries: [110, 40, 60], sides: [11, 7, 5], out: 0.055, square: 14, rounded: true };
/** The inside: smaller stones and more mortar, with fewer corners. */
export const INSIDE: Laying = { large: [0.1, 0.21], tries: [150, 30, 0], sides: [7, 5, 4], out: 0.035, square: 7 };

interface Laid {
  u: number;
  y: number;
  r: number;
  kind: 0 | 1 | 2;
  /** How much wider than high. */
  wide: number;
}

/**
 * The stones over a wall's face, from `from` to `to` and `bottom` to `high`, half set into its
 * mortar. Large ones are laid first where there is room, then smaller ones and chips between them,
 * and each grows until it nears the next. `free` says where a stone may lie, away from openings.
 */
export function stones(at: WallFrame, area: { from: number; to: number; bottom: number; high: number }, lay: Laying, seed: number, free: (u: number, y: number) => boolean = () => true): BufferGeometry {
  const random = mulberry32(seed);
  const { from, to, bottom, high } = area;
  const inside = (u: number, y: number) => u >= from + 0.01 && u <= to - 0.01 && y >= bottom && y <= high - 0.01 && free(u, y);
  const list: Laid[] = [];
  const cell = 0.6;
  const grid = new Map<string, Laid[]>();
  const near = (u: number, y: number): Laid[] => {
    const [i, j] = [Math.floor(u / cell), Math.floor(y / cell)];
    const out: Laid[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(grid.get(`${i + a},${j + b}`) ?? []));
    return out;
  };
  const size = (to - from) * (high - bottom);
  const kinds = [lay.large, [0.075, 0.13], [0.032, 0.06]] as const;
  kinds.forEach(([small, big], k) => {
    for (let n = Math.round(size * lay.tries[k as 0 | 1 | 2]); n > 0; n--) {
      // Large ones thin out as room does, so the first tries are the largest.
      const r = big - (big - small) * random();
      const s: Laid = { u: from + (to - from) * random(), y: bottom + (high - bottom) * random(), r, kind: k as 0 | 1 | 2, wide: 0.9 + 0.45 * random() };
      if (!inside(s.u, s.y) || !inside(s.u - r * 0.7, s.y) || !inside(s.u + r * 0.7, s.y) || !inside(s.u, s.y + r * 0.6) || !inside(s.u, Math.max(bottom, s.y - r * 0.5))) continue;
      if (near(s.u, s.y).some((o) => Math.hypot((o.u - s.u) / 1.08, o.y - s.y) < (o.r + r) * (k === 0 ? 0.8 : 0.9))) continue;
      list.push(s);
      const key = `${Math.floor(s.u / cell)},${Math.floor(s.y / cell)}`;
      grid.set(key, [...(grid.get(key) ?? []), s]);
    }
  });

  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const o = at(0, 0, 0);
  const axis = (p: Point): Point => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
  const [eu, ey, ew] = [axis(at(1, 0, 0)), axis(at(0, 1, 0)), axis(at(0, 0, 1))];
  const hand = eu[0] * (ey[1] * ew[2] - ey[2] * ew[1]) - eu[1] * (ey[0] * ew[2] - ey[2] * ew[0]) + eu[2] * (ey[0] * ew[1] - ey[1] * ew[0]) > 0;
  for (const s of list) {
    const sides = lay.sides[s.kind];
    const joint = s.kind === 0 ? 0.013 : 0.008;
    const round = near(s.u, s.y).filter((x) => x !== s);
    // The planes halfway to each neighbour, weighed by their sizes.
    const planes = round.map((x) => {
      const [du, dy] = [x.u - s.u, x.y - s.y];
      const d = Math.hypot(du, dy);
      return { u: du / d, y: dy / d, d: Math.max(0.012, (d * d + s.r * s.r - x.r * x.r) / (2 * d) - joint) };
    });
    const turn = hash3(s.u, s.y, 1) * Math.PI;
    const ring = Array.from({ length: sides }, (_, i) => {
      const a = turn + ((i + 0.35 * (hash3(s.u, s.y, i + 2) - 0.5)) / sides) * 2 * Math.PI;
      const [cu, cy] = [Math.cos(a), Math.sin(a)];
      // As far as its own size lets it, its neighbours, and what is kept free, with its corners rounded off.
      const own = s.r * (s.kind === 0 ? 1.1 + 0.046 * lay.square : 1.45) * (0.93 + 0.14 * hash3(s.u, i, s.y));
      let sum = (Math.hypot(cu / s.wide, cy * s.wide ** 0.5) / own) ** lay.square;
      for (const p of planes) sum += (Math.max(0, cu * p.u + cy * p.y) / p.d) ** lay.square;
      let r = sum ** (-1 / lay.square);
      while (r > 0.02 && !inside(s.u + cu * (r + 0.008), s.y + cy * (r + 0.008))) r -= 0.012;
      return [cu * r, cy * r] as const;
    });
    const stand = s.kind === 0 ? lay.out * (0.7 + 0.6 * hash3(s.y, s.u, 4)) : lay.out * (s.kind === 1 ? 0.75 : 0.45);
    const tone = STONES[Math.floor(hash3(s.u, s.y, 6) * STONES.length)]!;
    const by = 0.85 + 0.35 * hash3(s.u, s.y, 7);
    // Its face leans a little, as split and field-worn stones do.
    const [lu, ly] = [(hash3(s.u, 1, s.y) - 0.5) * 0.16, (hash3(s.u, 2, s.y) - 0.5) * 0.16];
    const levels = s.kind === 0 && lay.rounded ? ([[1, -0.012, 0.2], [0.94, 0.7, 0.62], [0.78, 1, 0.95]] as const) : ([[1, -0.012, 0.3], [0.84, 0.92, 0.85]] as const);
    const vertex = (q: readonly [number, number], share: number, up: number, facing: number) => {
      const [u, y] = [q[0] * share, q[1] * share];
      const p = at(s.u + u, s.y + y, up <= 0 ? up : stand * up + u * lu + y * ly);
      const flat = Math.hypot(q[0], q[1]) || 1;
      const across = Math.sqrt(1 - facing * facing);
      const n = [0, 1, 2].map((k) => (eu[k]! * q[0] * across) / flat + (ey[k]! * q[1] * across) / flat + ew[k]! * facing);
      return { p, n, c: up <= 0 ? by * 0.62 : by };
    };
    type V = ReturnType<typeof vertex>;
    const tri = (a: V, b: V, c: V) => {
      for (const x of hand ? [a, b, c] : [a, c, b]) (pos.push(...x.p), nor.push(...x.n), col.push(tone.r * x.c, tone.g * x.c, tone.b * x.c));
    };
    const rows = levels.map(([share, up, facing]) => ring.map((q) => vertex(q, share, up, facing)));
    for (let l = 0; l + 1 < rows.length; l++) for (let i = 0; i < sides; i++) (tri(rows[l]![i]!, rows[l]![(i + 1) % sides]!, rows[l + 1]![(i + 1) % sides]!), tri(rows[l]![i]!, rows[l + 1]![(i + 1) % sides]!, rows[l + 1]![i]!));
    // Its face, fanned from one corner.
    const top = rows[rows.length - 1]!;
    for (let i = 1; i + 1 < sides; i++) tri(top[0]!, top[i]!, top[i + 1]!);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

/** One large block with worn edges, from `min` to `max`. What faces inwards, away from `seen`, is left out. */
export function blockStone(min: Point, max: Point, seen: readonly Point[], seed: number, worn = 0.085): BufferGeometry {
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as const;
  const box = new BoxGeometry(...size, 3, 3, 3);
  const p = box.getAttribute("position");
  const index = box.getIndex()!;
  const point = (i: number): Point => {
    const q: Point = [p.getX(i), p.getY(i), p.getZ(i)];
    // Onto a box with rounded edges: in to its core, and out again by the rounding.
    const core = q.map((x, k) => Math.sign(x) * Math.min(Math.abs(x), size[k]! / 2 - worn)) as Point;
    // The inner corners of its faces stand at a third of its size: moved out to where the rounding starts.
    const spread = q.map((x, k) => (Math.abs(Math.abs(x) - size[k]! / 6) < 1e-4 ? Math.sign(x) * (size[k]! / 2 - worn) : core[k]!)) as Point;
    const d = q.map((x, k) => (Math.abs(Math.abs(x) - size[k]! / 2) < 1e-4 ? Math.sign(x) : 0)) as Point;
    const l = Math.hypot(...d);
    const j = (k: number) => (hash3(q[0] + seed, q[1] + k, q[2] + seed) - 0.5) * 0.045;
    return [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2 + spread[k]! + (d[k]! / l) * worn + j(k)) as Point;
  };
  const list: Point[][] = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [point(index.getX(i)), point(index.getX(i + 1)), point(index.getX(i + 2))];
    const n = box.getAttribute("normal");
    const a = index.getX(i);
    if (seen.some((s) => s[0] * n.getX(a) + s[1] * n.getY(a) + s[2] * n.getZ(a) > 0.5)) list.push(t);
  }
  const g = polygons(list);
  const tone = STONES[Math.floor(hash3(seed, 3, min[1]) * STONES.length)]!;
  const by = 0.9 + 0.3 * hash3(seed, 5, min[1]);
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: g.getAttribute("position").count }, () => [tone.r * by, tone.g * by, tone.b * by]).flat(), 3));
  return g;
}

/** A brick, as laid: its height with its joint. Measured on the shed's yard door, 1979. */
export const BRICK = { rise: 0.077, high: 0.066, wide: 0.12, long: 0.25 } as const;

/** One brick by its eight corners, in a wall's frame: a section across the wall and a depth, tinted by itself. */
function brick(at: WallFrame, section: readonly [number, number][], w0: number, w1: number, seed: number): BufferGeometry {
  const front = section.map(([u, y]) => at(u, y, w1));
  const back = section.map(([u, y]) => at(u, y, w0));
  const c = [0, 1, 2].map((k) => (front.reduce((n, p) => n + p[k]!, 0) + back.reduce((n, p) => n + p[k]!, 0)) / 8);
  const facing = (q: Point[]): Point[] => {
    const [a, b, d] = [q[0]!, q[1]!, q[3]!];
    const [x, y] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]] as [Point, Point];
    const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    return n[0]! * (a[0] - c[0]!) + n[1]! * (a[1] - c[1]!) + n[2]! * (a[2] - c[2]!) >= 0 ? q : [...q].reverse();
  };
  const g = polygons([facing(front), ...[0, 1, 2, 3].map((i) => facing([front[i]!, front[(i + 1) % 4]!, back[(i + 1) % 4]!, back[i]!]))]);
  const by = 0.72 + 0.5 * hash3(seed, 1, 2);
  const red = 0.94 + 0.1 * hash3(seed, 4, 2);
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: g.getAttribute("position").count }, () => [by * red, by, by]).flat(), 3));
  return g;
}

/** An opening with brick round it, under an arch from `foot` up to `crown`. */
export interface BrickOpening {
  from: number;
  to: number;
  bottom: number;
  foot: number;
  crown: number;
  /** One brick's width all round, as at a small window, and not toothed. */
  slim?: boolean;
}

/** How wide the bricks beside an opening are in a row, and how deep the ring over it. */
const besides = (o: BrickOpening, row: number) => (o.slim ? BRICK.wide : BRICK.long + (Math.floor(Math.max(0, row) / 2) % 2 === 0 ? 0 : BRICK.wide));
const ring = (o: BrickOpening) => (o.slim ? BRICK.wide : BRICK.long);

/**
 * Brick round an opening from `from` to `to`: its two sides, toothed into the stones, and an arch of
 * bricks on end over it, from the outer face `deep` into the wall. With `sill`, a course under it.
 */
export function brickSurround(at: WallFrame, o: BrickOpening & { deep: number; proud?: number; sill?: boolean }, seed: number): BufferGeometry[] {
  const { from, to, bottom, foot, crown, deep } = o;
  const proud = o.proud ?? 0.02;
  const out: BufferGeometry[] = [];
  const gap = BRICK.rise - BRICK.high;
  const rows = Math.max(1, Math.round((foot - bottom) / BRICK.rise));
  const rise = (foot - bottom) / rows;
  for (let i = 0; i < rows; i++) {
    const [y0, y1] = [bottom + i * rise, bottom + (i + 1) * rise - gap];
    const long = besides(o, i);
    for (const s of [-1, 1]) {
      const edge = s < 0 ? from : to;
      out.push(brick(at, [[edge, y0], [edge + s * long, y0], [edge + s * long, y1], [edge, y1]], -deep, proud + 0.006 * hash3(i, s, seed), seed + i * 2.3 + s));
    }
  }
  // The arch: bricks on end, square to its curve.
  const half = (to - from) / 2;
  const mid = (from + to) / 2;
  const up = Math.max(0.001, crown - foot);
  const r = (half * half + up * up) / (2 * up);
  const sweep = Math.asin(Math.min(1, half / r));
  const count = Math.max(3, Math.round(((r + 0.1) * 2 * sweep) / BRICK.rise));
  for (let i = 0; i < count; i++) {
    const a = (k: number) => -sweep + (2 * sweep * k) / count;
    const [a0, a1] = [a(i + 0.06), a(i + 0.94)];
    const p = (angle: number, d: number): [number, number] => [mid + Math.sin(angle) * d, crown - r + Math.cos(angle) * d];
    out.push(brick(at, [p(a0, r), p(a1, r), p(a1, r + ring(o)), p(a0, r + ring(o))], -deep, proud + 0.008 * hash3(i, 7, seed), seed + 100 + i * 1.7));
  }
  if (o.sill) {
    const n = Math.max(2, Math.round((to - from + 0.2) / (BRICK.wide + 0.01)));
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [from - 0.1 + ((to - from + 0.2) * i) / n, from - 0.1 + ((to - from + 0.2) * (i + 1)) / n - 0.01];
      out.push(brick(at, [[u0, bottom - BRICK.rise], [u1, bottom - BRICK.rise], [u1, bottom - 0.008], [u0, bottom - 0.008]], -deep, proud + 0.03, seed + 200 + i));
    }
  }
  return out;
}

/** Whether a point lies off an opening and the bricks round it, by at least a joint. */
export function offOpening(o: BrickOpening): (u: number, y: number) => boolean {
  const over = arch(o.from, o.to, o.foot, o.crown);
  const half = (o.to - o.from) / 2;
  const mid = (o.from + o.to) / 2;
  const up = Math.max(0.001, o.crown - o.foot);
  const r = (half * half + up * up) / (2 * up);
  const outer = r + ring(o) + 0.012;
  return (u, y) => {
    if (y < o.bottom - BRICK.rise - 0.01 || Math.abs(u - mid) > half + BRICK.long + BRICK.wide + 0.012) return true;
    const row = Math.floor((y - o.bottom) / BRICK.rise);
    const side = half + besides(o, row) + 0.012;
    if (y <= o.foot) return Math.abs(u - mid) > side;
    if (Math.abs(u - mid) < half && y < over(u)) return false;
    return Math.hypot(u - mid, y - (o.crown - r)) > outer;
  };
}
