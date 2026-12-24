// A raw hide, as it comes off the animal: spread out, sewn up into a bag, with a man in it, and slit
// open. Whatever is soft here is laid as a net of points, and a bag's net is let fall and settle
// over what is in it, so that its folds come from its weight and not from a pattern on it.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { MadeThing } from "../contract";
import { ball, bent, own, put, smooth, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

/** A net of points, `w` across and `h` along. A `round` one closes on itself across, as a sack does. */
export interface Net {
  w: number;
  h: number;
  round: boolean;
  /** Three numbers a point, one row across after another. */
  at: Float64Array;
}

/** Lays a net: `place` gives the point for a share across, `u`, and along, `v`. Round, the last point across comes just before the first. */
export function net(w: number, h: number, round: boolean, place: (u: number, v: number) => V3): Net {
  const at = new Float64Array(w * h * 3);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) at.set(place(i / (round ? w : w - 1), j / (h - 1)), (j * w + i) * 3);
  return { w, h, round, at };
}

export const pointOf = (n: Net, i: number, j: number): V3 => {
  const k = (j * n.w + (((i % n.w) + n.w) % n.w)) * 3;
  return [n.at[k]!, n.at[k + 1]!, n.at[k + 2]!];
};

/** Something hard that cloth lies over: a rod with round ends, `r` thick at `a` and `r2` at `b`. */
export interface Solid {
  a: V3;
  b: V3;
  r: number;
  r2?: number;
}

export interface Settling {
  solids?: readonly Solid[];
  /** How many moments it falls for, and how often its threads are pulled straight in each. */
  steps?: number;
  rounds?: number;
  /** How far it falls in a moment, more each moment, in metres. */
  fall?: number;
  /** How stiffly it keeps its own shape against folding, from 0 to 1. */
  stiff?: number;
  /** How hard it is to slide over what it lies on, from 0 to 1. */
  rub?: number;
  /** Points that stay put. */
  pins?: readonly number[];
  /** Points sewn to each other. */
  joins?: readonly (readonly [number, number])[];
  /** Points that lie one above another, the upper first: a bag's two sides, which don't sink into each other. */
  layers?: readonly (readonly [number, number])[];
  /** How far off the solids it lies: its thickness. */
  clear?: number;
}

/** Lets a net fall and settle over solids and the ground. Its threads keep the lengths they have in `cut`, the same net as it was cut and sewn. */
export function settle(n: Net, cutTo: Net, { solids = [], steps = 45, rounds = 7, fall = 0.0035, stiff = 0.25, rub = 0.6, pins = [], joins = [], layers = [], clear = 0.006 }: Settling = {}): Net {
  const { w, h, round } = n;
  const p = Float64Array.from(n.at);
  const before = Float64Array.from(p);
  const links: number[] = [];
  const lengths: number[] = [];
  const holds: number[] = [];
  const link = (a: number, b: number, k: number) => {
    links.push(a * 3, b * 3);
    lengths.push(Math.hypot(cutTo.at[a * 3]! - cutTo.at[b * 3]!, cutTo.at[a * 3 + 1]! - cutTo.at[b * 3 + 1]!, cutTo.at[a * 3 + 2]! - cutTo.at[b * 3 + 2]!));
    holds.push(k);
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = j * w + i;
    const across = (d: number) => (round ? j * w + ((i + d) % w) : i + d < w ? a + d : -1);
    if (across(1) >= 0) link(a, across(1), 1);
    if (across(2) >= 0) link(a, across(2), stiff);
    if (j + 1 < h) {
      link(a, a + w, 1);
      if (across(1) >= 0) {
        link(a, across(1) + w, 0.35);
        link(across(1), a + w, 0.35);
      }
    }
    if (j + 2 < h) link(a, a + 2 * w, stiff);
  }
  const still = new Uint8Array(w * h);
  for (const i of pins) still[i] = 1;
  // This runs millions of times, so nothing in it makes a list, however short.
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < p.length; i += 3) {
      if (still[i / 3]) continue;
      for (let k = 0; k < 3; k++) {
        const was = p[i + k]!;
        p[i + k] = was + (was - before[i + k]!) * 0.9 - (k === 1 ? fall : 0);
        before[i + k] = was;
      }
    }
    for (let round = 0; round < rounds; round++) {
      for (let c = 0; c < lengths.length; c++) {
        const a = links[c * 2]!;
        const b = links[c * 2 + 1]!;
        const dx = p[b]! - p[a]!;
        const dy = p[b + 1]! - p[a + 1]!;
        const dz = p[b + 2]! - p[a + 2]!;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        const k = holds[c]!;
        const sa = still[a / 3] ? 0 : 1;
        const sb = still[b / 3] ? 0 : 1;
        if (sa + sb === 0) continue;
        const pull = (k * (d - lengths[c]!)) / d / (sa + sb);
        p[a]! += dx * pull * sa;
        p[a + 1]! += dy * pull * sa;
        p[a + 2]! += dz * pull * sa;
        p[b]! -= dx * pull * sb;
        p[b + 1]! -= dy * pull * sb;
        p[b + 2]! -= dz * pull * sb;
      }
      for (const [a, b] of joins) {
        for (const k of [0, 2]) p[a * 3 + k] = p[b * 3 + k] = (p[a * 3 + k]! + p[b * 3 + k]!) / 2;
        // Down to the lower of the two, so that nothing is lifted by its own seam.
        p[a * 3 + 1] = p[b * 3 + 1] = Math.min(p[a * 3 + 1]!, p[b * 3 + 1]!);
      }
      keepOut(p, before, solids, clear, rub, still);
      for (const [a, b] of layers) p[a * 3 + 1] = Math.max(p[a * 3 + 1]!, p[b * 3 + 1]! + clear * 3);
    }
  }
  return { w, h, round, at: p };
}

