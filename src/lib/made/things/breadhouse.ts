// A small house that is one great loaf of white bread: scored across its top, floured, and cut open
// for a door and a window, where its crumb shows. It is drawn twice: whole, as one thing that can be cut
// away, and in the parts a level hides one by one, for the building to walk into (../../walkIn/breadHouse.ts),
// with its two doors and its two bites as things of their own.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ball, cut, own, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

/** The loaf outside: half its length and breadth at its widest, how square it is seen from above, and how it domes. */
const LOAF = { a: 4.67, b: 3.1, square: 7, belly: 1, rise: 3, dome: 3 };
/** Inside: half its length and breadth, its rounded corners, and the wall between room and chamber. */
const IN = { a: 3.83, b: 2.5, corner: 0.5, lean: 1.4, rise: 2.15, wall: [1.05, 1.35] as V2 };
/** Where the roof lifts off the walls, and how high the walls stand where they are cut away to look in. */
const EAVES = 2.42;
const STUB = 0.25;
const CRUST = 0.065;
const FLOOR = 0.035;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const add = (p: V3, n: V3, by: number): V3 => [p[0] + n[0] * by, p[1] + n[1] * by, p[2] + n[2] * by];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const span = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

// ---- Sheets over a grid, with holes cut in them.

interface Corner {
  at: V3;
  n: V3;
  tone: number;
  cuts: number[];
  uv: V2;
}
interface Sheet {
  surface: SurfaceId;
  part?: string;
  us: readonly number[];
  vs: readonly number[];
  at: (u: number, v: number) => V3;
  tone?: (p: V3, n: V3, u: number, v: number) => number;
  /** A way its outer side faces, at its middle. */
  faces: V3;
  /** Holes: nothing is left where one is below 0, unless it goes to another part or is of another surface. Round a `fine` one, narrower than the grid, the grid is made finer. */
  holes?: readonly { edge: (p: V3, u: number, v: number) => number; to?: string; as?: SurfaceId; fine?: boolean }[];
}

const between = (p: Corner, q: Corner, t: number): Corner => {
  const on = (x: V3, y: V3): V3 => [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)];
  return { at: on(p.at, q.at), n: unit(on(p.n, q.n)), tone: mix(p.tone, q.tone, t), cuts: p.cuts.map((v, m) => mix(v, q.cuts[m]!, t)), uv: [mix(p.uv[0], q.uv[0], t), mix(p.uv[1], q.uv[1], t)] };
};

/** Gathers triangles by surface and part. One grain runs through the whole loaf, so nothing shows where two sheets meet. */
class Dough {
  private readonly heaps = new Map<string, { surface: SurfaceId; part?: string; at: number[]; n: number[]; grain: number[] }>();

  sheet({ surface, part, us, vs, at, tone, faces, holes = [] }: Sheet): void {
    const e = 1e-3;
    const w = us.length;
    // Worked out from the shape a little way along both ways, or back again where it ends.
    const normal = (u: number, v: number, p: V3): V3 | null => {
      for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        const [q, r] = [at(u + i * e, v), at(u, v + j * e)];
        const [a, b] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]] as const;
        const n: V3 = [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
        if (Math.hypot(...n) > 1e-10) return unit([n[0] * i * j, n[1] * i * j, n[2] * i * j]);
      }
      return null;
    };
    const [mu, mv] = [us[w >> 1]! + 0.3 * e, vs[vs.length >> 1]! + 0.3 * e];
    const m = normal(mu, mv, at(mu, mv)) ?? faces;
    const way = m[0] * faces[0] + m[1] * faces[1] + m[2] * faces[2] < 0 ? -1 : 1;
    const corners: Corner[] = [];
    for (const v of vs) for (const u of us) {
      const p = at(u, v);
      const f = normal(u, v, p);
      const n: V3 = f ? [f[0] * way, f[1] * way, f[2] * way] : unit(faces);
      corners.push({ at: p, n, tone: tone ? tone(p, n, u, v) : 1, cuts: holes.map((h) => h.edge(p, u, v)), uv: [u, v] });
    }
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < w; i++) {
      const [a, b, c, d] = [corners[j * w + i]!, corners[j * w + i + 1]!, corners[(j + 1) * w + i + 1]!, corners[(j + 1) * w + i]!];
      for (const t of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) this.finer(way > 0 ? t : [t[0]!, t[2]!, t[1]!], holes, surface, part, 2);
    }
  }

  /** Splits a triangle in four near a narrow hole, up to `times` over, and then cuts the holes out. Its new corners lie on its old edges, so nothing opens. */
  private finer(t: Corner[], holes: NonNullable<Sheet["holes"]>, surface: SurfaceId, part: string | undefined, times: number): void {
    const k = holes.findIndex((h) => h.fine);
    const long = Math.max(...t.map((p, i) => Math.hypot(...t[(i + 1) % 3]!.at.map((n, m) => n - p.at[m]!))));
    if (k < 0 || times === 0 || long < 0.03 || Math.min(...t.map((p) => Math.abs(p.cuts[k]!))) > long * 0.75) return this.cutOut(t, holes, surface, part);
    const half = (p: Corner, q: Corner): Corner => {
      const m = between(p, q, 0.5);
      m.cuts[k] = holes[k]!.edge(m.at, ...m.uv);
      return m;
    };
    const [a, b, c] = t as [Corner, Corner, Corner];
    const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
    for (const s of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) this.finer(s, holes, surface, part, times - 1);
  }

  private cutOut(shape: Corner[], holes: NonNullable<Sheet["holes"]>, surface: SurfaceId, part?: string, from = 0): void {
    let left = shape;
    for (let k = from; k < holes.length && left.length > 2; k++) {
      const [kept, gone]: [Corner[], Corner[]] = [[], []];
      left.forEach((p, i) => {
        const q = left[(i + 1) % left.length]!;
        const [a, b] = [p.cuts[k]!, q.cuts[k]!];
        (a >= 0 ? kept : gone).push(p);
        if (a >= 0 === b >= 0) return;
        const c = between(p, q, a / (a - b));
        kept.push(c);
        gone.push(c);
      });
      const { to, as } = holes[k]!;
      if (as) this.fan(gone, as, part);
      // What goes to another part is cut on by the holes after it: a bite's crust has its flour too.
      else if (to) this.cutOut(gone, holes, surface, to, k + 1);
      left = kept;
    }
    this.fan(left, surface, part);
  }

  private fan(shape: readonly Corner[], surface: SurfaceId, part?: string): void {
    if (shape.length < 3) return;
    const key = `${surface}|${part ?? ""}`;
    if (!this.heaps.has(key)) this.heaps.set(key, { surface, part, at: [], n: [], grain: [] });
    const heap = this.heaps.get(key)!;
    for (let i = 1; i + 1 < shape.length; i++) for (const c of [shape[0]!, shape[i]!, shape[i + 1]!]) {
      heap.at.push(...c.at);
      heap.n.push(...c.n);
      heap.grain.push(c.at[0] + 20, c.at[1] + 20, c.at[2] + 20, c.tone);
    }
  }

  drawn(): Drawn[] {
    return [...this.heaps.values()].map(({ surface, part, at, n, grain }) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
      g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
      g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
      return { surface, ...(part ? { part } : {}), geometry: own(g) };
    });
  }
}

// ---- The loaf's shape.

