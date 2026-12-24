// Shingle roof: rows of thin split or sliced shingles nailed over round laths. After photographs of
// an old shingle roof in Helme, southern Estonia, 1962, for the rows and the ridge, and of the
// farmhouse from Lõkova, 1979, for the laths seen from below and the board along the verge. The
// credits are with the buildings that take it (../houseTwoRooms.ts).
//
// Each row is a strip of pieces 10 to 12 cm wide. A piece is one flat face, as thin as a real one,
// tilted so that its lower end lies on the row below. One dark riser under each row's ends shows the
// step, so a piece costs two triangles and little more.

import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { polygonNormal, roofShape, type Point, type Roof, type Segment } from "../../buildings";
import { hash3 } from "../../random";
import { board, merged, polygons, rod, tint, v } from "../shapes";
import type { CoveringMaker, Drawing, SlopeFace } from "./index";

/** Measures in metres: rows, pieces and laths, and how high each lies over the roof's underside. */
const ROW = 0.185;
const PIECE = [0.1, 0.12] as const;
/** How far the lowest row hangs past the roof's edge, and the lowest lath's place up from that edge. */
const EAVE = 0.04;
const LATH = { first: 0.06, apart: 0.37, r: 0.034 } as const;
/** A piece's upper end and its lower end over the underside. The lower lies on the row below. */
const LIFT = { upper: 0.074, lower: 0.102 } as const;
/** How much higher a piece's one side lies than the other, as each lies on its neighbour. */
const LEAN = 0.007;
/** How far one side's top row stands past the ridge. */
const PAST = 0.1;

type Span = readonly [number, number];

/** One slope: a flat frame with `u` along its eave, `w` up the slope and `n` out of it, and how wide it is at each height. */
interface Slope {
  o: Vector3;
  u: Vector3;
  w: Vector3;
  n: Vector3;
  /** Its height along the slope. */
  high: number;
  /** Where it runs along `u` at a height along the slope, followed on in a straight line past its edges. */
  span: (t: number) => Span;
  /** The rise of a slope lifted off its underside: how much further up two lifted slopes meet, for each metre of lift. */
  spread: number;
  polygons: readonly Point[][];
}

function slopeOf(polys: readonly Point[][]): Slope {
  const n = v(polygonNormal(polys[0]!)).normalize();
  const u = new Vector3(0, 1, 0).cross(n).normalize();
  const w = new Vector3().crossVectors(n, u);
  const all = polys.flat().map(v);
  const o = all.reduce((low, p) => (p.dot(w) < low.dot(w) - 1e-6 ? p : low)).clone();
  const flat = polys.map((p) => p.map((q): Span => {
    const d = v(q).sub(o);
    return [d.dot(u), d.dot(w)];
  }));
  const high = Math.max(...flat.flat().map((p) => p[1]));
  const across = (t: number): Span => {
    let [from, to] = [Infinity, -Infinity];
    for (const p of flat)
      p.forEach(([s0, t0], i) => {
        const [s1, t1] = p[(i + 1) % p.length]!;
        if (Math.min(t0, t1) > t + 1e-6 || Math.max(t0, t1) < t - 1e-6) return;
        for (const s of Math.abs(t1 - t0) < 1e-6 ? [s0, s1] : [s0 + ((s1 - s0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))))]) {
          from = Math.min(from, s);
          to = Math.max(to, s);
        }
      });
    return [from, to];
  };
  const span = (t: number): Span => {
    if (t >= 0 && t <= high) return across(t);
    const edge = t < 0 ? 0 : high;
    const [a, b] = [across(edge), across(edge + (t < 0 ? 1 : -1) * high * 0.02)];
    const by = Math.abs(t - edge) / (high * 0.02);
    const [from, to] = [a[0] + (a[0] - b[0]) * by, a[1] + (a[1] - b[1]) * by];
    return from <= to ? [from, to] : [(from + to) / 2, (from + to) / 2];
  };
  return { o, u, w, n, high, span, spread: Math.hypot(n.x, n.z) / Math.max(0.05, n.y), polygons: polys };
}

/** Smooth noise from 0 to 1, for moss and for older and newer stretches of a roof. */
function patches(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (f: number) => f * f * (3 - 2 * f);
  const [fx, fy] = [ease(x - i), ease(y - j)];
  const at = (a: number, b: number) => hash3(a, b, 7.7);
  return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
}