/** Moves points out of the solids and up off the ground, and slows those that touch. */
function keepOut(p: Float64Array, before: Float64Array, solids: readonly Solid[], clear: number, rub: number, still: Uint8Array): void {
  for (let i = 0; i < p.length; i += 3) {
    if (still[i / 3]) continue;
    let touched = false;
    for (const s of solids) {
      const ax = s.a[0];
      const ay = s.a[1];
      const az = s.a[2];
      const ux = s.b[0] - ax;
      const uy = s.b[1] - ay;
      const uz = s.b[2] - az;
      const along = Math.max(0, Math.min(1, ((p[i]! - ax) * ux + (p[i + 1]! - ay) * uy + (p[i + 2]! - az) * uz) / (ux * ux + uy * uy + uz * uz || 1)));
      const r = s.r + ((s.r2 ?? s.r) - s.r) * along + clear;
      const dx = p[i]! - ax - ux * along;
      const dy = p[i + 1]! - ay - uy * along;
      const dz = p[i + 2]! - az - uz * along;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      if (d >= r) continue;
      p[i]! += dx * (r / d - 1);
      p[i + 1]! += dy * (r / d - 1);
      p[i + 2]! += dz * (r / d - 1);
      touched = true;
    }
    if (p[i + 1]! < 0.003) {
      p[i + 1] = 0.003;
      touched = true;
    }
    if (touched) for (let k = 0; k < 3; k++) before[i + k]! += (p[i + k]! - before[i + k]!) * rub;
  }
}

