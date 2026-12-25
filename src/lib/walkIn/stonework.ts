// Walls of split fieldstone set in lime mortar: a mortar wall with openings through it, and real
// stones fitted over its faces, flat and many-sided, large ones with chips wedged between them,
// larger blocks at the corners and brick round the openings. Pure, so a wall can be tested and its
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

/** The colours of the stones, after the Setu farm's walls: greys, brown-greys and a few pinkish. They tint a pale surface. */
const STONES = ["#b2b0aa", "#c0bcb3", "#a2a29f", "#aca59b", "#b5aca0", "#a09a91", "#a8a9a7", "#96938e", "#c2b6ab", "#a79c90", "#cbc7bd", "#9d978e", "#b9a59b"].map((c) => new Color(c));

/** How a face is laid. */
export interface Laying {
  /** The radii of its large stones, in metres: a stone runs to about twice its radius, and fills what room its neighbours leave. */
  large: readonly [number, number];
  /** How many large stones, middling ones and chips to try for in a square metre. Too few leave wider cells, never holes. */
  tries: readonly [large: number, middling: number, chips: number];
  /** How far the large stones stand out of the mortar, about. */
  out: number;
  /** A flat face with a bevelled edge for its larger stones. Without it each is a low cushion, for half the triangles. */
  bevel?: boolean;
  /** How much wider half a joint is than where stones fit tight, in metres: a wall with much mortar showing. */
  joint?: number;
  /** How dark the chips are beside the other stones: as they are by default, near black at 0.3. */
  chips?: number;
}

/** The outside of a wall that is seen near: split fieldstones up to 0.7 m across, with chips wedged between them. */
export const OUTSIDE: Laying = { large: [0.17, 0.36], tries: [70, 40, 70], out: 0.042, bevel: true };
/** The inside: smaller stones, flatter and cheaper. */
export const INSIDE: Laying = { large: [0.13, 0.27], tries: [70, 36, 30], out: 0.022 };

/** The radii of middling stones and of chips. */
const MIDDLING = [0.08, 0.15] as const;
const CHIPS = [0.035, 0.07] as const;
/** How near two stones may lie, as a share of their radii together: the nearer, the straighter the edge between them. */
const CLOSE = 0.76;
/** Half the joint beside a large stone, a middling one and a chip, at its narrowest. It is up to half as wide again. */
const JOINT = [0.01, 0.008, 0.005] as const;
/** What share of a wall's wider joints each of them gives way to: chips lie in the mortar. */
const WIDER = [1, 0.7, 0.25] as const;

type Flat = readonly [number, number];
interface Laid {
  u: number;
  y: number;
  r: number;
  kind: 0 | 1 | 2;
}

/** What is left of a convex outline on the near side of a line: where `n` from `c` is at most `d`. */
function clipped(outline: Flat[], c: Laid, n: Flat, d: number): Flat[] {
  const far = (p: Flat) => (p[0] - c.u) * n[0] + (p[1] - c.y) * n[1] - d;
  const out: Flat[] = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const [a, b] = [far(p), far(q)];
    if (a <= 0) out.push(p);
    if (a < 0 !== b < 0 && a !== b) out.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}

const apart = (a: Flat, b: Flat) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** An outline with its corners cut off, the sharper the more, and those too close together made one. */
function worn(outline: Flat[], share: number, least: number): Flat[] {
  const list = outline.filter((p, i) => apart(p, outline[(i + 1) % outline.length]!) > least);
  if (share <= 0 || list.length < 3) return list;
  return list.flatMap((p, i) => {
    const [a, b] = [list[(i + list.length - 1) % list.length]!, list[(i + 1) % list.length]!];
    const [la, lb] = [apart(p, a), apart(p, b)];
    const cos = ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (la * lb);
    // Blunt already.
    if (cos < -0.72) return [p];
    const cut = Math.min(la, lb) * share * (1 + 0.5 * cos);
    return [
      [p[0] + ((a[0] - p[0]) * cut) / la, p[1] + ((a[1] - p[1]) * cut) / la],
      [p[0] + ((b[0] - p[0]) * cut) / lb, p[1] + ((b[1] - p[1]) * cut) / lb],
    ] as Flat[];
  });
}

/**
 * The stones over a wall's face, from `from` to `to` and `bottom` to `high`, set into its mortar.
 * Large ones are placed first, then middling ones and chips where there is room, and the whole face
 * is shared out between them: each takes the cell nearest to it, weighed by its size, less a narrow
 * joint. So the stones fit each other whatever their sizes. `free` says where a stone may lie, away
 * from openings of any shape, and a stone there is cut to it.
 */
