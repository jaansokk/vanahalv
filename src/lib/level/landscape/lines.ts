// Lines and stretches of ground, and how far a point is from one. Pure, so it can be tested.

import type { Spot } from "../contract";
import type { Region } from "./contract";

/** A point of a smoothed line, with its height. */
interface Point {
  x: number;
  y: number;
  z: number;
}

/** How near one another a smoothed line's points lie, in metres. */
const STEP = 0.5;
/** The side of the squares its pieces are sorted into, so that finding the nearest looks at few. */
const CELL = 4;

/** The line through `spots` with its corners rounded off (a centripetal Catmull-Rom curve), as points close together. */
export function smoothLine(spots: readonly Spot[]): Point[] {
  const p = spots.map((s) => ({ x: s.x, y: s.y ?? 0, z: s.z }));
  if (p.length < 2) return p;
  const before = { x: 2 * p[0]!.x - p[1]!.x, y: p[0]!.y, z: 2 * p[0]!.z - p[1]!.z };
  const [m, n] = [p[p.length - 2]!, p[p.length - 1]!];
  const all = [before, ...p, { x: 2 * n.x - m.x, y: n.y, z: 2 * n.z - m.z }];
  const out: Point[] = [p[0]!];
  for (let i = 1; i + 2 < all.length; i++) {
    const [a, b, c, d] = [all[i - 1]!, all[i]!, all[i + 1]!, all[i + 2]!];
    const long = Math.hypot(c.x - b.x, c.z - b.z);
    const steps = Math.max(1, Math.ceil(long / STEP));
    // Knots by the square root of the distance, so the curve never loops at a tight corner.
    const t1 = Math.sqrt(Math.hypot(b.x - a.x, b.z - a.z)) || 1e-3;
    const t2 = t1 + (Math.sqrt(long) || 1e-3);
    const t3 = t2 + (Math.sqrt(Math.hypot(d.x - c.x, d.z - c.z)) || 1e-3);
    for (let k = 1; k <= steps; k++) {
      const t = t1 + ((t2 - t1) * k) / steps;
      const on = (u: Point, v: Point, from: number, to: number, key: "x" | "z") => ((to - t) * u[key] + (t - from) * v[key]) / (to - from);
      const at = (key: "x" | "z") => {
        const p1 = on(a, b, 0, t1, key);
        const p2 = on(b, c, t1, t2, key);
        const p3 = on(c, d, t2, t3, key);
        const q1 = ((t2 - t) * p1 + t * p2) / t2;
        const q2 = ((t3 - t) * p2 + (t - t1) * p3) / (t3 - t1);
        return ((t2 - t) * q1 + (t - t1) * q2) / (t2 - t1);
      };
      const w = k / steps;
      out.push({ x: at("x"), y: b.y + (c.y - b.y) * w * w * (3 - 2 * w), z: at("z") });
    }
  }
  return out;
}

/** The nearest place on a line to a point. */
export interface Nearest {
  /** How far it is, in metres. */
  away: number;
  /** The same, below 0 on the left of the way the line runs. */
  side: number;
  /** The line's height there. */
  y: number;
}

/** A smoothed line that knows how far any point within `reach` of it is. */
export interface Track {
  points: readonly Point[];
  length: number;
  /** The nearest place on it, or null if it is further than `reach`. */
  near(x: number, z: number): Nearest | null;
}

/** One whole number for each square, quicker to look up than the two as words. */
const squareOf = (cx: number, cz: number) => (cx + 0x4000) * 0x8000 + cz + 0x4000;