/** Which way each point of a net faces. A round net's faces outwards; another's to the side its points go round to the left, unless `flip`. */
export function facings(n: Net, flip = false): Float64Array {
  const { w, h, round, at } = n;
  const out = new Float64Array(at.length);
  const [a, b, c, x, y] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const face = (i: number, j: number, k: number) => {
    a.fromArray(at, i * 3);
    x.fromArray(at, j * 3).sub(a);
    y.fromArray(at, k * 3).sub(a);
    c.crossVectors(x, y);
    for (const p of [i, j, k]) {
      out[p * 3]! += c.x;
      out[p * 3 + 1]! += c.y;
      out[p * 3 + 2]! += c.z;
    }
  };
  for (let j = 0; j + 1 < h; j++) for (let i = 0; i < (round ? w : w - 1); i++) {
    const [p, q] = [j * w + i, j * w + ((i + 1) % w)];
    face(p, q, p + w);
    face(q, q + w, p + w);
  }
  let turn = flip ? -1 : 1;
  if (round) {
    // Outwards is away from the middle of each ring, for most of the points.
    let sum = 0;
    for (let j = 0; j < h; j++) {
      b.set(0, 0, 0);
      for (let i = 0; i < w; i++) b.add(a.fromArray(at, (j * w + i) * 3));
      b.divideScalar(w);
      for (let i = 0; i < w; i++) sum += a.fromArray(at, (j * w + i) * 3).sub(b).dot(c.fromArray(out, (j * w + i) * 3));
    }
    turn = sum < 0 ? -1 : 1;
  }
  // Where a row shrinks to a point it has no faces of its own, and faces as the nearest row that has.
  const none = (p: number) => Math.hypot(out[p * 3]!, out[p * 3 + 1]!, out[p * 3 + 2]!) < 1e-12;
  const bare = Array.from({ length: w * h }, (_, p) => p).filter(none);
  const has = new Set(bare);
  for (const p of bare) {
    const [i, j] = [p % w, Math.floor(p / w)];
    for (let d = 1; d < h; d++) {
      const from = [p - d * w, p + d * w].flatMap((q) => (q < 0 || q >= w * h ? [] : Array.from({ length: w }, (_, k) => Math.floor(q / w) * w + ((i + k) % w)))).find((q) => !has.has(q));
      if (from === undefined && d < Math.max(j, h - 1 - j)) continue;
      if (from !== undefined) for (let k = 0; k < 3; k++) out[p * 3 + k] = out[from * 3 + k]!;
      break;
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    a.fromArray(out, i);
    const d = a.length() || 1;
    for (let k = 0; k < 3; k++) out[i + k] = (out[i + k]! / d) * turn;
  }
  return out;
}

export interface Skin {
  outside: SurfaceId;
  /** Its other side and the thickness at its edges. Without it the net is one layer, for something shut. */
  inside?: SurfaceId;
  thick?: number;
  part?: string;
  flip?: boolean;
  /** The rows its inside is drawn on: all by default. */
  rows?: readonly [number, number];
  /** How long it is across and along, for the grain, which runs along it. */
  size: V2;
  seed?: number;
}

/** A net as something with two sides and an edge: hide, cloth, felt. */
export function skin(n: Net, { outside, inside, thick = 0.006, part, flip = false, rows, size, seed = 1 }: Skin): Drawn[] {
  const { w, h, round, at } = n;
  const normals = facings(n, flip);
  const across = round ? w : w - 1;
  // Which way round the faces go, for them to face as the normals do.
  let turn = 0;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i + w + 1 < w * h; i += 7) {
    if (!round && i % w === w - 1) continue;
    const q = Math.floor(i / w) * w + ((i + 1) % w);
    a.fromArray(at, i * 3);
    b.fromArray(at, q * 3).sub(a);
    c.fromArray(at, (i + w) * 3).sub(a);
    turn += Math.sign(b.cross(c).dot(a.fromArray(normals, i * 3)));
  }
  const point = (i: number, deep: number): number[] => [0, 1, 2].map((k) => at[i * 3 + k]! - normals[i * 3 + k]! * deep);
  const make = (points: number[], grain: number[], faces: number[], facing: number[] | null): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    if (facing) g.setAttribute("normal", new BufferAttribute(new Float32Array(facing), 3));
    g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
    g.setIndex(faces);
    return own(g);
  };
  const grainAt = (i: number, more = 0): number[] => {
    // Round a net the grain goes round too, so that it meets itself.
    const u = (i % w) / across;
    const v = (Math.floor(i / w) / (h - 1)) * size[1];
    return round ? [Math.cos(u * Math.PI * 2) * (size[0] / 6.28) + seed * 3.1 + more, v + seed * 1.7, Math.sin(u * Math.PI * 2) * (size[0] / 6.28), 1] : [u * size[0] + seed * 3.1 + more, v + seed * 1.7, 0.5, 1];
  };
  const layer = (surface: SurfaceId, deep: number, out: boolean, [from, to]: readonly [number, number]): Drawn => {
    const [points, grain, facing, faces]: number[][] = [[], [], [], []];
    for (let j = from; j <= to; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i;
      points!.push(...point(k, deep));
      grain!.push(...grainAt(k, out ? 0 : 9));
      facing!.push(...[0, 1, 2].map((x) => normals[k * 3 + x]! * (out ? 1 : -1)));
    }
    for (let j = 0; j < to - from; j++) for (let i = 0; i < across; i++) {
      const [p, q] = [j * w + i, j * w + ((i + 1) % w)];
      if (turn >= 0 === out) faces!.push(p, q, p + w, q, q + w, p + w);
      else faces!.push(p, p + w, q, q, p + w, q + w);
    }
    return { surface, geometry: make(points!, grain!, faces!, facing!), ...(part ? { part } : {}) };
  };
  const all: readonly [number, number] = [0, h - 1];
  const drawn = [layer(outside, 0, true, all)];
  if (!inside) return drawn;
  drawn.push(layer(inside, thick, false, rows ?? all));
  // The cut edge between the two sides, wherever the net has one.
  const edges: [number, number][] = [];
  for (let i = 0; i < across; i++) {
    const next = (i + 1) % w;
    if (!rows || rows[0] === 0) edges.push([next, i]);
    if (!rows || rows[1] === h - 1) edges.push([(h - 1) * w + i, (h - 1) * w + next]);
  }
  if (!round) for (let j = 0; j + 1 < h; j++) edges.push([j * w, (j + 1) * w], [(j + 1) * w + w - 1, j * w + w - 1]);
  const [points, grain, faces]: number[][] = [[], [], []];
  for (const [p, q] of edges) {
    if (Math.hypot(at[p * 3]! - at[q * 3]!, at[p * 3 + 1]! - at[q * 3 + 1]!, at[p * 3 + 2]! - at[q * 3 + 2]!) < 1e-6) continue;
    const base = points!.length / 3;
    points!.push(...point(p, 0), ...point(q, 0), ...point(p, thick), ...point(q, thick));
    grain!.push(...grainAt(p), ...grainAt(q), ...grainAt(p, 0.01), ...grainAt(q, 0.01));
    if (turn >= 0) faces!.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    else faces!.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  drawn.push({ surface: inside, geometry: make(points!, grain!, faces!, null), ...(part ? { part } : {}) });
  return drawn;
}