/** A quarter of the loaf's outline from above, from the middle of its front to the corner, and from there to the middle of its end, evenly along each. */
const ARCS = (() => {
  const { a, b, square: k } = LOAF;
  const corner = 2 ** (-1 / k);
  const arc = (point: (t: number) => V2): ((t: number) => V2) => {
    const n = 400;
    const points = Array.from({ length: n + 1 }, (_, i) => point(i / n));
    const far = [0];
    for (let i = 1; i <= n; i++) far.push(far[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
    return (t) => {
      const want = clamp(t) * far[n]!;
      let [lo, hi] = [0, n];
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (far[m]! <= want) lo = m;
        else hi = m;
      }
      const s = (want - far[lo]!) / (far[hi]! - far[lo]! || 1);
      return [mix(points[lo]![0], points[hi]![0], s), mix(points[lo]![1], points[hi]![1], s)];
    };
  };
  return {
    front: arc((t) => [a * corner * t, b * (1 - (corner * t) ** k) ** (1 / k)]),
    end: arc((t) => [a * (1 - (corner * t) ** k) ** (1 / k), b * corner * t]),
  };
})();

/** A point of the outline from above, for a point (u, v) on the edge of a square from -1 to 1. Inside the square it is the same share of the way out. */
function outline(u: number, v: number): V2 {
  const m = Math.max(Math.abs(u), Math.abs(v)) || 1e-9;
  if (Math.abs(v) >= Math.abs(u)) {
    const [x, z] = ARCS.front(Math.abs(u) / m);
    return [Math.sign(u) * x, Math.sign(v) * z];
  }
  const [x, z] = ARCS.end(Math.abs(v) / m);
  return [Math.sign(u) * x, Math.sign(v) * z];
}

/** How far out from the loaf's middle a point is, seen from above: 1 on its widest outline. */
const outness = (x: number, z: number) => (Math.abs(x / LOAF.a) ** LOAF.square + Math.abs(z / LOAF.b) ** LOAF.square) ** (1 / LOAF.square);

/** The loaf's width at a height, against its widest: it draws in under itself as it does on the oven floor, and domes above. */
function widthAt(y: number): number {
  if (y < LOAF.belly) return 1 - 0.028 * (1 - y) ** 2 - 0.034 * clamp(1 - y / 0.24) ** 2;
  return (1 - clamp((y - LOAF.belly) / LOAF.rise) ** LOAF.dome) ** (1 / LOAF.dome);
}
const heightAt = (m: number) => LOAF.belly + LOAF.rise * (1 - clamp(m) ** LOAF.dome) ** (1 / LOAF.dome);

/** Which way the plain loaf faces at a point on it. */
function facing([x, y, z]: V3): V3 {
  const { a, b, square: k, dome } = LOAF;
  const m = Math.max(1e-6, outness(x, z));
  const plan = (p: number, half: number) => Math.sign(p) * m ** (dome - k) * (Math.abs(p / half) ** (k - 1) / half);
  return unit([plan(x, a), y > LOAF.belly ? (((y - LOAF.belly) / LOAF.rise) ** (dome - 1) / LOAF.rise) : 0, plan(z, b)]);
}

/** A cut across the top, long and pointed as a leaf: its middle, which way it runs, half its length and half its width. */
interface Score {
  x: number;
  z: number;
  way: V2;
  long: number;
  wide: number;
}
const SCORES: readonly Score[] = ([[-2.75, 1.02, 0.62, 1.75, 0.34], [-0.98, 0.72, 0.58, 2.2, 0.42], [0.92, 0.66, 0.56, 2.3, 0.44], [2.62, 0.66, 0.6, 2.0, 0.38]] as const).map(([x, z, turn, long, wide]) => ({ x, z, way: [Math.sin(turn), -Math.cos(turn)], long, wide }));
const halfWidth = (s: Score, t: number) => s.wide * Math.max(0, 1 - t * t) ** 0.8 * (1 + 0.16 * (smooth(t * 5 + s.x, 3, 1) - 0.5) * 2);
/** Where a point is in a cut: along it from -1 to 1, and across it in metres. */
const inScore = (s: Score, x: number, z: number): V2 => {
  const [dx, dz] = [x - s.x, z - s.z];
  return [(dx * s.way[0] + dz * s.way[1]) / s.long, dx * -s.way[1] + dz * s.way[0]];
};
const scoreEdge = (s: Score, x: number, z: number): number => {
  const [t, w] = inScore(s, x, z);
  return Math.abs(w) - halfWidth(s, clamp(t, -1, 1)) + Math.max(0, Math.abs(t) - 1) * s.long;
};

/** How far the crust stands out from the plain loaf: slow swellings, small lumps, and lips along the cuts, higher on one side, where the crust lifted as it baked. */
function swell([x, y, z]: V3): number {
  let out = 0.13 * (smooth(x * 0.55 + 3, y * 0.5, z * 0.55 + 7) - 0.5) + 0.05 * (smooth(x * 1.7, y * 1.7 + 5, z * 1.7) - 0.5) + 0.016 * (smooth(x * 6, y * 6, z * 6 + 2) - 0.5);
  if (y > 1.9) for (const s of SCORES) {
    const [t, w] = inScore(s, x, z);
    if (Math.abs(t) > 1.15) continue;
    const far = Math.abs(w) - halfWidth(s, clamp(t, -1, 1));
    out += mix(0.05, 0.14, step(-0.2, 0.2, w)) * Math.exp(-((Math.max(0, far) / 0.16) ** 2)) * clamp(1.15 - Math.abs(t)) ** 0.6;
  }
  return out;
}
const wallAt = (u: number, v: number, y: number, deep = 0): V3 => {
  const [x, z] = outline(u, v);
  const w = widthAt(y);
  const p: V3 = [x * w, y, z * w];
  return add(p, facing(p), swell(p) - deep);
};
const roofAt = (x: number, z: number, deep = 0): V3 => {
  const p: V3 = [x, heightAt(outness(x, z)), z];
  return add(p, facing(p), swell(p) - deep);
};
/** The front wall's crust at a place on it. */
const frontAt = (x: number, y: number, deep = 0): V3 => {
  const w = widthAt(y);
  const p: V3 = [x, y, LOAF.b * w * (1 - Math.abs(x / (LOAF.a * w)) ** LOAF.square) ** (1 / LOAF.square)];
  return add(p, [0, 0, 1], swell(p) - deep);
};

/** Holes that gas left in the crumb, balls of many sizes cut through wherever the crumb is: how deep one is at a point. */
function pores([x, y, z]: V3, cell: number, odds: number, small: number, large: number, seed: number): number {
  const p = [x / cell, (y * 1.35) / cell, z / cell] as const;
  const c = p.map((n) => Math.floor(n - 0.5)) as [number, number, number];
  let deep = 0;
  for (let k = 0; k < 8; k++) {
    const [i, j, l] = [c[0] + (k & 1), c[1] + ((k >> 1) & 1), c[2] + (k >> 2)];
    const h = hash3(i + seed, j, l);
    if (h > odds) continue;
    const r = (small + (large - small) * hash3(i, j + seed, l) ** 2) / cell;
    const d = (p[0] - i - 0.5 - 0.6 * (hash3(i, j, l + seed) - 0.5)) ** 2 + (p[1] - j - 0.5 - 0.6 * (h / odds - 0.5)) ** 2 + (p[2] - l - 0.5 - 0.6 * (hash3(l, i + seed, j) - 0.5)) ** 2;
    if (d < r * r) deep = Math.max(deep, (r - d / r) * cell);
  }
  return deep;
}
/** The larger holes at a point of the crumb, crowded in some places and scarce in others. The small ones are in its surface. */
const holesAt = (p: V3): number => pores(p, 0.36, 0.32 + 0.7 * smooth(p[0] * 1.3 + 3, p[1] * 1.3, p[2] * 1.3), 0.05, 0.16, 11);
/** How deep the crumb is below its own even face: soft swellings, and holes. */
const crumb = (p: V3): number => 0.075 * (smooth(p[0] * 1.5, p[1] * 1.5 + 4, p[2] * 1.5) - 0.5) + 0.045 * (smooth(p[0] * 4.6, p[1] * 5.5 + 4, p[2] * 4.6) - 0.5) + 0.55 * holesAt(p);
/** Darker down in the holes, and a little in the hollows, where less light comes. */
const crumbTone = (p: V3): number => (0.93 + 0.14 * smooth(p[0] * 1.1, p[1] * 1.3, p[2] * 1.1 + 9)) * (1.07 - 0.14 * smooth(p[0] * 4.6, p[1] * 5.5 + 4, p[2] * 4.6)) * (1 - 0.34 * clamp(holesAt(p) / 0.1));

// ---- The cracks in its crust.

/** A point's own place on the plain loaf: straight in or out from it. */
function onLoaf(p: V3): V3 {
  const over = ([x, y, z]: V3) => (y > LOAF.belly ? (outness(x, z) ** LOAF.dome + ((y - LOAF.belly) / LOAF.rise) ** LOAF.dome) ** (1 / LOAF.dome) - 1 : outness(x, z) - widthAt(y));
  let at = p;
  for (let i = 0; i < 5; i++) {
    const n = facing(at);
    const f = over(at);
    at = add(at, n, (-f * 0.01) / (over(add(at, n, 0.01)) - f || 1));
  }
  return at;
}

interface Crack {
  points: { at: V3; n: V3; wide: number }[];
  low: V3;
  high: V3;
}
/** A crack that wanders over the crust from a point, `long` metres one way, and thins out to nothing. */
function crackFrom(from: V3, way: V3, long: number, wide: number, seed: number): Crack {
  const n = Math.max(3, Math.round(long / 0.12));
  let [p, d] = [onLoaf(from), unit(way)];
  const points: Crack["points"] = [];
  for (let i = 0; i <= n; i++) {
    const out = facing(p);
    points.push({ at: add(p, out, swell(p)), n: out, wide: wide * (0.34 + 0.66 * (1 - i / n) ** 0.7) * (0.75 + 0.5 * hash3(seed, i, 2)) });
    // On along the crust, turning a little, and back towards the way it set out.
    const side: V3 = [out[1] * d[2] - out[2] * d[1], out[2] * d[0] - out[0] * d[2], out[0] * d[1] - out[1] * d[0]];
    const turn = (hash3(seed, i, 9) - 0.5) * 1.5;
    const go = unit(add(d, side, turn));
    p = onLoaf(add(p, go, long / n));
    d = unit(add(go, way, 0.7));
  }
  const most = (k: 0 | 1 | 2, by: 1 | -1) => by * Math.max(...points.map((q) => by * q.at[k])) + by * 0.3;
  return { points, low: [most(0, -1), most(1, -1), most(2, -1)], high: [most(0, 1), most(1, 1), most(2, 1)] };
}
/** From the cuts' ends down the walls, and across the floured crust between them. */
const CRACKS: readonly Crack[] = (() => {
  const end = (i: number, t: 1 | -1): V3 => {
    const s = SCORES[i]!;
    const [x, z] = [s.x + s.way[0] * s.long * t * 0.97, s.z + s.way[1] * s.long * t * 0.97];
    return [x, heightAt(outness(x, z)), z];
  };
  const list: [V3, V3, number, number][] = [
    [end(0, -1), [-0.3, -1, 0], 1.5, 0.03],
    [end(1, -1), [0.05, -1, 0.1], 0.36, 0.03],
    [end(2, -1), [0.12, -1, 0.1], 1.25, 0.036],
    [end(2, -1), [-0.9, -0.5, 0.1], 0.6, 0.022],
    [end(3, -1), [0.2, -1, 0.1], 1.5, 0.034],
    [end(3, 1), [1, -0.6, -0.1], 1.4, 0.03],
    [[4.2, 2.3, 0.9], [0, -1, 0.3], 1.3, 0.034],
    [[2, 3, -2.4], [-0.3, -1, 0], 1.5, 0.034],
    [[-1.6, 3, -2.4], [0.4, -1, 0], 1.3, 0.03],
    [[-4.2, 2.4, -0.3], [0, -1, -0.3], 1.4, 0.034],
  ];
  return list.map(([from, way, long, wide], i) => crackFrom(from, way, long, wide, i + 1));
})();
/** How far a point of the crust is from the nearest crack's edge. */
function crackEdge(p: V3): number {
  let near = 0.3;
  for (const { points, low, high } of CRACKS) {
    if (p[0] < low[0] || p[1] < low[1] || p[2] < low[2] || p[0] > high[0] || p[1] > high[1] || p[2] > high[2]) continue;
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const d = [b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]] as const;
      const t = clamp(((p[0] - a.at[0]) * d[0] + (p[1] - a.at[1]) * d[1] + (p[2] - a.at[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
      near = Math.min(near, Math.hypot(p[0] - a.at[0] - d[0] * t, p[1] - a.at[1] - d[1] * t, p[2] - a.at[2] - d[2] * t) - mix(a.wide, b.wide, t));
    }
  }
  return near;
}
/** What shows down the cracks: brown crust, in a furrow. `inParts`, only where the walls and the roof that go have them. */
function cracks(dough: Dough, inParts = false): void {
  for (const { points } of CRACKS) {
    const n = points.length - 1;
    const m = points[n >> 1]!;
    // The furrow goes with the wall it is in, and over the eaves with the roof.
    const part = m.at[2] > 2.2 && m.at[0] > -3.3 ? "front" : m.at[0] > 3.8 ? "right" : undefined;
    const stands = m.at[0] > 3.8 || m.at[2] < -2.2;
    const holes: Sheet["holes"] = inParts ? [stands ? { edge: (p) => p[1] - EAVES } : { edge: (p) => EAVES - p[1], to: "room-shell" }, BEYOND] : [{ edge: (p) => EAVES - p[1], to: "roof" }];
    dough.sheet({ surface: "whiteCrust", part: inParts ? (part === "front" ? "room-front" : "room-shell") : part, us: span(0, n, n * 2), vs: [-1, 0, 1], at: (u, k) => {
      const i = Math.min(n - 1, Math.floor(u));
      const [a, b, t] = [points[i]!, points[i + 1]!, u - i];
      const out = unit([mix(a.n[0], b.n[0], t), mix(a.n[1], b.n[1], t), mix(a.n[2], b.n[2], t)]);
      const [from, to] = [points[Math.max(0, i - (t < 0.5 ? 1 : 0))]!.at, points[Math.min(n, i + (t < 0.5 ? 1 : 2))]!.at];
      const go = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
      const side = unit([out[1] * go[2] - out[2] * go[1], out[2] * go[0] - out[0] * go[2], out[0] * go[1] - out[1] * go[0]]);
      const p: V3 = [mix(a.at[0], b.at[0], t), mix(a.at[1], b.at[1], t), mix(a.at[2], b.at[2], t)];
      return add(add(p, side, k * (mix(a.wide, b.wide, t) * 1.5 + 0.015)), out, k === 0 ? -0.05 : -0.014);
    }, tone: () => 0.5, faces: m.n, holes });
  }
}

// ---- What is cut out of the front wall.

/** An opening: half its width, its height above its foot, its top corners' radius, and whether it goes down to the floor. */
interface Opening {
  x: number;
  foot: number;
  half: number;
  high: number;
  round: number;
  open: boolean;
}
const DOOR: Opening = { x: -1.6, foot: 0, half: 0.5, high: 1.95, round: 0.4, open: true };
const WINDOW: Opening = { x: 0.46, foot: 1.1, half: 0.3, high: 0.66, round: 0.24, open: false };
/** How much wider the crust is cut than the opening, so that the crumb shows round it from the front. */
const SPLAY = 0.15;

/** How far outside an opening a point is, in the plane it is cut in. */
function outside(o: Opening, x: number, y: number): number {
  const low = o.open ? -9 : o.foot;
  const [cy, hy] = [(o.foot + o.high + low) / 2, (o.foot + o.high - low) / 2];
  const [qx, qy] = [Math.abs(x - o.x) - o.half + o.round, Math.abs(y - cy) - hy + o.round];
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - o.round;
}

/** An opening's edge, `t` metres along it from its left foot over its top, or from its top round, and `out` metres outside it. */
function rim(o: Opening): { long: number; at: (t: number, out: number) => V2 } {
  const { half, high, round: r } = o;
  const bend = (r * Math.PI) / 2;
  const lines: { long: number; at: (t: number, out: number) => V2 }[] = [];
  const line = (x: number, y: number, dx: number, dy: number, long: number) => lines.push({ long, at: (t, out) => [x + dx * t - dy * out, y + dy * t + dx * out] });
  const turn = (x: number, y: number, from: number) => lines.push({ long: bend, at: (t, out) => [x + Math.cos(from - t / r) * (r + out), y + Math.sin(from - t / r) * (r + out)] });
  const low = o.open ? 0 : r;
  line(o.x - half, o.foot + low, 0, 1, high - r - low);
  turn(o.x - half + r, o.foot + high - r, Math.PI);
  line(o.x - half + r, o.foot + high, 1, 0, 2 * (half - r));
  turn(o.x + half - r, o.foot + high - r, Math.PI / 2);
  line(o.x + half, o.foot + high - r, 0, -1, high - r - low);
  if (!o.open) {
    turn(o.x + half - r, o.foot + r, 0);
    line(o.x + half - r, o.foot, -1, 0, 2 * (half - r));
    turn(o.x - half + r, o.foot + r, -Math.PI / 2);
  }
  const long = lines.reduce((n, l) => n + l.long, 0);
  return {
    long,
    at: (t, out) => {
      let left = o.open ? clamp(t, 0, long) : ((t % long) + long) % long;
      for (const l of lines) {
        if (left <= l.long) return l.at(left, out);
        left -= l.long;
      }
      return lines[lines.length - 1]!.at(lines[lines.length - 1]!.long, out);
    },
  };
}

/** A bite: its middle on the front wall, how wide, high and deep it is, and the scoops it was torn out in, each a circle against its size. */
const BITES = [
  { x: -0.54, y: 0.97, w: 0.27, h: 0.23, deep: 0.3, scoops: [[-0.3, 0.12, 0.78], [0.46, 0.2, 0.62], [0.2, -0.34, 0.66]] },
  { x: 0.08, y: 0.67, w: 0.25, h: 0.21, deep: 0.27, scoops: [[0.3, 0.16, 0.76], [-0.42, -0.06, 0.66], [-0.02, 0.4, 0.58]] },
] as const;
type Bite = (typeof BITES)[number];
/** A bite's torn edge at an angle, against its even outline: as far as its farthest scoop goes that way. */
const torn = (b: Bite, a: number) =>
  Math.max(...b.scoops.map(([x, y, r]) => {
    const d = x * Math.cos(a) + y * Math.sin(a);
    return d + Math.sqrt(Math.max(0, d * d - x * x - y * y + r * r));
  })) + 0.08 * (smooth(Math.cos(a) * 6, Math.sin(a) * 6, b.y * 9) - 0.5);
const biteEdge = (b: Bite, x: number, y: number) => {
  const [dx, dy] = [(x - b.x) / b.w, (y - b.y) / b.h];
  return (Math.hypot(dx, dy) - torn(b, Math.atan2(dy, dx))) * b.h;
};

// ---- Colour.

/** The crust's shade: darkest at the foot and on top, and along everything that is cut. */
function crustTone(p: V3): number {
  const [x, y, z] = p;
  let t = mix(0.46, 1.04, step(0, 0.75, y)) * mix(1, 0.7, step(1.9, 3.4, y)) * (0.86 + 0.3 * smooth(x * 0.9, y * 0.9 + 3, z * 0.9));
  if (y > 1.9) for (const s of SCORES) t *= 1 - 0.42 * Math.exp(-((Math.max(0, scoreEdge(s, x, z)) / 0.1) ** 2));
  // Flour, seen from far off, only makes it paler.
  t *= mix(1, 1.4, step(1.5, 3.3, flour(p))) * (1 - 0.25 * Math.exp(-((Math.max(0, crackEdge(p)) / 0.06) ** 2)));
  if (z > 2) for (const o of [DOOR, WINDOW]) t *= 1 - 0.3 * Math.exp(-((Math.max(0, outside(o, x, y) - SPLAY) / 0.07) ** 2));
  return t;
}
/** Flour lies on the loaf's top and shoulders in drifts, and thins out down its sides: how high up the loaf a point is, as the flour has it. */
const flour = (p: V3): number => p[1] + 2 * (smooth(p[0] * 0.8 + 2, p[1] * 0.8, p[2] * 0.8) - 0.5) + 1.1 * (smooth(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) - 0.5) + 0.7 * (smooth(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5);
/** What parts the crust: its cracks, and the flour on it. */
const FLOURED: NonNullable<Sheet["holes"]> = [{ edge: crackEdge, fine: true }, { edge: (p) => 2.75 - flour(p), as: "whiteCrustFloured" }, { edge: (p) => 1.75 - flour(p), as: "whiteCrustDusted" }];

// ---- Inside.

/** The room's and the chamber's outline together: the point of it straight in from a point of the loaf's outline. */
const inOutline = (() => {
  const known = new Map<number, V2>();
  return (u: number, v: number): V2 => {
    const key = Math.round((Math.atan2(v, u) + 4) * 1e6);
    const hit = known.get(key);
    if (hit) return hit;
    const [x, z] = outline(u, v);
    const n = facing([x, 0, z]);
    let [lo, hi] = [0, 1.7];
    for (let i = 0; i < 26; i++) {
      const h = (lo + hi) / 2;
      const [qx, qz] = [Math.abs(x - n[0] * h) - IN.a + IN.corner, Math.abs(z - n[2] * h) - IN.b + IN.corner];
      if (Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) < IN.corner) hi = h;
      else lo = h;
    }
    const at: V2 = [x - n[0] * hi, z - n[2] * hi];
    known.set(key, at);
    return at;
  };
})();
const leanAt = (y: number) => (y < IN.lean ? 1 : (1 - clamp((y - IN.lean) / IN.rise) ** 2.6) ** (1 / 2.6));
/** The wall's inner face, plain. */
const innerAt = (u: number, v: number, y: number): V3 => {
  const [x, z] = inOutline(u, v);
  const k = leanAt(y);
  return [x * k, y, z * k];
};

/** A side of the house: where it runs on the outline's square, how finely it is made outside and in, and which stretches of it can be hidden. */
interface Side {
  name: "front" | "right" | "back" | "left";
  at: (s: number) => V2;
  faces: V3;
  across: number;
  inside: number;
  stretches: readonly (readonly [from: number, to: number, part?: string])[];
}
/** Where the front and the right wall are cut from the corners that stay, on the outline's square. */
const CUT = { front: -0.86, right: -0.82 };
const SIDES: readonly Side[] = [
  { name: "front", at: (s) => [s, 1], faces: [0, 0, 1], across: 94, inside: 60, stretches: [[-1, CUT.front], [CUT.front, 1, "front"]] },
  { name: "right", at: (s) => [1, s], faces: [1, 0, 0], across: 70, inside: 40, stretches: [[-1, CUT.right], [CUT.right, 1, "right"]] },
  { name: "back", at: (s) => [s, -1], faces: [0, 0, -1], across: 84, inside: 126, stretches: [[-1, 1]] },
  { name: "left", at: (s) => [-1, s], faces: [-1, 0, 0], across: 62, inside: 88, stretches: [[-1, 1]] },
];
const away = (v: V3): V3 => [-v[0], -v[1], -v[2]];
/** The crumb of a wall's inner face. */
const innerCrumb = (u: number, v: number, y: number): V3 => {
  const p = innerAt(u, v, y);
  const [x, z] = outline(u, v);
  const near = p[2] > 2 ? clamp(Math.min(outside(DOOR, p[0], p[1]), outside(WINDOW, p[0], p[1])) / 0.12) : 1;
  return add(p, facing([x, 0, z]), crumb(p) * near);
};
/** A point in the wall at a height, through its crust from 0 to 1 and through its crumb from 1 to 2. */
const through = (u: number, v: number, y: number, w: number): V3 => {
  const [p, q] = [wallAt(u, v, y), innerCrumb(u, v, y)];
  const k = CRUST / Math.hypot(q[0] - p[0], q[2] - p[2]);
  const t = w <= 1 ? w * k : mix(k, 1, w - 1);
  return [mix(p[0], q[0], t), y, mix(p[2], q[2], t)];
};
/** How much of the holes a cut face shows across the wall: none at its edges, so that the faces meet. */
const middle = (w: number) => 0.8 * clamp((2 - w) * 6) * clamp((w - 1) * 6);

function walls(dough: Dough): void {
  for (const side of SIDES) for (const [from, to, hides] of side.stretches) {
    const front = side.name === "front";
    const share = (to - from) / 2;
    const cells = (n: number) => span(from, to, Math.max(2, Math.round(n * share)));
    const holes: Sheet["holes"] = front ? [{ edge: (p) => outside(DOOR, p[0], p[1]) - SPLAY }, { edge: (p) => outside(WINDOW, p[0], p[1]) - SPLAY }, ...BITES.map((b) => ({ edge: (p: V3) => biteEdge(b, p[0], p[1]), to: "bites" })), ...FLOURED] : FLOURED;
    // The foot stays when the wall over it is hidden.
    for (const [vs, part] of [[[0, 0.05, 0.11, 0.18, STUB], undefined], [span(STUB, EAVES, 21), hides]] as const) {
      dough.sheet({ surface: "whiteCrust", part, us: cells(side.across), vs, at: (u, y) => wallAt(...side.at(u), y), tone: crustTone, faces: side.faces, holes });
    }
    // Its inner face, all crumb.
    const doors: Sheet["holes"] = front ? [DOOR, WINDOW].map((o) => ({ edge: (p: V3) => outside(o, p[0], p[1]) - 0.012 })) : [];
    const rows = Math.round(2.1 / (front || side.name === "right" ? 0.12 : 0.056));
    for (const [vs, part] of [[span(0, STUB, front ? 3 : 5), undefined], [span(STUB, EAVES, rows), hides]] as const) {
      dough.sheet({ surface: "whiteCrumbWarm", part, us: cells(side.inside), vs, at: (u, y) => innerCrumb(...side.at(u), y), tone: (p) => crumbTone(p) * mix(0.78, 1.08, step(0, 0.5, p[1])), faces: away(side.faces), holes: doors });
    }
    // Out of sight in the wall, so that no light from behind it creeps in along the floor.
    if (!front) for (const [y0, y1, part] of [[-0.05, STUB - 0.09, undefined], [STUB - 0.09, EAVES - 0.12, hides]] as const) {
      dough.sheet({ surface: "whiteCrumb", part, us: cells(48), vs: span(y0, y1, part || y1 > 1 ? 6 : 1), at: (u, y) => through(...side.at(u), Math.max(0, y), 1.3).map((n, k) => (k === 1 ? y : n)) as unknown as V3, faces: away(side.faces) });
    }
    // The wall cut across: a rim of crust, and crumb.
    for (const [y, part] of [[STUB, undefined], [EAVES, hides]] as const) {
      const door: Sheet["holes"] = front && y < 1 ? [{ edge: (p, _u, w) => outside(DOOR, p[0], p[1]) - widening(Math.max(0, w - 1)) - 0.004 }] : [];
      const us = cells(side.across * 0.9);
      dough.sheet({ surface: "whiteCrust", part, us, vs: [0, 1], at: (u, w) => through(...side.at(u), y, w), tone: () => 0.55, faces: [0, 1, 0], holes: door });
      dough.sheet({ surface: "whiteCrumb", part, us, vs: span(1, 2, 7), at: (u, w) => {
        const p = through(...side.at(u), y, w);
        return [p[0], y - Math.max(0, crumb(p)) * middle(w), p[2]];
      }, tone: (p, _n, _u, w) => crumbTone(p) * mix(0.8, 1, step(1, 1.3, w)), faces: [0, 1, 0], holes: door });
    }
  }
  // Where a wall is cut from the corner that stays, and where the front and the right wall meet.
  for (const [u, v, before, after, faces] of [[CUT.front, 1, undefined, "front", [1, 0, 0]], [1, CUT.right, undefined, "right", [0, 0, 1]], [1, 1, "right", "front", [-1, 0, 1]]] as const) {
    for (const [part, way] of [[before, faces], [after, away(faces)]] as const) {
      const into = unit(away(way));
      const vs = span(STUB, EAVES, 30);
      dough.sheet({ surface: "whiteCrust", part, us: [0, 1], vs, at: (w, y) => through(u, v, y, w), tone: () => 0.55, faces: way });
      dough.sheet({ surface: "whiteCrumb", part, us: span(1, 2, 8), vs, at: (w, y) => {
        const p = through(u, v, y, w);
        return add(p, into, Math.max(0, crumb(p)) * middle(w) * clamp((EAVES - y) * 9));
      }, tone: (p, _n, w) => crumbTone(p) * mix(0.8, 1, step(1, 1.3, w)), faces: way });
    }
  }
}

/** How much wider than the opening the cut is, `k` of the way through the wall: a slanting cut, and then straight. */
const widening = (k: number) => SPLAY * clamp(1 - k / 0.5) ** 1.5 + 0.02 * clamp((k - 0.9) / 0.1);

/** The cut through the wall round an opening, the opening that much wider at each depth. */
function reveal(dough: Dough, o: Opening, wall = "front", splay = widening): void {
  const { long, at } = rim(o);
  const cells = (a: number, b: number) => span(a, b, Math.max(2, Math.round((b - a) / 0.065)));
  const bands = o.open ? [[0, STUB, undefined], [STUB, long - STUB, wall], [long - STUB, long, undefined]] as const : [[0, long, wall]] as const;
  const inward = (t: number, k: number): V3 => {
    const [x0, y0] = at(t, SPLAY);
    const [x, y] = at(t, splay(k));
    const z0 = frontAt(x0, y0)[2] - CRUST;
    const back = IN.b * leanAt(y) + 0.006;
    const [xi, yi] = at(t, splay(k) + 1);
    const p: V3 = [x, y, mix(z0, back, k)];
    return add(p, [xi - x, yi - y, 0], Math.max(-0.006, crumb(p)) * clamp(k * 6) * clamp((1 - k) * 8));
  };
  for (const [from, to, part] of bands) {
    const us = cells(from, to);
    const m = (from + to) / 2;
    const [a, b] = [at(m, 0), at(m, 1)];
    const faces: V3 = [a[0] - b[0], a[1] - b[1], 0.2];
    dough.sheet({ surface: "whiteCrust", part, us, vs: [0, 1], at: (t, k) => {
      const [x, y] = at(t, SPLAY + 0.004 * k);
      return frontAt(x, y, -0.004 + k * (CRUST + 0.012));
    }, tone: () => 0.6, faces });
    dough.sheet({ surface: "whiteCrumbWarm", part, us, vs: span(0, 1, 11), at: inward, tone: (p, _n, _t, k) => crumbTone(p) * mix(1.1, 0.92, k), faces });
  }
}

function bites(dough: Dough, wall = "front", round = 60, deep = 13): void {
  for (const b of BITES) {
    // Even in its depth, and torn only towards its edge.
    const at = (a: number, k: number, into: number): V3 => {
      const r = k * mix(1, torn(b, a), clamp(k) ** 1.5);
      return frontAt(b.x + Math.cos(a) * b.w * r, b.y + Math.sin(a) * b.h * r, into);
    };
    const us = span(0, Math.PI * 2, round);
    dough.sheet({ surface: "whiteCrust", part: wall, us, vs: [0, 0.5, 1], at: (a, k) => at(a, 1.03 - 0.15 * k, 0.003 + k * 0.05), tone: (_p, _n, _a, k) => 0.72 - 0.2 * k, faces: [Math.cos(us[Math.round(round * 0.37)]!) * -1, 0, 0.1] });
    dough.sheet({ surface: "whiteCrumbWarm", part: wall, us, vs: span(0.001, 0.9, deep), at: (a, k) => {
      const p = at(a, k, 0.065 + b.deep * Math.max(0, 1 - (k / 0.9) ** 2.6) ** 0.75);
      // Crumb pulled apart is rougher than crumb that is cut.
      const rough = 0.03 * (smooth(p[0] * 11, p[1] * 11, p[2] * 6) - 0.5) + 0.018 * (smooth(p[0] * 26, p[1] * 26, p[2] * 14) - 0.5);
      return add(p, [0, 0, -1], (rough + 0.7 * holesAt(p)) * clamp((0.9 - k) * 5));
    }, tone: (p, _n, a, k) => (1.12 - 0.1 * smooth(p[0] * 11, p[1] * 11, p[2] * 6)) * (1 - 0.7 * (1 - (k / 0.9) ** 3) * (0.72 + 0.28 * Math.sin(a))) * (1 - 0.2 * Math.max(0, Math.sin(a))) * (1 - 0.25 * clamp(holesAt(p) / 0.1)), faces: [0, 0, 1] });
  }
}

/** The roof seen from above, for a point of a square from -1 to 1: its rows run from the top to the eaves, evenly along the crust. */
const roofPlan = (() => {
  const down = (() => {
    const edge = widthAt(EAVES);
    const n = 300;
    const far = [0];
    for (let i = 1; i <= n; i++) far.push(far[i - 1]! + Math.hypot((edge / n) * 3.4, heightAt((edge * i) / n) - heightAt((edge * (i - 1)) / n)));
    return (m: number) => {
      const want = m * far[n]!;
      let i = 1;
      while (i < n && far[i]! < want) i++;
      return (edge * (i - 1 + (want - far[i - 1]!) / (far[i]! - far[i - 1]!))) / n;
    };
  })();
  return (u: number, v: number): V2 => {
    const m = Math.max(Math.abs(u), Math.abs(v));
    const [x, z] = outline(u, v);
    const k = down(m);
    return [x * k, z * k];
  };
})();
function roof(dough: Dough): void {
  const holes: Sheet["holes"] = [...SCORES.map((s) => ({ edge: (p: V3) => scoreEdge(s, p[0], p[2]) })), ...FLOURED];
  dough.sheet({ surface: "whiteCrust", part: "roof", us: span(-1, 1, 98), vs: span(-1, 1, 74), at: (u, v) => roofAt(...roofPlan(u, v)), tone: crustTone, faces: [0, 1, 0], holes });
  // Its underside, which no level looks up at.
  dough.sheet({ surface: "whiteCrumb", part: "roof", us: span(-1, 1, 26), vs: span(-1, 1, 20), at: (u, v) => {
    const m = Math.max(Math.abs(u), Math.abs(v));
    const y = IN.lean + IN.rise * Math.sin(mix(Math.PI / 2, Math.asin((EAVES - IN.lean) / IN.rise), m));
    const p = innerAt(u, v, y);
    return m < 1e-6 ? [0, y, 0] : p;
  }, tone: () => 0.8, faces: [0, -1, 0] });
  for (const s of SCORES) cutAcross(dough, s);
}

/** A cut across the top, burst open: the crust's edge on both sides, and the crumb that rose between them, deepest under the lifted lip. */
function cutAcross(dough: Dough, s: Score, part = "roof", holes: Sheet["holes"] = [], along = 56, across = 10): void {
  const at = (t: number, w: number, deep: number): V3 => roofAt(s.x + s.way[0] * t * s.long - s.way[1] * w, s.z + s.way[1] * t * s.long + s.way[0] * w, deep);
  const ts = span(-0.995, 0.995, along);
  for (const side of [1, -1]) {
    dough.sheet({ surface: "whiteCrust", part, us: ts, vs: [0, 1], at: (t, k) => at(t, side * (halfWidth(s, t) + 0.012 * k), -0.003 + k * (side > 0 ? 0.2 : 0.12)), tone: (_p, _n, _t, k) => mix(0.55, 0.8, k), holes, faces: [side * s.way[1], 0.1, -side * s.way[0]] });
  }
  dough.sheet({ surface: "whiteCrumb", part, holes, us: ts, vs: span(-1, 1, across), at: (t, k) => {
    const w = k * (halfWidth(s, t) + 0.01);
    const deep = 0.1 + 0.11 * step(-0.2, 1, k) - 0.05 * (1 - k * k) * (1 - t * t);
    // Strands pulled across as it opened.
    const strands = 0.05 * (smooth(t * s.long * 7, k * 1.6, s.x) - 0.5) + 0.03 * (smooth(t * s.long * 15, k * 3, s.x + 5) - 0.5);
    const p = at(t, w, deep + strands);
    return add(p, [0, -1, 0], crumb(p) * 0.6);
  }, tone: (p, _n, t, k) => crumbTone(p) * mix(1.08, 0.66, step(0.1, 1, k)) * mix(0.75, 1, step(0, 0.35, 1 - Math.abs(t))), faces: [0, 1, 0] });
}

/** The wall between room and chamber, as a thick slice stood on end: crumb on both faces, crust over its top. */
const GAP: Opening = { x: 1.5, foot: 0, half: 0.45, high: 1.85, round: 0.34, open: true };
function partition(dough: Dough): void {
  const [x0, x1] = IN.wall;
  const ends = IN.b;
  // Seen from +x, so an opening's own x is -z here.
  const edge = (p: V3) => outside(GAP, -p[2], p[1]);
  const top = EAVES - 0.05;
  const faceAt = (x: number, way: number, z: number, y: number): V3 => {
    const p: V3 = [x, y, z];
    const near = clamp(edge(p) / 0.1) * clamp((top - y) * 6);
    return [x - way * (crumb(p) * near + 0.05 * clamp(1 - (top - y) / 0.1) ** 2), y, z];
  };
  for (const [x, way, fine] of [[x1, 1, 1], [x0, -1, 0]] as const) {
    const n = fine ? 0.055 : 0.1;
    for (const [from, to, part] of [[0, STUB, undefined], [STUB, top, "partition"]] as const) dough.sheet({ surface: "whiteCrumbWarm", part, us: span(-ends, ends, Math.round((2 * ends) / n)), vs: span(from, to, Math.max(3, Math.round((to - from) / n))), at: (z, y) => faceAt(x, way, z, y), tone: (p) => crumbTone(p) * mix(0.8, 1.06, step(0, 0.4, p[1])), faces: [way, 0, 0], holes: [{ edge }] });
  }
  // Its end, where the front wall is cut away.
  dough.sheet({ surface: "whiteCrumb", part: "partition", us: span(0, 1, 5), vs: span(STUB, top, 24), at: (k, y) => {
    const p: V3 = [mix(faceAt(x0, -1, ends, y)[0], faceAt(x1, 1, ends, y)[0], k), y, ends];
    return add(p, [0, 0, -1], Math.max(0, crumb(p)) * Math.min(1, 6 * k * (1 - k)) * clamp((top - y) * 6));
  }, tone: crumbTone, faces: [0, 0, 1] });
  dough.sheet({ surface: "whiteCrust", part: "partition", us: span(-ends, ends, 60), vs: span(0, 1, 6), at: (z, k) => {
    const x = mix(x0 + 0.045, x1 - 0.045, k);
    return [x, top - 0.002 + 0.05 * (1 - (2 * k - 1) ** 2) + 0.03 * (smooth(z * 2, k, 4) - 0.5) * Math.min(1, 6 * k * (1 - k)), z];
  }, tone: (p) => 0.7 + 0.2 * smooth(p[2] * 3, 1, 1), faces: [0, 1, 0] });
  dough.sheet({ surface: "whiteCrumb", us: span(-ends, ends, 66), vs: span(0, 1, 5), at: (z, k) => {
    const p: V3 = [mix(faceAt(x0, -1, z, STUB)[0], faceAt(x1, 1, z, STUB)[0], k), STUB, z];
    return [p[0], STUB - crumb(p) * 0.6 * Math.min(1, 6 * k * (1 - k)), z];
  }, tone: crumbTone, faces: [0, 1, 0], holes: [{ edge }] });
  doorwayOf(dough, GAP);
}
/** The cut through that wall round its doorway, all crust. */
function doorwayOf(dough: Dough, gap: Opening, sides = 4, [x0, x1] = IN.wall): void {
  const { long, at } = rim(gap);
  for (const [from, to, part] of [[0, STUB, undefined], [STUB, long - STUB, "partition"], [long - STUB, long, undefined]] as const) {
    const m = (from + to) / 2;
    dough.sheet({ surface: "whiteCrust", part, us: span(from, to, Math.max(2, Math.round((to - from) / 0.08))), vs: span(0, 1, sides), at: (t, k) => {
      const [z, y] = at(t, -0.03 * (1 - (2 * k - 1) ** 2));
      return [mix(x0, x1, k), y, -z];
    }, tone: () => 0.74, faces: [0, at(m, 0)[1] - at(m, 1)[1], at(m, 1)[0] - at(m, 0)[0]] });
  }
}

/** A door: a slab of dark crust, pressed into planks before it was baked. It is made facing +z, its foot at y 0 and its hinge's edge at x 0. `pale` is how much lighter it is than that. */
function leaf(dough: Dough, half: number, high: number, round: number, part: string, place: (p: V3) => V3, faces: V3, pale = 1): void {
  const o: Opening = { x: half, foot: 0, half, high, round, open: true };
  const thick = 0.075;
  const groove = (x: number) => {
    const k = (x / (2 * half)) * 4 + 0.12 * Math.sin(x * 9);
    return 0.022 * Math.exp(-(((k - Math.round(k)) / 0.085) ** 2)) * (k > 0.5 && k < 3.5 ? 1 : 0);
  };
  const tone = (_p: V3, _n: V3, x: number, y: number) => pale * (0.62 + 0.2 * smooth(Math.floor((x / (2 * half)) * 4) * 5.3, y * 1.4, 2)) * (1 - 16 * groove(x)) * (1 - 0.3 * Math.exp(-((outside(o, x, y) / 0.04) ** 2)));
  for (const way of [1, -1]) dough.sheet({ surface: "whiteCrust", part, us: span(0, 2 * half, 34), vs: span(0, high, 11), at: (x, y) => place([x, y, way * (thick / 2 - groove(x) - 0.02 * clamp(1 + outside(o, x, y) / 0.05) ** 2 + 0.01 * (smooth(x * 5, y * 3, way) - 0.5))]), tone, faces: [faces[0] * way, faces[1], faces[2] * way], holes: [{ edge: (_p, x, y) => -outside(o, x, y) }] });
  const { long, at } = rim(o);
  const [a, b] = [place([0, 1, 0]), place([1, 1, 0])];
  // Its edge, in pieces, each of which faces one way.
  for (const [from, to, dx, dy] of [[0, high / 2, -1, 0], [high / 2, long - high / 2, 0, 1], [long - high / 2, long, 1, 0]] as const) dough.sheet({ surface: "whiteCrust", part, us: span(from, to, 14), vs: [-1, 1], at: (t, k) => {
    const [x, y] = at(t, 0);
    return place([x, y, k * (thick / 2 - 0.018)]);
  }, tone: () => 0.5, faces: [(b[0] - a[0]) * dx, dy, (b[2] - a[2]) * dx] });
}

/** A stubby chimney of darker crust, its crumb showing in a ring where its end was cut off. */
const CHIMNEY = { x: -2.72, z: -1.4, r: 0.52, top: 4.42 };
function chimney(dough: Dough, { x: cx, z: cz, r, top } = CHIMNEY, part = "roof", round = 32): void {
  const square = (a: number) => (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2);
  const at = (a: number, out: number, y: number): V3 => {
    const k = out * square(a) * (1 + 0.1 * (smooth(Math.cos(a) * 1.4 + 3, y * 1.6, Math.sin(a) * 1.4) - 0.5));
    return [cx + Math.cos(a) * k + 0.05 * (y - 3.4), y, cz + Math.sin(a) * k];
  };
  const us = span(0, Math.PI * 2, round);
  // It swells where it grew together with the roof, all round, however the roof slopes there.
  dough.sheet({ surface: "whiteCrust", part, us, vs: span(0, 1, 14), at: (a, k) => {
    const foot = roofAt(cx + Math.cos(a) * r * 1.35, cz + Math.sin(a) * r * 1.35)[1] - 0.05;
    const y = mix(foot, top, k);
    return at(a, r * (1.06 - 0.14 * k + 0.1 * Math.exp(-(((top - 0.1 - y) / 0.1) ** 2)) + 0.3 * Math.exp(-(((y - foot) / 0.13) ** 2))), y);
  }, tone: (p) => 0.46 + 0.2 * smooth(p[0] * 4, p[1] * 3, p[2] * 4), faces: [-1, 0, 0] });
  const lip = r * (0.92 + 0.1 * Math.exp(-1));
  dough.sheet({ surface: "whiteCrust", part, us, vs: span(0, 1, 2), at: (a, k) => at(a, lip - 0.05 * k, top + 0.012 * Math.sin(k * Math.PI)), tone: () => 0.5, faces: [0, 1, 0] });
  dough.sheet({ surface: "whiteCrumb", part, us, vs: span(0, 1, 3), at: (a, k) => at(a, lip - 0.05 - 0.12 * k, top - 0.05 * k * k), tone: (p, _n, _a, k) => crumbTone(p) * mix(0.95, 0.5, k), faces: [0, 1, 0] });
  dough.sheet({ surface: "soot", part, us, vs: span(0, 1, 3), at: (a, k) => at(a, (lip - 0.17) * (1 - 0.99 * step(0.5, 1, k)), top - 0.05 - 0.3 * Math.min(1, k * 2)), faces: [0, 1, 0] });
}

/** The floor at a height, the hearth, and the step before the door, `high` over the ground. */
function floor(dough: Dough, level = FLOOR, high = 0.075): void {
  const trodden = (x: number, z: number): V3 => [x, level + 0.012 * (smooth(x * 1.5, 2, z * 1.5) - 0.5) + 0.008 * (smooth(x * 5, 2, z * 5) - 0.5), z];
  const tone = (p: V3) => 0.48 + 0.3 * smooth(p[0] * 0.8, 5, p[2] * 0.8);
  dough.sheet({ surface: "whiteCrust", us: span(-4.05, 4.05, 36), vs: span(-2.72, 2.62, 24), at: trodden, tone, faces: [0, 1, 0], holes: [{ edge: (p) => 0.93 - outness(p[0], p[2]) }] });
  dough.sheet({ surface: "whiteCrust", us: span(DOOR.x - 0.75, DOOR.x + 0.75, 10), vs: span(2.62, 2.9, 3), at: trodden, tone, faces: [0, 1, 0] });
  // The hearth, where the oven stands.
  dough.sheet({ surface: "cutStone", us: span(-1, 1, 12), vs: span(-1, 1, 8), at: (u, v) => {
    const m = Math.max(Math.abs(u), Math.abs(v));
    return [-2.6 + 0.9 * u, level + 0.045 - 0.07 * step(0.93, 1, m) + 0.006 * (smooth(u * 6, 1, v * 6) - 0.5), -1.8 + 0.78 * v];
  }, tone: () => 0.62, faces: [0, 1, 0] });
  // The step: a thick slice laid flat before the door, its crust to the front.
  const slice = (a: number, k: number): V2 => {
    const out = (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (-1 / 3) * k * (1 + 0.05 * (smooth(Math.cos(a) * 2 + 4, 1, Math.sin(a) * 2) - 0.5));
    return [DOOR.x + 0.03 + Math.cos(a) * 0.86 * out, 2.72 + Math.sin(a) * 0.72 * out];
  };
  dough.sheet({ surface: "whiteCrust", us: span(-0.1, Math.PI + 0.1, 34), vs: span(0, 1, 5), at: (a, k) => {
    const [x, z] = slice(a, 1 - 0.025 * step(0.45, 0.8, k) - 0.05 * step(0.7, 1, k) + 0.02 * Math.sin(k * 3));
    return [x, high * Math.min(1, k / 0.7) + 0.012 * step(0.6, 0.9, k), z];
  }, tone: (_p, _n, _a, k) => mix(0.45, 0.72, k), faces: [0, 0.3, 1] });
  dough.sheet({ surface: "whiteCrumb", us: span(-0.1, Math.PI + 0.1, 34), vs: span(0.01, 0.95, 10), at: (a, k) => {
    const [x, z] = slice(a, k);
    return [x, high + 0.006 - 0.25 * Math.max(0, crumb([x, 0.7, z])) * clamp((0.95 - k) * 9), z];
  }, tone: (p) => 0.86 * crumbTone([p[0], 0.7, p[2]]), faces: [0, 1, 0] });
}

/** What fell as the children ate. */
function crumbs(): Drawn[] {
  const out: Drawn[] = [];
  for (let i = 0; i < 22; i++) {
    const h = (k: number) => hash3(i * 3.1, k, 6.4);
    const r = 0.012 + 0.034 * h(1) ** 2;
    const b = BITES[i % 2]!;
    const crust = i % 5 === 0;
    out.push({ surface: crust ? "whiteCrust" : "whiteCrumb", part: "crumbs", geometry: put(ball(r, [1.2, crust ? 0.45 : 0.75, 1], 0.4, 1, 2.2), [b.x + (h(2) - 0.5) * 0.9, r * (crust ? 0.4 : 0.62), 3.12 + 0.5 * h(3) ** 1.4], [0, h(4) * 6, 0]) });
  }
  return out;
}

const HINGE: V3 = [DOOR.x - DOOR.half + 0.012, 0.045, IN.b + 0.05];
const CHAMBER_HINGE: V3 = [IN.wall[1] - 0.05, 0.045, -GAP.x - GAP.half + 0.012];

function house(): Drawn[] {
  const dough = new Dough();
  walls(dough);
  reveal(dough, DOOR);
  reveal(dough, WINDOW);
  bites(dough);
  roof(dough);
  cracks(dough);
  chimney(dough);
  partition(dough);
  floor(dough);
  leaf(dough, DOOR.half - 0.012, DOOR.high - 0.06, DOOR.round - 0.012, "door", ([x, y, z]) => [HINGE[0] + x, HINGE[1] + y, HINGE[2] + z], [0, 0, 1]);
  leaf(dough, GAP.half - 0.012, GAP.high - 0.06, GAP.round - 0.012, "chamber-door", ([x, y, z]) => [CHAMBER_HINGE[0] + z, CHAMBER_HINGE[1] + y, CHAMBER_HINGE[2] + x], [1, 0, 0]);
  const out = dough.drawn();
  // The handles: balls of crust, on both sides.
  for (const way of [1, -1]) {
    out.push({ surface: "whiteCrust", part: "door", geometry: put(ball(0.058, [1, 1, 0.9], 0.12, 2), [HINGE[0] + 0.84, 0.95, HINGE[2] + way * 0.075]) });
    out.push({ surface: "whiteCrust", part: "chamber-door", geometry: put(ball(0.054, [0.9, 1, 1], 0.12, 2), [CHAMBER_HINGE[0] + way * 0.075, 0.92, CHAMBER_HINGE[2] + 0.74]) });
  }
  return [...out, ...sash("front"), ...crumbs()];
}
/** A cross of thin baked sticks in the window. */
function sash(part: string): Drawn[] {
  const { x, foot, half, high } = WINDOW;
  const z = frontAt(x, foot + high / 2)[2] - 0.24;
  return [
    { surface: "whiteCrust", part, geometry: rod([x + 0.01, foot - 0.03, z], [x - 0.008, foot + high + 0.03, z - 0.02], 0.026, 0.024, 8, 0.005) },
    { surface: "whiteCrust", part, geometry: rod([x - half - 0.03, foot + high * 0.53, z + 0.012], [x + half + 0.03, foot + high * 0.5, z + 0.012], 0.025, 0.024, 8, 0.005) },
  ];
}

// ---- The same house in the parts a level hides one by one, seen from its front and its end at -x. It is
// drawn no finer than the camera of a level shows, and without what is out of its sight.

/** The parts besides `body`, which always stands: the back, the far end, the floor and the foot of every wall. */
export type LoafPart = "room-front" | "room-shell" | "chamber-shell" | "partition" | "bite-0" | "bite-1";
/** How far the crumb of the walls that stand lies within the room's edge, so that the deepest of its holes still has the room's light. */
const FACED = 0.09;
/** Where the walls and the roof over the chamber begin: at the room's side of the wall between them. */
const SPLIT = IN.wall[0] - FACED - 0.01;
/** The doorway in that wall, low enough to stoop under. */
const LOW: Opening = { ...GAP, high: 1.6, round: 0.3 };
/** The openings as they are measured, for the building and for what a level hangs in them. */
export const OPENINGS = { door: DOOR, low: LOW, window: WINDOW } as const;
export const MEASURES = { inside: IN, stub: 0.2 } as const;
/** The bites' middles, from the house's own. */
export const BITTEN = BITES.map((b) => ({ x: b.x, y: b.y }));
/** Over the hearth, so that an oven's flue goes up into it. */
const FLUE = { x: -2.6, z: -1.8, r: 0.5, top: 4.35 };
/** Where the walls that go are cut from the corners that stay, on the outline's square. */
const CORNER = { left: -0.84, right: 0.84 };
/** What the front door closes against: how wide the frame round its opening is, and from where to where it lies in the wall. */
const FRAME = { wide: 0.07, from: 2.68, to: 2.77 };
/** The cut round the front door has room for its leaf, which laps over the frame, and slants only at the crust. */
const lapped = (k: number) => FRAME.wide + 0.004 + (SPLAY - FRAME.wide) * clamp(1 - k / 0.22) ** 1.5;

/** Everything at x over the split is the chamber's. */
const BEYOND: NonNullable<Sheet["holes"]>[number] = { edge: (p) => SPLIT - p[0], to: "chamber-shell" };
/** The crust's flour, for a wall that no camera sees close. */
const PLAIN = FLOURED.slice(1);

/** The loaf's edge where the split cuts it across, as z and y: from the foot of its front over its top to the foot of its back. */
function splitOutline(): V2[] {
  const wall = (side: 1 | -1, y: number): V2 => {
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) {
      const u = (lo + hi) / 2;
      if (wallAt(u, side, y)[0] < SPLIT) lo = u;
      else hi = u;
    }
    const p = wallAt(lo, side, y);
    return [p[2], p[1]];
  };
  const over = (z: number): V2 => {
    let x = SPLIT;
    for (let i = 0; i < 5; i++) x += SPLIT - roofAt(x, z)[0];
    // Where it was cut before it was baked, the crumb lies lower than the crust.
    const p = roofAt(x, z, SCORES.some((s) => scoreEdge(s, x, z) < 0) ? 0.2 : 0);
    return [p[2], p[1]];
  };
  const ys = span(-0.3, EAVES, 16);
  const edge = LOAF.b * widthAt(EAVES) * 0.995;
  return [...ys.map((y) => wall(1, y)), ...span(edge, -edge, 60).map(over), ...ys.reverse().map((y) => wall(-1, y))];
}

/** How far inside a closed outline a point is: below 0 outside it. */
function depthIn(outline: readonly V2[], x: number, y: number): number {
  let [near, within] = [Infinity, false];
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]!;
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) within = !within;
  });
  return within ? near : -near;
}