export function stones(at: WallFrame, area: { from: number; to: number; bottom: number; high: number }, lay: Laying, seed: number, free: (u: number, y: number) => boolean = () => true): BufferGeometry {
  const random = mulberry32(seed);
  const { from, to, bottom, high } = area;
  const list: Laid[] = [];
  const cell = 0.75;
  const grid = new Map<string, Laid[]>();
  const near = (u: number, y: number): Laid[] => {
    const [i, j] = [Math.floor(u / cell), Math.floor(y / cell)];
    const out: Laid[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(grid.get(`${i + a},${j + b}`) ?? []));
    return out;
  };
  const size = (to - from) * (high - bottom);
  [lay.large, MIDDLING, CHIPS].forEach(([small, big], k) => {
    for (let n = Math.round(size * lay.tries[k as 0 | 1 | 2]); n > 0; n--) {
      const s: Laid = { u: from + (to - from) * random(), y: bottom + (high - bottom) * random(), r: small + (big - small) * random(), kind: k as 0 | 1 | 2 };
      if (!free(s.u, s.y)) continue;
      if (near(s.u, s.y).some((o) => Math.hypot(o.u - s.u, o.y - s.y) < Math.max((o.r + s.r) * CLOSE, o.r + s.r * 0.5, s.r + o.r * 0.5))) continue;
      list.push(s);
      const key = `${Math.floor(s.u / cell)},${Math.floor(s.y / cell)}`;
      grid.set(key, [...(grid.get(key) ?? []), s]);
    }
  });

  /** A stone's outline: its cell, less its joint, with its corners worn and cut to what is free. */
  const outlineOf = (s: Laid): Flat[] => {
    const joint = (JOINT[s.kind] + (lay.joint ?? 0) * WIDER[s.kind]) * (1 + 0.5 * hash3(s.u, s.y, 11));
    const reach = s.r * 1.7 + 0.04;
    const [u0, u1] = [Math.max(from + 0.004, s.u - reach), Math.min(to - 0.004, s.u + reach)];
    const [y0, y1] = [Math.max(bottom, s.y - reach), Math.min(high - 0.004, s.y + reach)];
    let outline: Flat[] = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
    for (const o of near(s.u, s.y)) {
      if (o === s) continue;
      const [du, dy] = [o.u - s.u, o.y - s.y];
      const d = Math.hypot(du, dy);
      outline = clipped(outline, s, [du / d, dy / d], (d * d + s.r * s.r - o.r * o.r) / (2 * d) - joint);
      if (outline.length < 3) return [];
    }
    outline = worn(outline, s.kind === 0 ? 0.17 : s.kind === 1 ? 0.13 : 0, s.kind === 2 ? 0.022 : 0.03);
    const blocked = outline.some((p, i) => {
      const q = outline[(i + 1) % outline.length]!;
      return [0, 0.25, 0.5, 0.75].some((t) => !free(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t));
    });
    if (!blocked) return outline;
    // Cut to the opening: as far each way as its outline goes and is free.
    const n = s.kind === 2 ? 6 : 12;
    const cut = Array.from({ length: n }, (_, i): Flat => {
      const a = ((i + 0.5) / n) * 2 * Math.PI;
      const [cu, cy] = [Math.cos(a), Math.sin(a)];
      let r = Infinity;
      outline.forEach((p, k) => {
        const q = outline[(k + 1) % outline.length]!;
        const [nu, ny] = [q[1] - p[1], p[0] - q[0]];
        const along = cu * nu + cy * ny;
        if (along > 1e-9) r = Math.min(r, ((p[0] - s.u) * nu + (p[1] - s.y) * ny) / along);
      });
      let ok = 0;
      while (ok + 0.01 < r && free(s.u + cu * (ok + 0.01), s.y + cy * (ok + 0.01))) ok += 0.01;
      return [s.u + cu * Math.max(0, ok - 0.004), s.y + cy * Math.max(0, ok - 0.004)];
    });
    return worn(cut, 0, 0.012);
  };

  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const o = at(0, 0, 0);
  const axis = (p: Point): Point => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
  const [eu, ey, ew] = [axis(at(1, 0, 0)), axis(at(0, 1, 0)), axis(at(0, 0, 1))];
  const hand = eu[0] * (ey[1] * ew[2] - ey[2] * ew[1]) - eu[1] * (ey[0] * ew[2] - ey[2] * ew[0]) + eu[2] * (ey[0] * ew[1] - ey[1] * ew[0]) > 0;
  for (const s of list) {
    const outline = outlineOf(s);
    if (outline.length < 3) continue;
    const n = outline.length;
    const c: Flat = [outline.reduce((t, p) => t + p[0], 0) / n, outline.reduce((t, p) => t + p[1], 0) / n];
    const across = Math.max(...outline.map((p) => apart(p, c)));
    if (across < 0.018) continue;
    const r = (k: number) => hash3(s.u, s.y, k);
    const stand = lay.out * (s.kind === 0 ? 0.7 + 0.6 * r(4) : s.kind === 1 ? 0.5 + 0.6 * r(4) : 0.3 + 0.35 * r(4));
    const tone = STONES[Math.floor(r(6) * STONES.length)]!;
    const by = ((s.kind === 2 ? 0.74 : 0.84) + 0.34 * r(7)) * (s.kind === 2 ? (lay.chips ?? 1) : 1);
    // Its face leans a little, never into the mortar.
    const most = (stand * 0.55) / across;
    const [lu, ly] = [(2 * r(8) - 1) * most * 0.7, (2 * r(9) - 1) * most * 0.7];
    const face = Math.hypot(lu, ly, 1);
    type V = { p: Point; n: readonly number[]; c: number };
    /** A point `share` of the way out to a corner, `up` out of the mortar, looking `facing` outwards and else to its side. */
    const vertex = (q: Flat, share: number, up: number, facing: number, light: number): V => {
      const [u, y] = [(q[0] - c[0]) * share, (q[1] - c[1]) * share];
      const flat = apart(q, c) || 1;
      const side = Math.sqrt(1 - facing * facing);
      const [a, b] = [((q[0] - c[0]) * side) / flat - (lu * facing) / face, ((q[1] - c[1]) * side) / flat - (ly * facing) / face];
      return { p: at(c[0] + u, c[1] + y, up <= 0 ? up : up + u * lu + y * ly), n: [0, 1, 2].map((k) => eu[k]! * a + ey[k]! * b + (ew[k]! * facing) / face), c: by * light };
    };
    const tri = (...t: [V, V, V]) => {
      for (const x of hand ? t : [t[0], t[2], t[1]]) (pos.push(...x.p), nor.push(...x.n), col.push(tone.r * x.c, tone.g * x.c, tone.b * x.c));
    };
    if (lay.bevel && s.kind < 2) {
      // A bevel of much the same width all round, whatever the stone's size, and its flat face.
      const wide = 0.016 + 0.014 * r(10);
      const share = (q: Flat) => Math.max(0.6, 1 - wide / apart(q, c));
      const foot = outline.map((q) => vertex(q, 1, -0.008, 0.45, 0.7));
      const lip = outline.map((q) => vertex(q, share(q), stand, 0.8, 0.95));
      const top = outline.map((q) => vertex(q, share(q), stand, 0.985, 1));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tri(foot[i]!, foot[j]!, lip[j]!);
        tri(foot[i]!, lip[j]!, lip[i]!);
        if (i > 0 && j > 0) tri(top[0]!, top[i]!, top[j]!);
      }
    } else {
      const foot = outline.map((q) => vertex(q, 1, -0.004, 0.86, 0.84));
      const top = vertex(c, 0, stand, 1, 1.04);
      for (let i = 0; i < n; i++) tri(foot[i]!, foot[(i + 1) % n]!, top);
    }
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
  // Some paler with lime, some burnt dark and brown.
  const by = 0.66 + 0.56 * hash3(seed, 1, 2);
  const red = 0.86 + 0.18 * hash3(seed, 4, 2);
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

/**
 * How wide the bricks beside an opening are in a row: by turns a brick's length and half of it, four
 * rows of each, which tooths them into the stones as on the shed's yard door in 1979.
 */
const TOOTH = 4;
const besides = (o: BrickOpening, row: number) => (o.slim || Math.floor(Math.max(0, row) / TOOTH) % 2 === 1 ? BRICK.wide : BRICK.long);
/** How deep the ring over it is: bricks on end, half a brick deep. */
const RING = BRICK.wide;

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
    out.push(brick(at, [p(a0, r), p(a1, r), p(a1, r + RING), p(a0, r + RING)], -deep, proud + 0.008 * hash3(i, 7, seed), seed + 100 + i * 1.7));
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
  const outer = r + RING + 0.012;
  const rise = (o.foot - o.bottom) / Math.max(1, Math.round((o.foot - o.bottom) / BRICK.rise));
  return (u, y) => {
    if (y < o.bottom - BRICK.rise - 0.01 || Math.abs(u - mid) > half + BRICK.long + 0.012) return true;
    const row = Math.floor((y - o.bottom) / rise);
    const side = half + besides(o, row) + 0.012;
    if (y <= o.foot) return Math.abs(u - mid) > side;
    if (Math.abs(u - mid) < half && y < over(u)) return false;
    return Math.hypot(u - mid, y - (o.crown - r)) > outer;
  };
}