/** A line through `points`, eased between them: a half width along a hide, a bag's girth along its length. */
export function eased(points: readonly V2[]): (x: number) => number {
  return (x) => {
    let i = 1;
    while (i < points.length - 1 && points[i]![0] < x) i++;
    const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
    const t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
    return y0 + (y1 - y0) * t * t * (3 - 2 * t);
  };
}

/** Where a sheet that is flat up to `from` and then rolls up round `r`, as far as `most` radians, has the point `t` along it: how far out, and how high. */
export function rolled(t: number, from: number, r: number, most: number): V2 {
  if (t <= from) return [t, 0];
  const turn = Math.min((t - from) / r, most);
  const on = t - from - turn * r;
  return [from + Math.sin(turn) * r + Math.cos(turn) * Math.max(0, on), r * (1 - Math.cos(turn)) + Math.sin(turn) * Math.max(0, on)];
}

// The hide spread out.

const LONG = 2.2;
const HIDE = 0.009;

/** Half its width along it, from the tail's stub, over the hind legs, the flank and the forelegs, to the neck. */
const HALF = eased([[0, 0.035], [0.17, 0.045], [0.25, 0.22], [0.34, 0.52], [0.41, 0.87], [0.61, 0.89], [0.71, 0.66], [1.05, 0.58], [1.3, 0.62], [1.39, 0.84], [1.57, 0.85], [1.68, 0.46], [1.82, 0.27], [2.02, 0.25], [2.2, 0.2]]);
/** The hind legs point back and the forelegs forward. */
const LEAN = eased([[0.2, 0], [0.4, -0.17], [0.65, -0.17], [0.95, 0], [1.2, 0], [1.38, 0.16], [1.62, 0.16], [1.95, 0]]);
const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