export function track(spots: readonly Spot[], reach: number): Track {
  const points = smoothLine(spots);
  const cells = new Map<number, number[]>();
  const put = (i: number, a: Point, b: Point) => {
    const lo = (u: number, v: number) => Math.floor((Math.min(u, v) - reach) / CELL);
    const hi = (u: number, v: number) => Math.floor((Math.max(u, v) + reach) / CELL);
    for (let cx = lo(a.x, b.x); cx <= hi(a.x, b.x); cx++) {
      for (let cz = lo(a.z, b.z); cz <= hi(a.z, b.z); cz++) {
        const key = squareOf(cx, cz);
        const cell = cells.get(key);
        if (cell) cell.push(i);
        else cells.set(key, [i]);
      }
    }
  };
  let length = 0;
  if (points.length === 1) put(0, points[0]!, points[0]!);
  for (let i = 0; i + 1 < points.length; i++) {
    put(i, points[i]!, points[i + 1]!);
    length += Math.hypot(points[i + 1]!.x - points[i]!.x, points[i + 1]!.z - points[i]!.z);
  }
  return {
    points,
    length,
    near(x, z) {
      const cell = cells.get(squareOf(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!cell) return null;
      let best = reach * reach;
      let found = false;
      let side = 0;
      let y = 0;
      for (const i of cell) {
        const a = points[i]!;
        const b = points[i + 1] ?? a;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const long = dx * dx + dz * dz;
        const t = long === 0 ? 0 : Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / long));
        const ex = x - a.x - dx * t;
        const ez = z - a.z - dz * t;
        const d2 = ex * ex + ez * ez;
        if (d2 > best) continue;
        best = d2;
        found = true;
        side = dx * ez - dz * ex;
        y = a.y + (b.y - a.y) * t;
      }
      if (!found) return null;
      const away = Math.sqrt(best);
      return { away, side: side < 0 ? -away : away, y };
    },
  };
}

/** A stretch of ground: how deep in it a point lies, below 0 outside it, no further than `reach` told apart. */
export interface Stretch {
  inside(x: number, z: number): number;
  /** Its size in square metres. */
  size: number;
  /** A point in it from two numbers from 0 to 1, spread evenly over it. */
  pick(u: number, v: number): { x: number; z: number };
}

/** How far outside a strip a point is still told apart from one far away. */
const STRIP_REACH = 4;

export function stretch(r: Region): Stretch {
  if ("line" in r) {
    const half = r.width / 2;
    const t = track(r.line, half + STRIP_REACH);
    return {
      inside: (x, z) => half - (t.near(x, z)?.away ?? half + STRIP_REACH),
      size: Math.max(t.length, r.width) * r.width,
      pick(u, v) {
        const at = u * (t.points.length - 1);
        const i = Math.min(t.points.length - 2, Math.floor(at));
        const a = t.points[Math.max(0, i)]!;
        const b = t.points[i + 1] ?? a;
        const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const w = at - i;
        const off = (v - 0.5) * r.width;
        return { x: a.x + (b.x - a.x) * w - ((b.z - a.z) / long) * off, z: a.z + (b.z - a.z) * w + ((b.x - a.x) / long) * off };
      },
    };
  }
  if ("radius" in r) {
    return {
      inside: (x, z) => r.radius - Math.hypot(x - r.at.x, z - r.at.z),
      size: Math.PI * r.radius * r.radius,
      pick(u, v) {
        const far = Math.sqrt(u) * r.radius;
        return { x: r.at.x + Math.cos(v * Math.PI * 2) * far, z: r.at.z + Math.sin(v * Math.PI * 2) * far };
      },
    };
  }
  const { x: xs, z: zs } = r;
  return {
    inside: (x, z) => {
      const dx = Math.max(xs[0] - x, x - xs[1]);
      const dz = Math.max(zs[0] - z, z - zs[1]);
      return dx <= 0 && dz <= 0 ? -Math.max(dx, dz) : -Math.hypot(Math.max(0, dx), Math.max(0, dz));
    },
    size: (xs[1] - xs[0]) * (zs[1] - zs[0]),
    pick: (u, v) => ({ x: xs[0] + (xs[1] - xs[0]) * u, z: zs[0] + (zs[1] - zs[0]) * v }),
  };
}

/** From 0 at `a` to 1 at `b`, easing at both ends. */
export function ease(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Rolling noise over the ground, from 0 to 1, one roll to a metre. */
export function roll(x: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = corner(i, j);
  const b = corner(i + 1, j);
  const c = corner(i, j + 1);
  const d = corner(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A stable number from 0 to 1 for a corner of the grid. */
function corner(i: number, j: number): number {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