/** The wall between room and chamber: a slice right through the loaf, up to its crust, so that what stands behind it is closed when the room is open. */
function slice(dough: Dough): void {
  const outline = splitOutline();
  const [x0, x1] = IN.wall;
  const gap = (p: V3) => outside(LOW, -p[2], p[1]);
  const face = (z: number, y: number): V3 => {
    const p: V3 = [x0, y, z];
    return [SPLIT + Math.min(FACED, crumb(p) * clamp(gap(p) / 0.1) * clamp((depthIn(outline, z, y) - CRUST) / 0.1)), y, z];
  };
  const tone = (p: V3) => crumbTone(p) * mix(0.8, 1.06, step(0, 0.4, p[1]));
  dough.sheet({ surface: "whiteCrumbWarm", us: span(-IN.b - 0.04, IN.b + 0.04, 58), vs: span(0, STUB, 3), at: face, tone, faces: [-1, 0, 0], holes: [{ edge: gap }] });
  dough.sheet({ surface: "whiteCrumbWarm", part: "partition", us: span(-3.15, 3.15, 72), vs: span(STUB, 4.25, 46), at: face, tone: (p) => (depthIn(outline, p[2], p[1]) < CRUST * 0.8 ? 0.62 : tone(p)), faces: [-1, 0, 0], holes: [{ edge: gap }, { edge: (p) => depthIn(outline, p[2], p[1]) + 0.012 }, { edge: (p) => depthIn(outline, p[2], p[1]) - CRUST, as: "whiteCrust" }] });
  // Its other side, which only keeps the light in.
  dough.sheet({ surface: "whiteCrumbWarm", part: "partition", us: span(-IN.b, IN.b, 10), vs: span(0, EAVES, 5), at: (z, y) => [x1, y, z], faces: [1, 0, 0], holes: [{ edge: gap }] });
  // Its foot, where it is cut away.
  dough.sheet({ surface: "whiteCrumb", us: span(-IN.b, IN.b, 50), vs: span(0, 1, 4), at: (z, k) => {
    const p: V3 = [mix(face(z, STUB)[0], x1, k), STUB, z];
    return [p[0], STUB - crumb(p) * 0.6 * Math.min(1, 6 * k * (1 - k)), z];
  }, tone: crumbTone, faces: [0, 1, 0], holes: [{ edge: gap }] });
  doorwayOf(dough, LOW, 2, [SPLIT, x1]);
}