/** Flesh side up: its edges have dried and curl over, showing the hair, and one hind leg lies folded across. */
function spread(): Drawn[] {
  const sheet = net(35, 66, false, (u, v) => {
    const s = v * LONG;
    const side = u < 0.5 ? -1 : 1;
    const ragged = (smooth(s * 14, side * 5, 1) - 0.5) * 0.045 + (smooth(s * 34, side * 3, 7) - 0.5) * 0.02;
    const half = HALF(s) + ragged * Math.min(1, HALF(s) * 3);
    // More points where it bends, near its edge.
    const k = 1 - (1 - Math.abs(u * 2 - 1)) ** 1.35;
    const t = k * half;
    const legs = side > 0 ? bump(s, 0.5, 0.14) : 0;
    const curl = (0.02 + 0.24 * Math.max(0, smooth(s * 3.3 + 1, side * 7, 3) - 0.22)) * (HALF(s) > 0.75 ? 0.4 : 1 - 0.6 * Math.max(0, (HALF(s) - 0.6) / 0.15));
    const from = Math.max(0.02, half - curl) * (1 - legs) + 0.56 * legs;
    const [out, up] = rolled(t, from, 0.034 + 0.02 * smooth(s * 2, side, 9) - legs * 0.008, 0.9 + 2.2 * smooth(s * 3.1, side * 2, 5) * (1 - legs) + legs * 1.75);
    const x = s + LEAN(s) * (Math.abs(out) / 0.86) ** 2 * (HALF(s) > 0.3 ? 1 : HALF(s) / 0.3);
    // The neck's end curls as well.
    const [end, lift] = rolled(x, LONG - 0.13, 0.05, 2.2);
    const z = side * out;
    // It is stiff: it stands off the ground in long low swells, and along the back it is thick.
    const swell = 0.05 * smooth(end * 1.7 + 4, z * 1.9 + 2, 2) + 0.022 * smooth(end * 4.4, z * 5.2, 6) * Math.min(1, half);
    const lie = Math.max(0, swell - 0.028) + 0.012 * Math.exp(-((z / 0.05) ** 2));
    return [end - LONG / 2 - 0.03, HIDE + 0.003 + lie + Math.max(up, lift), z];
  });
  return skin(sheet, { outside: "hideFlesh", inside: "hideHair", thick: HIDE, part: "spread", size: [1.8, LONG] });
}

// The hide as a bag. It lies along x, its head end, which has a gap, at +x.

const BAG = 1.95;
const AROUND = 40;
const ALONG = 46;
const GIRTH = eased([[0, 0.72], [0.12, 0.86], [0.4, 0.98], [0.7, 1], [0.88, 0.86], [1, 0.62]]);

/** How round it is, along it: its foot is sewn shut and flat. */
const FOOT = eased([[0, 0.06], [0.3, 1], [1, 1]]);

const bagOf = (girth: number, high: number, wide: number, middle = high, foot = FOOT): Net =>
  net(AROUND, ALONG, true, (u, v) => {
    const a = u * Math.PI * 2;
    // The first point across is at the top, where the seam is.
    const flat = foot(v);
    const k = GIRTH(v) * girth;
    return [(v - 0.5) * BAG, Math.max(0.012, middle * (0.5 + 0.5 * flat) + Math.cos(a) * high * k * flat), Math.sin(a) * wide * k * (1 + 0.45 * (1 - flat))];
  });

/** The foot of the bag is sewn shut: each point of its upper side to the one below it. */
const footShut: [number, number][] = Array.from({ length: AROUND / 2 - 1 }, (_, k) => k + 1 - AROUND / 4).map((i) => [(i + AROUND) % AROUND, AROUND / 2 - i]);

/** Its upper side and what is under it. */
const twoSides = (w: number): [number, number][] =>
  Array.from({ length: ALONG * w }, (_, k): [number, number] => [k, Math.floor(k / w) * w + ((AROUND * 3) / 2 - (k % w)) % AROUND]).filter(([k]) => k >= w * 3 && Math.min((k % w) % AROUND, AROUND - (k % w)) < AROUND / 4 - 1);

/** Where the leg flaps stick out of the seam: how far along the bag, how long and wide they are, and to which side they fall. */
const FLAPS: readonly [number, number, number, 1 | -1][] = [[0.19, 0.3, 0.2, 1], [0.26, 0.27, 0.18, -1], [0.7, 0.26, 0.18, 1], [0.76, 0.3, 0.19, -1]];