/** The rows of one slope. `past` lets its top row stand up past the ridge. */
function rows(f: Slope, past: boolean): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const at = (s: number, t: number, lift: number) => new Vector3().copy(f.o).addScaledVector(f.u, s).addScaledVector(f.w, t).addScaledVector(f.n, lift);
  const quad = (p: readonly [Vector3, Vector3, Vector3, Vector3], c: readonly [number, number, number]) => {
    const n = new Vector3().subVectors(p[2], p[0]).cross(new Vector3().subVectors(p[3], p[1])).normalize();
    for (const tri of [[0, 1, 2], [0, 2, 3]] as const) {
      // A piece cut to a point at a hip has only one of the two.
      const [a, b, d] = tri.map((i) => p[i]!) as [Vector3, Vector3, Vector3];
      if (new Vector3().subVectors(b, a).cross(new Vector3().subVectors(d, a)).lengthSq() < 1e-12) continue;
      for (const q of [a, b, d]) {
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        col.push(...c);
      }
    }
  };
  const lifted = LIFT.lower * f.spread;
  const width = (t: number) => f.span(t - lifted);
  const top = f.high + lifted;
  const count = Math.max(1, Math.round((top + EAVE) / ROW));
  const each = (top + EAVE) / count;
  const seed = f.o.x * 3.1 + f.o.z * 1.7 + f.n.x * 5 + f.n.z * 11;
  for (let k = 0; k < count; k++) {
    const last = k === count - 1;
    const t0 = -EAVE + k * each;
    const t1 = last ? top + (past ? PAST : 0) : t0 + each + 0.025;
    const [low, high] = [width(t0), width(Math.min(t1, top))];
    const [from, to] = [Math.min(low[0], high[0]), Math.max(low[1], high[1])];
    // Rows lean by turns to the one side and the other, so by turns they catch the light.
    const lean = k % 2 === 0 ? LEAN : -LEAN;
    const row = k % 2 === 0 ? 1.06 : 0.93;
    for (let s = from - hash3(k, seed, 1) * PIECE[0], i = 0; s < to; i++) {
      const r = hash3(k, i, seed);
      const r2 = hash3(i, seed, k + 0.5);
      const end = s + PIECE[0] + (PIECE[1] - PIECE[0]) * r;
      const cut = (x: number, w: Span) => Math.min(w[1], Math.max(w[0], x));
      const [a0, b0, a1, b1] = [cut(s, low), cut(end, low), cut(s, high), cut(end, high)];
      s = end;
      if (b0 - a0 < 1e-3 && b1 - a1 < 1e-3) continue;
      const t = t0 + (r2 - 0.5) * (k === 0 ? 0.006 : 0.02);
      // One in thirty has curled up a little.
      const lift = LIFT.lower + (r2 > 0.967 ? 0.012 : r * 0.004);
      const upper = last ? LIFT.lower : LIFT.upper;
      const mid = (a0 + b0) / 2;
      const moss = Math.max(0, patches(mid * 0.8 + seed, t * 1.1) - 0.56) * 1.05 * (1.15 - (0.5 * t) / top);
      const tone = row * (0.8 + 0.36 * hash3(r, i, k)) * (0.9 + 0.2 * patches(mid * 0.35, t * 0.5 + seed));
      quad([at(a0, t, lift + lean), at(b0, t, lift - lean), at(b1, t1, upper - lean * 0.4), at(a1, t1, upper + lean * 0.4)], [tone * (1 - 0.34 * moss), tone * (1 - 0.18 * moss), tone * (1 - 0.46 * moss)]);
    }
    // What shows between the pieces' ends and the row below.
    const steps = Math.max(1, Math.round((low[1] - low[0]) / 1.2));
    for (let i = 0; i < steps; i++) {
      const [a, b] = [low[0] + ((low[1] - low[0]) * i) / steps, low[0] + ((low[1] - low[0]) * (i + 1)) / steps];
      const base = k === 0 ? 0.06 : LIFT.upper - 0.004;
      quad([at(a, t0 + 0.012, base), at(b, t0 + 0.012, base), at(b, t0 + 0.012, LIFT.lower - 0.002), at(a, t0 + 0.012, LIFT.lower - 0.002)], [0.4, 0.38, 0.36]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

/** The laths under a slope's shingles: thin round poles, seen from below. */
function laths(f: Slope): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  for (let t: number = LATH.first, k = 0; t < f.high - 0.05; t += LATH.apart, k++) {
    const [a, b] = f.span(t);
    if (b - a < 0.2) continue;
    const end = (s: number) => new Vector3().copy(f.o).addScaledVector(f.u, s).addScaledVector(f.w, t).addScaledVector(f.n, LATH.r + 0.001);
    list.push(tint(rod(end(a + 0.03), end(b - 0.03), LATH.r * (0.88 + 0.2 * hash3(k, a, t)), 5), 0.8 + 0.3 * hash3(t, k, b)));
  }
  return list;
}

/** The board on edge along a verge, outside the shingles' ends. `out` is the way out of the roof along the ridge. */
function vergeBoard([low, high]: Segment, n: Vector3, out: Vector3, aside: number): BufferGeometry {
  const up = v(high).sub(v(low)).normalize();
  const place = (p: Point, along: number) => v(p).addScaledVector(up, along).addScaledVector(n, 0.055).addScaledVector(out, 0.014 + aside);
  return tint(board(place(low, -0.07), place(high, 0.05), 0.15, 0.025, out), 1.3);
}

/** What is drawn of some slopes and their verges, each in the surface whose grain runs its way. */
function drawn(slopes: readonly { slope: Slope; past: boolean }[], verges: readonly BufferGeometry[]): Drawing[] {
  const out: Drawing[] = [];
  for (const axis of ["x", "z"] as const) {
    const mine = slopes.filter(({ slope }) => (Math.abs(slope.u.x) >= Math.abs(slope.u.z)) === (axis === "x"));
    if (!mine.length) continue;
    out.push({
      surface: axis === "x" ? "shinglesX" : "shinglesZ",
      // The rows, and the undersides of their upper ends, between the laths.
      geometry: merged(mine.flatMap(({ slope, past }) => [rows(slope, past), tint(polygons(slope.polygons, 0.066), 0.62)])),
    });
    out.push({ surface: axis === "x" ? "boardsX" : "boardsZ", geometry: merged(mine.flatMap(({ slope }) => laths(slope))) });
  }
  if (verges.length) out.push({ surface: "boards", geometry: merged(verges) });
  return out;
}

/** A roof's faces by the slope they lie in: a hip with a gablet has two on each long side. */
function bySlope(faces: readonly Point[][]): Point[][][] {
  const groups = new Map<string, Point[][]>();
  for (const face of faces) {
    const n = v(polygonNormal(face)).normalize();
    const key = [n.x, n.y, n.z].map((c) => Math.round(c * 100)).join();
    groups.set(key, [...(groups.get(key) ?? []), face]);
  }
  return [...groups.values()];
}

export const shingle: CoveringMaker = {
  roof: (roof: Roof) => {
    const shape = roofShape(roof);
    const slopes = bySlope(shape.faces).map(slopeOf);
    const verges = shape.verges.map((s) => {
      const across = s[0][2] - roof.cz;
      const side = slopes.find((f) => Math.abs(f.u.x) > 0.5 && f.n.z * across > 0)!;
      return vergeBoard(s, side.n, new Vector3(Math.sign(s[0][0] - roof.cx), 0, 0), across > 0 ? 0.003 : 0);
    });
    // The front side's top row stands past the other's.
    return drawn(slopes.map((slope) => ({ slope, past: Math.abs(slope.u.x) > 0.5 && slope.n.z > 0 })), verges);
  },
  slope: (face: SlopeFace) => {
    const f = slopeOf([[...face]]);
    const verges = ([[face[0], face[3], -1], [face[1], face[2], 1]] as const).flatMap(([low, high, side]) => {
      const lean = v(high).sub(v(low)).normalize().dot(f.u);
      return Math.abs(lean) < 0.1 ? [vergeBoard([low, high], f.n, f.u.clone().multiplyScalar(side), f.n.x + f.n.z > 0 ? 0.003 : 0)] : [];
    });
    return drawn([{ slope: f, past: false }], verges);
  },
};

/**
 * Shingles over the faces of a roof of any shape, wound so that each faces up and out, as a round
 * end made of many narrow ones (../roundHip.ts). The faces that reach the ridge on `past`'s side have a top row
 * that stands past the other's.
 */
export const shingleFaces = (faces: readonly Point[][], past: (n: Vector3) => boolean): Drawing[] => drawn(bySlope(faces).map(slopeOf).map((slope) => ({ slope, past: past(slope.n) })), []);