function shell(dough: Dough): void {
  // The front and the end that face the camera: crust, and a foot that is cut across.
  const [front, right, back, left] = SIDES as readonly [Side, Side, Side, Side];
  const crust = (side: Side, us: readonly number[], vs: readonly number[], part: LoafPart | undefined, holes: Sheet["holes"]) => dough.sheet({ surface: "whiteCrust", part, us, vs, at: (u, y) => wallAt(...side.at(u), y), tone: crustTone, faces: side.faces, holes });
  const cutOver = (side: Side, us: readonly number[], y: number, holes: Sheet["holes"] = [], to = 2) => {
    dough.sheet({ surface: "whiteCrust", us, vs: [0, 1], at: (u, w) => through(...side.at(u), y, w), tone: () => 0.55, faces: [0, 1, 0], holes });
    dough.sheet({ surface: "whiteCrumb", us, vs: span(1, to, 5), at: (u, w) => {
      const p = through(...side.at(u), y, w);
      return [p[0], y - Math.max(0, crumb(p)) * middle(w), p[2]];
    }, tone: (p, _n, _u, w) => crumbTone(p) * mix(0.8, 1, step(1, 1.3, w)), faces: [0, 1, 0], holes });
  };
  const foot = [0, 0.05, 0.11, 0.18, STUB];
  const openings: NonNullable<Sheet["holes"]> = [DOOR, WINDOW].map((o) => ({ edge: (p: V3) => outside(o, p[0], p[1]) - SPLAY }));
  const plugs: NonNullable<Sheet["holes"]> = BITES.map((b, i) => ({ edge: (p: V3) => biteEdge(b, p[0], p[1]), to: `bite-${i}` }));
  crust(front, span(-1, 1, 76), foot, undefined, [...openings, ...FLOURED]);
  crust(front, span(-1, 1, 76), span(STUB, EAVES, 18), "room-front", [...openings, ...plugs, BEYOND, ...FLOURED]);
  cutOver(front, span(-1, 1, 76), STUB, [{ edge: (p, _u, w) => outside(DOOR, p[0], p[1]) - lapped(Math.max(0, w - 1)) }]);
  crust(left, span(CORNER.left, 1, 46), foot, undefined, FLOURED);
  crust(left, span(CORNER.left, 1, 46), span(STUB, EAVES, 18), "room-shell", FLOURED);
  cutOver(left, span(CORNER.left, 1, 46), STUB);
  // The corner between the front and the far end, which goes with the chamber's front.
  crust(right, span(CORNER.right, 1, 5), foot, undefined, PLAIN);
  crust(right, span(CORNER.right, 1, 5), span(STUB, EAVES, 9), "chamber-shell", PLAIN);
  cutOver(right, span(CORNER.right, 1, 5), STUB);
  // The walls that stand: crumb inside, and outside only as much as somebody who walks round needs.
  for (const [side, from, to, out, across] of [[back, -1, 1, 30, 100], [right, -1, CORNER.right, 18, 62], [left, -1, CORNER.left, 5, 6]] as const) {
    crust(side, span(from, to, out), span(0, EAVES, 9), undefined, side === left ? FLOURED : PLAIN);
    dough.sheet({ surface: "whiteCrumbWarm", us: span(from, to, across), vs: span(0, EAVES, 31), at: (u, y) => add(innerCrumb(...side.at(u), y), side.faces, -FACED), tone: (p) => crumbTone(p) * mix(0.78, 1.08, step(0, 0.5, p[1])), faces: away(side.faces) });
    // Out of sight in the wall, so that no light from behind it creeps in along the floor.
    dough.sheet({ surface: "whiteCrumb", us: span(from, to, 24), vs: span(-0.05, EAVES - 0.12, 4), at: (u, y) => {
      const p = through(...side.at(u), Math.max(0, y), 1.3);
      return [p[0], y, p[2]];
    }, faces: away(side.faces) });
    cutOver(side, span(from, to, Math.round(across * 0.8)), EAVES, [], 2.15);
  }
  // Where a wall that goes meets a corner that stays.
  for (const [u, v] of [[-1, CORNER.left], [1, CORNER.right]] as const) {
    const vs = span(STUB, EAVES, 22);
    dough.sheet({ surface: "whiteCrust", us: [0, 1], vs, at: (w, y) => through(u, v, y, w), tone: () => 0.55, faces: [0, 0, 1] });
    dough.sheet({ surface: "whiteCrumb", us: span(1, 2.15, 6), vs, at: (w, y) => add(through(u, v, y, w), [0, 0, -1], Math.max(0, crumb(through(u, v, y, w))) * middle(w) * clamp((EAVES - y) * 9)), tone: (p, _n, w) => crumbTone(p) * mix(0.8, 1, step(1, 1.3, w)), faces: [0, 0, 1] });
  }
  const scored = SCORES.map((s) => ({ edge: (p: V3) => scoreEdge(s, p[0], p[2]) }));
  dough.sheet({ surface: "whiteCrust", part: "room-shell", us: span(-1, 1, 76), vs: span(-1, 1, 56), at: (u, v) => roofAt(...roofPlan(u, v)), tone: crustTone, faces: [0, 1, 0], holes: [...scored, BEYOND, ...FLOURED] });
  for (const s of SCORES) cutAcross(dough, s, "room-shell", [BEYOND], 40, 8);
}