/** The coarse seam along the top, both cut edges standing up, with a thong over and over them, and the leg flaps left hanging from it. */
function seam(bag: Net, part: string, seed: number, until = ALONG - 3): Drawn[] {
  const out: Drawn[] = [];
  const faces = facings(bag);
  const up = (i: number, j: number): V3 => {
    // Which way the bag faces round about, not in one crease.
    const n: [number, number, number] = [0, 0, 0];
    for (let q = -1; q <= 1; q++) for (let p = -2; p <= 2; p++) {
      const k = (Math.min(bag.h - 1, Math.max(0, j + q)) * bag.w + (((i + p) % bag.w) + bag.w) % bag.w) * 3;
      for (let x = 0; x < 3; x++) n[x]! += faces[k + x]!;
    }
    const d = Math.hypot(...n) || 1;
    return [n[0] / d, n[1] / d, n[2] / d];
  };
  /** The bag's own surface, or, `loosely`, what a stiff flap lying over it follows, which passes over its creases. */
  const on = (i: number, v: number, lift: number, loosely = false): V3 => {
    const j = Math.min(bag.h - 1.001, Math.max(0, v));
    const j0 = Math.floor(j);
    const near = (q: number): V3 => {
      if (!loosely) return pointOf(bag, i, q);
      const all = [-2, -1, 0, 1, 2].flatMap((x) => [-1, 0, 1].map((y) => pointOf(bag, i + x, Math.max(0, Math.min(bag.h - 1, q + y)))));
      return [0, 1, 2].map((k) => all.reduce((n, p) => n + p[k]!, 0) / all.length) as unknown as V3;
    };
    const [a, b, n] = [near(j0), near(j0 + 1), up(i, j0)];
    return [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * (j - j0) + n[k]! * lift) as unknown as V3;
  };
  for (const side of [1, -1] as const) {
    const lip = net(3, until + 1, false, (u, v) => {
      const j = 1.5 + v * (until - 1.5);
      const tall = 0.03 + 0.016 * smooth(j * 0.9, seed, side);
      const p = on(0, j, -0.006 + u * tall);
      return [p[0], p[1], p[2] + side * (0.005 + u * u * 0.02 * (0.4 + smooth(j * 0.7, side * 4, seed)))];
    });
    out.push(...skin(lip, { outside: "hideHair", inside: "hideFlesh", thick: 0.007, part, size: [0.05, BAG], flip: side < 0, seed: seed + side }));
  }
  const step = 1.75;
  for (let k = 0; k * step < until - 2.4; k++) {
    const j = 2.2 + k * step + (smooth(k * 2.3, seed, 1) - 0.5) * 0.5;
    const lean = 0.35 + 0.4 * smooth(k * 1.7, seed, 4);
    out.push({ surface: "leather", part, geometry: bent([on(1, j - lean, -0.002), on(0.0, j, 0.047), on(-1, j + lean, -0.002)].map((p, m): V3 => (m === 1 ? p : [p[0], p[1] + 0.004, p[2]])), 0.0065, 4, 4) });
  }
  for (const [v, long, wide, side] of FLAPS) {
    const j = v * (bag.h - 1);
    if (j > until) continue;
    const flap = net(6, 10, false, (u, t) => {
      const round = (t * long) / 0.042;
      const half = wide * (0.72 + 0.28 * Math.cos(t * 2.6)) * (1 + 0.16 * (smooth(t * 5, u * 2, seed + v * 9) - 0.5));
      const along = j + ((u - 0.5) * half * (bag.h - 1)) / BAG + t * 1.6 * (v < 0.5 ? -1 : 1);
      const i = side * round;
      const [a, b] = [Math.floor(i), Math.floor(i) + 1];
      const lift = 0.016 + 0.014 * Math.sin(t * 5 + v * 20) ** 2 + 0.03 * t * t * (1 + Math.cos(u * 6.28)) * 0.5;
      const [p, q] = [on(a, along, lift, true), on(b, along, lift, true)];
      return [0, 1, 2].map((k) => p[k]! + (q[k]! - p[k]!) * (i - a)) as unknown as V3;
    });
    // The hair faces outwards, whichever way it falls.
    out.push(...skin(flap, { outside: "hideHair", inside: "hideFlesh", thick: 0.008, part, size: [wide, long], flip: side > 0, seed: seed + v * 10 }));
  }
  return out;
}

/** Sewn up and empty. The hide is stiff, so it doesn't lie flat. */
function sewn(): Drawn[] {
  const hollow: Solid[] = [
    { a: [-0.78, 0.05, 0.02], b: [0.88, 0.1, 0.21], r: 0.04, r2: 0.085 },
    { a: [-0.78, 0.05, -0.05], b: [0.88, 0.11, -0.2], r: 0.04, r2: 0.1 },
    { a: [0.55, 0.14, 0], b: [0.95, 0.16, 0], r: 0.09, r2: 0.12 },
    ...[-0.2, -0.1, 0, 0.1, 0.2].map((z): Solid => ({ a: [-0.95, 0.018, z], b: [0.6, 0.05, z * 0.9], r: 0.01, r2: 0.045 })),
  ];
  const cutTo = bagOf(0.29, 1, 1, 1, () => 1);
  const bag = settle(bagOf(0.29, 0.62, 1.1, 0.2), cutTo, { solids: hollow, stiff: 0.6, joins: footShut, layers: twoSides(AROUND), clear: HIDE, steps: 40 });
  return [...skin(bag, { outside: "hideHair", inside: "hideFlesh", thick: HIDE, rows: [6, ALONG - 1], part: "sewn", size: [1.8, BAG] }), ...seam(bag, "sewn", 2)];
}

/** The foot of the bag past his feet, where the hide is too stiff to lie flat. */
const PAST: readonly Solid[] = [-0.2, -0.1, 0, 0.1, 0.2].map((z): Solid => ({ a: [-0.97, 0.018, z], b: [-0.5, 0.1, z * 0.8], r: 0.01, r2: 0.06 }));

/** A man lying on his back with his knees drawn up, his head at the gap. */
const LYING: readonly Solid[] = [
  { a: [0.76, 0.19, 0.01], b: [0.82, 0.21, 0.02], r: 0.12, r2: 0.115 },
  { a: [0.45, 0.17, 0.2], b: [0.45, 0.17, -0.2], r: 0.095 },
  { a: [0.38, 0.21, 0], b: [0.02, 0.14, 0], r: 0.15, r2: 0.12 },
  { a: [0.02, 0.15, 0.08], b: [0.02, 0.15, -0.08], r: 0.13 },
  // His elbows, out to each side.
  { a: [0.45, 0.16, 0.22], b: [0.17, 0.13, 0.31], r: 0.06, r2: 0.05 },
  { a: [0.45, 0.16, -0.22], b: [0.18, 0.12, -0.3], r: 0.06, r2: 0.05 },
  // One knee higher than the other.
  { a: [0, 0.16, 0.09], b: [-0.26, 0.52, 0.1], r: 0.085, r2: 0.068 },
  { a: [-0.26, 0.52, 0.1], b: [-0.5, 0.11, 0.1], r: 0.064, r2: 0.05 },
  { a: [0, 0.16, -0.09], b: [-0.32, 0.41, -0.17], r: 0.085, r2: 0.068 },
  { a: [-0.32, 0.41, -0.17], b: [-0.62, 0.1, -0.12], r: 0.064, r2: 0.05 },
  { a: [-0.5, 0.07, 0.1], b: [-0.68, 0.08, 0.12], r: 0.05, r2: 0.04 },
  { a: [-0.62, 0.07, -0.12], b: [-0.8, 0.08, -0.14], r: 0.05, r2: 0.04 },
];

function full(): Drawn[] {
  const bag = settle(bagOf(0.29, 1.12, 1.1, 0.31), bagOf(0.29, 1, 1, 1, () => 1), { solids: [...LYING, ...PAST], stiff: 0.35, joins: footShut, layers: twoSides(AROUND), clear: HIDE, steps: 60, rounds: 8, fall: 0.004 });
  return [...skin(bag, { outside: "hideHair", inside: "hideFlesh", thick: HIDE, rows: [8, ALONG - 1], part: "full", size: [1.8, BAG] }), ...seam(bag, "full", 5), { surface: "hairBrown", part: "full", geometry: put(ball(0.112, [1, 0.95, 0.85], 0.16, 3, 3.5), [0.765, 0.2, 0.015]) }];
}