/** The frame round the front door, which stays when its wall is cut away. */
function frame(dough: Dough): void {
  const { long, at } = rim(DOOR);
  const ts = span(0, long, 34);
  const { wide, from, to } = FRAME;
  const face = (z: number, way: 1 | -1) => dough.sheet({ surface: "whiteCrust", us: ts, vs: [0, 1], at: (t, k) => [...at(t, k * wide), z] as V3, tone: (p) => 0.8 + 0.2 * smooth(p[0] * 4, p[1] * 4, 3), faces: [0, 0, way] });
  face(to, 1);
  face(from, -1);
  // Its two edges, in pieces, each of which faces one way.
  for (const [a, b] of [[0, 1.5], [1.5, long - 1.5], [long - 1.5, long]] as const) for (const [out, way] of [[0, -1], [wide, 1]] as const) {
    const m = (a + b) / 2;
    const [p, q] = [at(m, 0), at(m, 1)];
    dough.sheet({ surface: "whiteCrust", us: span(a, b, 12), vs: [from, to], at: (t, z) => [...at(t, out), z] as V3, tone: () => 0.55, faces: [(q[0] - p[0]) * way, (q[1] - p[1]) * way, 0] });
  }
}

// ---- What a level hangs in it.

/** A lock's plate of `metal`, large for its door, with a keyhole through it, its middle at `at` and its face to `way`. What shows in the hole is of `behind`. */
function lock(part: string, [x, y, z]: V3, way: 1 | -1, wide: number, high: number, metal: SurfaceId, behind: SurfaceId): Drawn[] {
  const [w, h, c] = [wide / 2, high / 2, wide * 0.2];
  const plate: V2[] = [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
  const r = wide * 0.23;
  // A round hole over a slot that widens downwards.
  const bow: V2[] = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI * 0.32 + (i / 12) * Math.PI * 1.64;
    return [Math.cos(a) * r, high * 0.1 + Math.sin(a) * r];
  });
  const hole: V2[] = [...bow, [-r * 0.95, -high * 0.3], [r * 0.95, -high * 0.3]];
  return [
    { surface: metal, part, geometry: put(cut(plate, 0.022, [hole], 0.004), [x, y, z + way * 0.011]) },
    { surface: behind, part, geometry: put(cut([[-r * 1.3, -high * 0.34], [r * 1.3, -high * 0.34], [r * 1.3, high * 0.26], [-r * 1.3, high * 0.26]], 0.004), [x, y, z + way * 0.002]) },
  ];
}