/** Slit from the gap down past the middle, and empty: the two lips have fallen outwards, and the pale inside shows. */
function slit(): Drawn[] {
  const w = AROUND + 1;
  const wide = eased([[0, 0.02], [0.3, 0.06], [0.42, 0.55], [0.7, 1], [1, 0.95]]);
  const flatly = (v: number, a: number): V3 => {
    const open = wide(v);
    const k = GIRTH(v) * 0.29;
    const flat = FOOT(v);
    const x = (v - 0.5) * BAG;
    // Shut, it is round. Open, it is a trough whose sides lean out.
    const shut: V3 = [x, 0.2 + Math.cos(a) * k * 0.62 * flat, Math.sin(a) * k * 1.1 * (1 + 0.45 * (1 - flat))];
    const t = ((a - Math.PI) / Math.PI) * -1;
    const s = Math.abs(t) * Math.PI * k;
    const side = Math.sign(t);
    const trough: V3 = [x, 0.02 + Math.max(0, s - 0.24) * 0.8, side * (Math.min(s, 0.24) + Math.max(0, s - 0.24) * 0.62)];
    return [x, shut[1] + (trough[1] - shut[1]) * open, shut[2] + (trough[2] - shut[2]) * open];
  };
  const start = net(w, ALONG, false, (u, v) => flatly(v, u * Math.PI * 2));
  const cutTo = net(w, ALONG, false, (u, v) => {
    const k = GIRTH(v) * 0.29;
    return [(v - 0.5) * BAG, 1 + Math.cos(u * Math.PI * 2) * k, Math.sin(u * Math.PI * 2) * k];
  });
  const hollow: Solid[] = [
    { a: [-0.75, 0.05, 0.03], b: [-0.2, 0.08, 0.16], r: 0.04, r2: 0.08 },
    { a: [-0.75, 0.05, -0.04], b: [-0.2, 0.08, -0.16], r: 0.04, r2: 0.08 },
    ...[-0.2, -0.1, 0, 0.1, 0.2].map((z): Solid => ({ a: [-0.95, 0.018, z], b: [-0.2, 0.05, z * 0.9], r: 0.01, r2: 0.045 })),
  ];
  // What holds the sides up as they fall outwards: the hide's own stiffness.
  const under: Solid[] = [
    { a: [0.1, 0.05, 0.37], b: [1.0, 0.04, 0.33], r: 0.085, r2: 0.06 },
    { a: [0.0, 0.04, -0.36], b: [1.0, 0.05, -0.34], r: 0.06, r2: 0.09 },
  ];
  const joins: [number, number][] = footShut.map(([a, b]) => [a, b]);
  for (let j = 0; j < ALONG * 0.36; j++) joins.push([j * w, j * w + w - 1]);
  const bag = settle(start, cutTo, { solids: [...hollow, ...under], stiff: 0.12, joins, layers: twoSides(w).filter(([k]) => k < w * ALONG * 0.36), clear: HIDE, steps: 45 });
  const out = skin(bag, { outside: "hideHair", inside: "hideFlesh", thick: HIDE, part: "cut", size: [1.8, BAG], rows: [9, ALONG - 1] });
  return [...out, ...seam({ ...bag }, "cut", 8, Math.floor(ALONG * 0.34))];
}

const only = (part: string) => Object.fromEntries(["spread", "sewn", "full", "cut"].filter((p) => p !== part).map((p) => [p, { hidden: true }]));

const things: MadeThing[] = [
  {
    id: "raw-hide",
    name: "Raw hide",
    category: "prop",
    settings: ["yard", "forest", "sea"],
    draw: () => [...spread(), ...sewn(), ...full(), ...slit()],
    states: {
      spread: { label: "Spread out", parts: only("spread") },
      sewn: { label: "Sewn up, empty", parts: only("sewn") },
      full: { label: "A man sewn in", parts: only("full") },
      cut: { label: "Slit open", parts: only("cut") },
    },
    body: [
      { at: [0, 0.05, 0], size: [2.1, 0.1, 1.6], in: ["spread"] },
      { at: [0, 0.12, 0], size: [1.9, 0.24, 0.6], in: ["sewn"] },
      { at: [0.35, 0.17, 0], size: [1.2, 0.34, 0.66], in: ["full"] },
      { at: [-0.42, 0.28, 0], size: [0.6, 0.56, 0.6], in: ["full"] },
      { at: [0, 0.1, 0], size: [1.9, 0.2, 0.8], in: ["cut"] },
    ],
    references: [
      { title: "Natural Bridge State Park (30337351644).jpg", maker: "vastateparksstaff", year: "2016", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Natural_Bridge_State_Park_(30337351644).jpg", licence: "CC BY 2.0", took: "The outline with the legs left on, the uneven edge, and the pale curled rim beside the hair" },
      { title: "Fenster Rohhautfüllung Bajuwarenhof Kirchheim 2012-08-05.jpg", maker: "LepoRello", year: "2012", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Fenster_Rohhautf%C3%BCllung_Bajuwarenhof_Kirchheim_2012-08-05.jpg", licence: "CC BY-SA 3.0", took: "The pale yellow of the flesh side" },
    ],
    changed: "The hide in the photograph is a deer's. This one is an ox's or a horse's, larger and thicker.",
    guessed: "The whole bag: its seam, its wide stitches, the leg flaps left hanging from it, how a man lies in it, and how it is slit.",
  },
];

export default things;