/** How wide the front door's leaf is beyond its opening on every side, half its thickness, and where its pin is: so far before it that it goes right back against the wall. */
const LAP = 0.05;
const THICK = 0.0375;
const PIN: V3 = [-DOOR.half, 0, 0.2];
/** Where the lock is on each door, from the middle of its foot. */
export const LOCKS = { front: { x: 0.28, y: 0.98 }, low: { x: 0.27, y: 0.8 } } as const;

function frontDoor(): Drawn[] {
  const dough = new Dough();
  const half = DOOR.half + LAP;
  leaf(dough, half, DOOR.high + LAP - 0.03, DOOR.round + LAP, "leaf", ([x, y, z]) => [x - half, y + 0.03, z], [0, 0, 1], 1.35);
  const { x, y } = LOCKS.front;
  return [
    ...dough.drawn(),
    // It is light indoors, so the hole shines from outside. From inside it is dark, in paler iron.
    ...lock("leaf", [x, y, THICK], 1, 0.22, 0.32, "iron", "paneLit"),
    ...lock("leaf", [x, y, -THICK], -1, 0.22, 0.32, "ironWorn", "soot"),
    // Two straps that hold it.
    ...[0.42, 1.5].map((h): Drawn => ({ surface: "iron", part: "leaf", geometry: put(cut([[-half, -0.035], [0.02, -0.025], [0.09, 0], [0.02, 0.025], [-half, 0.035]], 0.014), [0, h, THICK + 0.006]) })),
  ];
}

function lowDoor(): Drawn[] {
  const dough = new Dough();
  const half = LOW.half - 0.012;
  leaf(dough, half, LOW.high - 0.115, LOW.round - 0.012, "leaf", ([x, y, z]) => [x - half, y + 0.1, z], [0, 0, 1], 1.15);
  const { x, y } = LOCKS.low;
  return [
    ...dough.drawn(),
    ...lock("leaf", [x, y, THICK], 1, 0.18, 0.26, "ironWorn", "soot"),
    // The gold behind it shines under it and a little way out over the floor.
    { surface: "flame", part: "light", geometry: put(cut([[-half, 0], [half, 0], [half, 0.1], [-half, 0.1]], 0.01), [0, 0.012, -0.015]) },
    { surface: "flame", part: "light", geometry: put(cut([[-half, 0], [half, 0], [half - 0.05, 0.055], [-half + 0.05, 0.055]], 0.004), [0, 0.032, 0.03], [Math.PI / 2, 0, 0]) },
  ];
}

/** The crust that covers a bite until somebody takes it, and the crumbs that fall. */
function bite(i: 0 | 1): Drawn[] {
  const b = BITES[i];
  const fell: Drawn[] = [];
  for (let k = 0; k < 11; k++) {
    const h = (n: number) => hash3(k * 3.1 + i * 17, n, 6.4);
    const r = 0.016 + 0.036 * h(1) ** 2;
    const crust = k % 5 === 0;
    fell.push({ surface: crust ? "whiteCrust" : "whiteCrumb", part: "crumbs", geometry: put(ball(r, [1.2, crust ? 0.45 : 0.75, 1], 0.4, 1, 2.2), [(h(2) - 0.5) * 0.7, r * (crust ? 0.4 : 0.62), 0.12 + 0.5 * h(3) ** 1.4], [0, h(4) * 6, 0]) });
  }
  // Its grain is where the building's is, so that no edge shows.
  const crust = partedLoaf().filter((d) => d.part === `bite-${i}`).map((d): Drawn => {
    const g = d.geometry.clone();
    const [at, grain] = [g.getAttribute("position"), g.getAttribute("grain")];
    for (let k = 0; k < at.count; k++) grain.setXYZ(k, at.getX(k), at.getY(k), at.getZ(k));
    return { ...d, part: "crust", geometry: put(g, [-b.x, 0, -LOAF.b]) };
  });
  return [...fell, ...crust];
}

let parted: readonly Drawn[] | null = null;
/** The house in its parts, drawn once: whoever changes a piece takes a copy. */
export function partedLoaf(): readonly Drawn[] {
  if (parted) return parted;
  const dough = new Dough();
  shell(dough);
  reveal(dough, DOOR, "room-front", lapped);
  reveal(dough, WINDOW, "room-front");
  bites(dough, "room-front", 40, 9);
  cracks(dough, true);
  chimney(dough, FLUE, "room-shell", 24);
  slice(dough);
  frame(dough);
  floor(dough, 0.02, 0.035);
  const { x, foot, half, high } = WINDOW;
  const z = frontAt(x, foot + high / 2)[2] - 0.24;
  dough.sheet({ surface: "paneLit", part: "room-front", us: span(x - half - 0.03, x + half + 0.03, 10), vs: span(foot - 0.03, foot + high + 0.03, 10), at: (u, y) => [u, y, z - 0.06], faces: [0, 0, 1], holes: [{ edge: (p) => 0.03 - outside(WINDOW, p[0], p[1]) }] });
  return (parted = [...dough.drawn(), ...sash("room-front")]);
}

// ---- Its states, and what blocks.

const OPEN: V3 = [0, 1.72, 0];
const SHUT = ["whole", "bitten"];
const wall = (x0: number, x1: number, z0: number, z1: number, high = 2.5): BodyBox => ({ at: [(x0 + x1) / 2, high / 2, (z0 + z1) / 2], size: [x1 - x0, high, z1 - z0] });
const hidden = { hidden: true };
const bitten = { bites: hidden };
const ajar = { ...bitten, door: { turn: OPEN, about: HINGE } };
const inside = { ...ajar, roof: hidden, front: hidden, right: hidden };

export const REFERENCES: MadeThing["references"] = [
  { title: "Tin Loaf - one slash in the crust", maker: "Mike Finn", year: "2013", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg", licence: "CC BY 2.0", took: "White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip" },
  { title: "Pains Divers (Campagne)-3-cliche Jean Weber", maker: "inra.dist (Jean Weber)", year: "2017", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Pains_Divers_(Campagne)-3-cliche_Jean_Weber.jpg", licence: "CC BY 2.0", took: "Cuts pointed as leaves, side by side at a slant, through a floured crust" },
  { title: "White bread 800.jpg", maker: "sannse", year: "2004", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:White_bread_800.jpg", licence: "CC BY-SA 3.0", took: "The outline of a white loaf baked without a tin, and its crumbs" },
];

const breadHouse: MadeThing = {
  id: "bread-house",
  name: "House of white bread",
  category: "building",
  settings: ["yard", "road", "forest", "field"],
  draw: house,
  states: {
    whole: { label: "Whole", parts: { crumbs: hidden } },
    bitten: { label: "Two bites out of its wall", parts: bitten, seconds: 0.3 },
    ajar: { label: "Its door open", parts: ajar, seconds: 1.2 },
    inside: { label: "Cut away, to see the room", parts: inside },
    chamber: { label: "Cut away, the chamber open", parts: { ...inside, partition: hidden, "chamber-door": { turn: [0, 1.6, 0], about: CHAMBER_HINGE } }, seconds: 1 },
  },
  body: [
    wall(-3.6, 3.6, -3, -2.5),
    wall(-4.45, -3.83, -2.35, 2.35),
    wall(3.83, 4.45, -2.35, 2.35),
    wall(-3.6, DOOR.x - DOOR.half, 2.5, 3),
    wall(DOOR.x + DOOR.half, 3.6, 2.5, 3),
    // The round corners.
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => wall(...((x < 0 ? [-4.1, -3.64] : [3.64, 4.1]) as [number, number]), ...((z < 0 ? [-2.72, -2.31] : [2.31, 2.72]) as [number, number])))),
    wall(...(IN.wall as [number, number]), -2.5, -GAP.x - GAP.half),
    wall(...(IN.wall as [number, number]), -GAP.x + GAP.half, 2.5),
    { ...wall(DOOR.x - DOOR.half, DOOR.x + DOOR.half, HINGE[2] - 0.04, HINGE[2] + 0.04, 1.95), in: SHUT },
    { ...wall(CHAMBER_HINGE[0] - 0.04, CHAMBER_HINGE[0] + 0.04, -GAP.x - GAP.half, -GAP.x + GAP.half, 1.85), in: ["whole", "bitten", "ajar", "inside"] },
    // The slice before the door and the hearth, both low enough to step onto.
    { at: [DOOR.x, 0.04, 3.28], size: [1.7, 0.08, 0.6] },
    { at: [-2.6, 0.04, -1.8], size: [1.78, 0.08, 1.54] },
    // The doors standing open.
    { ...wall(HINGE[0] - 0.17, HINGE[0] + 0.05, HINGE[2] - 0.97, HINGE[2], 1.95), in: ["ajar", "inside", "chamber"] },
    { ...wall(CHAMBER_HINGE[0], CHAMBER_HINGE[0] + 0.88, CHAMBER_HINGE[2] - 0.06, CHAMBER_HINGE[2] + 0.05, 1.85), in: ["chamber"] },
  ],
  references: REFERENCES,
  changed: "The crumb in the cuts is paler than in the photographs, where it has browned.",
  guessed: "That a loaf is a house at all: its size, its rooms, its door, window and chimney.",
};

/** What the doors and the bites say of what they follow: the first loaf's crust and crumb. */
const partOf: Pick<MadeThing, "category" | "settings" | "references"> = { category: "building", settings: ["yard", "forest"], references: [REFERENCES[0]!] };

const door: MadeThing = {
  ...partOf,
  id: "bread-house-door",
  name: "Front door of the house of white bread",
  draw: frontDoor,
  states: {
    shut: { label: "Shut", seconds: 1 },
    open: { label: "Right back against the wall", parts: { leaf: { turn: [0, -3.08, 0], about: PIN } }, seconds: 1.3 },
  },
  body: [
    { at: [0, DOOR.high / 2, 0], size: [2 * DOOR.half, DOOR.high, 0.12], in: ["shut"] },
    { at: [2 * PIN[0], DOOR.high / 2, 2 * PIN[2]], size: [2 * DOOR.half - 0.02, DOOR.high, 0.1], in: ["open"] },
  ],
  changed: "The loaf's crust is laid in planks.",
  guessed: "The door, its straps, and its lock, whose plate is large so that the keyhole is found from afar.",
};

const chamberDoor: MadeThing = {
  ...partOf,
  id: "bread-house-low-door",
  name: "Low door in the house of white bread",
  draw: lowDoor,
  states: {
    shut: { label: "Shut, with light under it", seconds: 0.8 },
    open: { label: "Open, away from you", parts: { leaf: { turn: [0, 1.55, 0], about: [-LOW.half + 0.03, 0, 0] }, light: hidden }, seconds: 1 },
  },
  body: [
    { at: [0, LOW.high / 2, 0], size: [2 * LOW.half, LOW.high, 0.1], in: ["shut"] },
    { at: [-LOW.half + 0.05, LOW.high / 2, -LOW.half - 0.05], size: [0.1, LOW.high, 2 * LOW.half], in: ["open"] },
  ],
  changed: "The loaf's crust is laid in planks.",
  guessed: "The door, its lock and the light under it.",
};

const biteOf = (i: 0 | 1): MadeThing => ({
  ...partOf,
  id: i ? "bread-house-low-bite" : "bread-house-high-bite",
  name: `${i ? "Lower" : "Higher"} bite in the house of white bread`,
  draw: () => bite(i),
  states: {
    whole: { label: "Whole", parts: { crumbs: hidden } },
    torn: { label: "Torn out: the hole is the wall's own", parts: { crust: hidden }, seconds: 0.25 },
  },
  body: [{ at: [0, BITES[i].y, -0.05], size: [2 * BITES[i].w, 2 * BITES[i].h, 0.1] }],
  changed: "Only the crust over the hole and the crumbs under it: it closes a hole in the building to walk into.",
  guessed: "Where children would tear at such a wall.",
});

export default [breadHouse, door, chamberDoor, biteOf(0), biteOf(1)];
