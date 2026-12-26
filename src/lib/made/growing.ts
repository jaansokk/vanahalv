// What grows, for the trees: stems with bark in ridges, branches that fork ever thinner and end in
// twigs, leaves in ragged clumps, and the snow that lies on them. Used by ./things/trees.ts and
// ./things/snow.ts. Each point carries how light it is in its grain, so that a crack in the bark
// and the inside of a crown are darker without a light having to find them.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import { mulberry32 } from "../random";
import { ball, own, put, smooth, type V3 } from "./kit";

export type Random = () => number;
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
/** From 0 at `a` to 1 at `b`, easing at both ends. */
export const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Noise from -1 to 1 that rolls. */
export const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;

/** Makes a piece lighter or darker, by `k`, or by a rule for each of its points. */
export function toned(g: BufferGeometry, k: number | ((x: number, y: number, z: number) => number)): BufferGeometry {
  const at = g.getAttribute("position");
  const grain = g.getAttribute("grain") as BufferAttribute;
  for (let i = 0; i < grain.count; i++) grain.setW(i, grain.getW(i) * (typeof k === "number" ? k : k(at.getX(i), at.getY(i), at.getZ(i))));
  return g;
}

/** A piece from points, faces and how light each point is. Points that faces share are smooth between them. */
export function skin(points: readonly number[], faces: readonly number[], tones: readonly number[], seed: number, grainAt?: readonly number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces as number[]);
  g.computeVertexNormals();
  const random = mulberry32(6011 * (seed + 1));
  const [ox, oy, oz] = [random() * 40, random() * 40, random() * 40];
  const from = grainAt ?? points;
  const grain = new Float32Array(tones.length * 4);
  tones.forEach((t, i) => grain.set([from[i * 3]! + ox, from[i * 3 + 1]! + oy, from[i * 3 + 2]! + oz, t], i * 4));
  g.setAttribute("grain", new BufferAttribute(grain, 4));
  return own(g);
}

export interface StemOptions {
  sides?: number;
  steps?: number;
  seed?: number;
  /** How light it is at a share of its length and an angle. */
  tone?: (t: number, a: number) => number;
  /** How it ends: in a point, or broken off, with the wood showing as a rough dark face. */
  end?: "point" | "broken";
}

/** Where a line runs: its points, and its way, at `n` + 1 even steps, with two directions across it that don't spin. */
function frames(line: readonly V3[], n: number) {
  const curve = new CatmullRomCurve3(line.map((p) => new Vector3(...p)), false, "centripetal");
  curve.arcLengthDivisions = Math.max(20, n * 3);
  const long = curve.getLength();
  const out: { p: V3; way: V3; n: V3; b: V3 }[] = [];
  let across: V3 | null = null;
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n).toArray() as unknown as V3;
    const way = curve.getTangentAt(i / n).toArray() as unknown as V3;
    const seed: V3 = across ?? (Math.abs(way[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]);
    across = unit(plus(seed, way, -dot(seed, way)));
    out.push({ p, way, n: across, b: cross(across, way) });
  }
  return { long, at: out };
}

/**
 * A stem along a line: a trunk, a limb, a root, a twig. `radius` is given a share of its length and
 * an angle, which for an upright stem goes from +x round to +z. Its bark is the shape itself.
 */
export function stem(line: readonly V3[], radius: (t: number, a: number) => number, { sides = 8, steps = 8, seed = 0, tone, end = "point" }: StemOptions = {}): BufferGeometry {
  const { long, at } = frames(line, steps);
  const points: number[] = [];
  const grain: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  at.forEach(({ p, n, b }, i) => {
    const t = i / steps;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const r = radius(t, a);
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      points.push(p[0] + n[0] * c + b[0] * s, p[1] + n[1] * c + b[1] * s, p[2] + n[2] * c + b[2] * s);
      grain.push(c, t * long, s);
      tones.push(tone?.(t, a) ?? 1);
    }
    if (i === steps) return;
    for (let j = 0; j < sides; j++) {
      const [q, r] = [i * sides + j, i * sides + ((j + 1) % sides)];
      faces.push(q, q + sides, r, r, q + sides, r + sides);
    }
  });
  const last = at[steps]!;
  const tip = points.length / 3;
  const r1 = radius(1, 0);
  if (end === "point") {
    const p = plus(last.p, last.way, r1 * 1.5);
    points.push(...p);
    grain.push(0, long, 0);
    tones.push(1);
    for (let j = 0; j < sides; j++) faces.push(steps * sides + j, tip, steps * sides + ((j + 1) % sides));
  } else {
    // Its own ring of points, so that the break has an edge.
    for (let j = 0; j < sides; j++) {
      const k = (steps * sides + j) * 3;
      points.push(points[k]!, points[k + 1]!, points[k + 2]!);
      grain.push(grain[k]!, long, grain[k + 2]!);
      tones.push(0.8);
    }
    const p = plus(last.p, last.way, -r1 * 0.35);
    points.push(...p);
    grain.push(0, long, 0);
    tones.push(0.45);
    for (let j = 0; j < sides; j++) faces.push(tip + j, tip + sides, tip + ((j + 1) % sides));
  }
  return skin(points, faces, tones, seed, grain);
}

/** Bark split in long ridges: how far out it stands at an angle and a height, from 0 in a crack to 1 on a ridge. */
export function ridged(a: number, y: number, count: number, seed: number, twist = 0.25): number {
  const turn = a / (Math.PI * 2);
  const wander = rolls(Math.cos(a) * 1.5 + seed, y * 1.3, Math.sin(a) * 1.5) * 0.9;
  const k = (turn * count + y * twist + wander) % 1;
  const ridge = Math.sin(((k + 1) % 1) * Math.PI) ** 0.6;
  // The ridges break off and join across.
  const broken = smooth(Math.cos(a) * 3 + seed, y * 3.1, Math.sin(a) * 3);
  return ridge * (0.45 + 0.55 * broken);
}

/** A branch: its line, how thick it is at its foot and its tip, and how many forks it is from the trunk. */
export interface Branch {
  line: V3[];
  r0: number;
  r1: number;
  order: number;
  long: number;
  /** How thick its parent is where it starts, since that much of its foot is inside. */
  inside: number;
  broken?: boolean;
}

const lengthOf = (line: readonly V3[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(...plus(p, line[i]!, -1)), 0);

export function branch(line: V3[], r0: number, r1: number, order = 0, inside = r0, broken = false): Branch {
  return { line, r0, r1, order, long: lengthOf(line), inside, broken };
}

/** How thick a branch is at a share of its length. */
export const thickness = (b: Branch, t: number) => b.r1 + (b.r0 - b.r1) * (1 - clamp(t)) ** 0.85;

/** The point at a share of a branch's length, and its way there. */
export function along(b: Branch, t: number): { p: V3; way: V3 } {
  let left = clamp(t) * b.long;
  for (let i = 0; i + 1 < b.line.length; i++) {
    const [p, q] = [b.line[i]!, b.line[i + 1]!];
    const d = plus(q, p, -1);
    const l = Math.hypot(...d);
    if (left <= l || i + 2 === b.line.length) return { p: plus(p, d, Math.min(1, left / l)), way: unit(d) };
    left -= l;
  }
  return { p: b.line[0]!, way: [0, 1, 0] };
}

export interface Sprouting {
  /** How many, and where along the parent they begin. */
  count: number;
  from?: number;
  /** Their angle to the parent, in radians. */
  angle?: readonly [number, number];
  /** How long they are against the parent, and how thick against it where they leave it. */
  long: number;
  thick: number;
  /** How thick a tip is, in metres. */
  tip: number;
  /** How crooked, how much each step turns up, and how much weight bends it down in its first half. */
  crook?: number;
  lift?: number;
  sag?: number;
  steps?: number;
  /** In pairs across from each other, as an ash has them. */
  pairs?: boolean;
  /** How far they keep from pointing at the ground, from 0 to 1. */
  up?: number;
}

/** A line that grows from a point: crooked, bending down under its weight and up to the light at its end. */
export function grown(from: V3, way: V3, long: number, random: Random, { crook = 0.25, lift = 0.15, sag = 0, steps = 5 } = {}): V3[] {
  const line: V3[] = [from];
  let d = unit(way);
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps;
    d = unit([d[0] + (random() - 0.5) * 2 * crook, d[1] + (random() - 0.5) * 2 * crook + lift * u - sag * (1 - u), d[2] + (random() - 0.5) * 2 * crook]);
    line.push(plus(line[i]!, d, long / steps));
  }
  return line;
}

/** The branches that leave a branch. Each starts in the middle of it, so nothing shows where they join. */
export function sprout(b: Branch, random: Random, s: Sprouting): Branch[] {
  const { count, from = 0.25, angle = [0.6, 1], long, thick, tip, up = 0.5, pairs = false } = s;
  const out: Branch[] = [];
  let turn = random() * 6.3;
  for (let i = 0; i < count; i++) {
    const t = from + (0.97 - from) * ((Math.floor(pairs ? i / 2 : i) + 0.25 + 0.5 * random()) / (pairs ? count / 2 : count));
    turn = pairs && i % 2 ? turn + Math.PI : turn + 2.4 + (random() - 0.5) * 0.9;
    const { p, way } = along(b, t);
    const side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const over = cross(side, way);
    const [c, q] = [Math.cos(turn), Math.sin(turn)];
    let out1: V3 = plus([side[0] * c, side[1] * c, side[2] * c], over, q);
    if (out1[1] < 0) out1 = unit([out1[0], out1[1] * (1 - up), out1[2]]);
    const open = mix(angle[0], angle[1], random());
    const d = plus([way[0] * Math.cos(open), way[1] * Math.cos(open), way[2] * Math.cos(open)], out1, Math.sin(open));
    const inside = thickness(b, t);
    const l = b.long * long * (1.15 - 0.65 * t) * (0.65 + 0.7 * random()) + inside;
    out.push(branch(grown(p, d, l, random, s), Math.max(tip * 1.2, inside * thick * (0.8 + 0.3 * random())), tip, b.order + 1, inside));
  }
  return out;
}

/** A branch as wood: thicker where it leaves its parent, as the wood swells there. */
export function wooden(b: Branch, seed: number, sides?: number, steps?: number): BufferGeometry {
  const barked = b.r0 > 0.09;
  const n = sides ?? (barked ? 22 : b.r0 > 0.05 ? 7 : b.r0 > 0.025 ? 4 : 3);
  const bark = (t: number, a: number) => (barked ? ridged(a, t * b.long, 9, seed) : 0.75);
  const m = steps ?? Math.max(2, Math.min(14, Math.round(b.long / (b.r0 > 0.08 ? 0.22 : 0.3))));
  const rough = b.r0 > 0.05;
  return stem(
    b.line,
    (t, a) => {
      const swell = 1 + 0.6 * Math.exp(-Math.max(0, t * b.long - b.inside * 0.8) / (b.r0 * 1.1));
      const knobs = rough ? 1 + 0.16 * rolls(Math.cos(a) * 1.2 + seed, t * b.long * 2.6, Math.sin(a) * 1.2) : 1;
      const r = thickness(b, t) * swell * knobs * (barked ? 0.9 + 0.17 * bark(t, a) : 1);
      // What is inside its parent stays there.
      return t * b.long < b.inside * 0.7 ? Math.min(r, b.inside * 0.8) : r;
    },
    { sides: n, steps: m, seed, end: b.broken ? "broken" : "point", tone: (t, a) => 0.4 + 0.8 * bark(t, a) },
  );
}

/** Many leaves in one piece, each a small bent kite. They take the light as the clump they are in does, not each by itself. */
export class Leaves {
  private readonly points: number[] = [];
  private readonly normals: number[] = [];
  private readonly grain: number[] = [];

  /** `runs` says where in the grain a point is, for leaves that lie along something, as hay does down a stack. */
  constructor(private readonly runs: (p: V3) => V3 = (p) => p) {}

  get size(): number {
    return this.points.length / 9;
  }

  private corner(p: V3, n: V3, tone: number): void {
    this.points.push(...p);
    this.normals.push(...n);
    this.grain.push(...this.runs(p), tone);
  }

  face(a: V3, b: V3, c: V3, n: V3, tones: readonly [number, number, number]): void {
    // Turned to face the way its light says, so that neither side of it goes dark.
    const flat = cross(plus(b, a, -1), plus(c, a, -1));
    const m = unit(n);
    const [q, r, tq, tr] = dot(flat, m) >= 0 ? [b, c, tones[1], tones[2]] : [c, b, tones[2], tones[1]];
    this.corner(a, m, tones[0]);
    this.corner(q, m, tq);
    this.corner(r, m, tr);
  }

  /** A leaf from `at` along `way`, its face to `out`, bent down along its middle and at its tip. `foot` is how light it is where it grows, against the rest. */
  leaf(at: V3, way: V3, out: V3, long: number, wide: number, tone: number, fold = 0.25, foot = 0.7): void {
    const d = unit(way);
    const side = unit(cross(d, out));
    const up = cross(side, d);
    const mid = plus(at, d, long * 0.42);
    const tip = plus(plus(at, d, long), up, -long * 0.18);
    const l = plus(plus(mid, side, wide / 2), up, -wide * fold);
    const r = plus(plus(mid, side, -wide / 2), up, -wide * fold);
    this.face(at, l, tip, plus(out, side, 0.3), [tone * foot, tone, tone * 1.08]);
    this.face(at, r, tip, plus(out, side, -0.3), [tone * foot, tone, tone * 1.08]);
  }

  geometry(seed: number): BufferGeometry {
    const g = new BufferGeometry();
    const random = mulberry32(911 * (seed + 1));
    const [ox, oy, oz] = [random() * 40, random() * 40, random() * 40];
    const grain = new Float32Array(this.grain);
    for (let i = 0; i < grain.length; i += 4) {
      grain[i]! += ox;
      grain[i + 1]! += oy;
      grain[i + 2]! += oz;
    }
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.points), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normals), 3));
    g.setAttribute("grain", new BufferAttribute(grain, 4));
    return own(g);
  }
}

export interface Clump {
  at: V3;
  size: V3;
  /** How many tufts of leaves it has, and how many leaves are in each. */
  tufts: number;
  each?: number;
  leaf: readonly [number, number];
  /** How light it is underneath and on top. */
  tone?: readonly [number, number];
  droop?: number;
}

/**
 * A clump of leaves with a ragged outline. What it gives back is its dark inside, a lump well
 * under the leaves, which keeps the sky from showing through where a crown is thick.
 */
export function clump(leaves: Leaves, random: Random, { at, size, tufts, each = 4, leaf, tone = [0.55, 1.12], droop = 0.25 }: Clump, core = 0.5): BufferGeometry {
  const seed = random() * 90;
  for (let i = 0; i < tufts; i++) {
    const y = 1 - (2 * (i + 0.5)) / tufts;
    const a = i * 2.39996 + (random() - 0.5) * 0.8;
    const h = Math.sqrt(1 - y * y);
    const v: V3 = [Math.cos(a) * h, y, Math.sin(a) * h];
    if (y < -0.45 && random() < 0.45) continue;
    const bulge = 1 + 0.34 * rolls(v[0] * 1.9 + seed, v[1] * 1.9, v[2] * 1.9);
    const k = bulge * (0.7 + 0.38 * random() ** 0.6);
    const p: V3 = [at[0] + v[0] * size[0] * k, at[1] + v[1] * size[1] * k, at[2] + v[2] * size[2] * k];
    const out = unit([v[0] / size[0], v[1] / size[1] + 0.25, v[2] / size[2]]);
    const light = mix(tone[0], tone[1], clamp(0.5 + 0.55 * v[1])) * mix(0.62, 1.06, clamp((k / bulge - 0.7) / 0.38)) * (0.86 + 0.28 * random());
    for (let j = 0; j < each; j++) {
      const w: V3 = [random() - 0.5, random() - 0.5 - droop, random() - 0.5];
      const way = unit(plus(plus([0, 0, 0], unit(w), 1), out, 0.45));
      leaves.leaf(p, way, unit(plus(out, w, 0.5)), leaf[0] * (0.75 + 0.5 * random()), leaf[1] * (0.8 + 0.4 * random()), light);
    }
  }
  return toned(put(ball(1, [size[0] * core, size[1] * core, size[2] * core], 0.42, 2, 2.6), at as V3), tone[0] * 0.42);
}

/**
 * Snow along the top of a branch: thick where it lies level, none where it is steep. It is sunk in
 * the wood at its edges. `deep` is how thick it may lie.
 */
export function snowOn(b: Branch, deep: number, seed: number, from = 0, to = 1): BufferGeometry | null {
  const small = b.r0 < 0.03;
  const steps = Math.max(2, Math.min(18, Math.round((b.long * (to - from)) / (small ? 0.3 : 0.16))));
  const across = small ? 2 : 4;
  const points: number[] = [];
  const faces: number[] = [];
  const tones: number[] = [];
  let lies = false;
  const curve = frames(b.line, 24).at;
  for (let i = 0; i <= steps; i++) {
    const t = mix(from, to, i / steps);
    const f = curve[Math.round(t * 24)]!;
    const k = t * 24 - Math.round(t * 24);
    const g = curve[clamp(Math.round(t * 24) + Math.sign(k), 0, 24)]!;
    const p = plus(f.p, plus(g.p, f.p, -1), Math.abs(k));
    const side = unit(cross(f.way, [0, 1, 0]));
    const up = cross(side, f.way);
    const r = thickness(b, t);
    const level = ease(0.93, 0.62, Math.abs(f.way[1]));
    const patch = ease(-0.55, 0.05, rolls(t * b.long * 1.7 + seed * 3.1, seed, 0));
    const h = deep * Math.min(1, 0.35 + r * 5) * level * patch * (i === 0 || i === steps ? 0.25 : 1) * (0.75 + 0.5 * smooth(t * b.long * 5 + seed, 0, seed));
    if (h > 0.008) lies = true;
    for (let j = 0; j <= across; j++) {
      const a = ((j / across) * 2 - 1) * 1.25;
      const c = Math.cos(a);
      const out = h > 0.004 ? (r + 0.004) * (Math.abs(a) > 1.2 ? 0.9 : 1.02) + h * c ** 0.6 : r * 0.6;
      const w = Math.sin(a) * out * (1 + (h * 0.35) / (r + 0.02));
      points.push(p[0] + side[0] * w + up[0] * c * out, p[1] + side[1] * w + up[1] * c * out, p[2] + side[2] * w + up[2] * c * out);
      tones.push(0.86 + 0.2 * c);
    }
    if (i === steps) continue;
    const w = across + 1;
    for (let j = 0; j < across; j++) {
      const q = i * w + j;
      faces.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
    }
  }
  return lies ? skin(points, faces, tones, seed) : null;
}

/**
 * A bough of a spruce: ragged twigs to both sides of a spine that goes out from `at` along `way`
 * and bends down under its weight. Gives back the spine, for what lies on it.
 */
export function bough(leaves: Leaves, random: Random, at: V3, way: V3, long: number, droop: number, { tufts = 5, wide = 0.36, tone = 1, hang = 0.6, narrow = 0.62, up = [0, 1, 0] as V3 } = {}): V3[] {
  const d = unit(way);
  const side = unit(cross(d, up));
  // The branch bends most in its middle, and its tip lifts a little.
  const spine = (t: number): V3 => {
    const p = plus(at, d, long * t);
    return [p[0], p[1] - droop * long * (1.3 * t ** 1.6 - 0.35 * t ** 4), p[2]];
  };
  for (let i = 0; i < tufts; i++) {
    const t = 0.1 + (0.8 * (i + 0.4 * random())) / tufts;
    const w = long * wide * (0.55 + 1.1 * Math.sin(Math.PI * (0.18 + 0.72 * t)) * 0.75) * (0.75 + 0.5 * random());
    for (const s of [1, -1]) {
      const out = plus(plus([d[0] * 0.75, d[1] * 0.75 - hang * (0.7 + 0.6 * random()), d[2] * 0.75], side, s), up, 0.05);
      leaves.leaf(spine(t), out, unit(plus(plus([up[0], up[1], up[2]], side, s * 0.7), d, 0.35)), w, w * narrow, tone * (0.72 + 0.4 * t) * (0.85 + 0.3 * random()), 0.12);
    }
  }
  leaves.leaf(spine(0.8), plus(d, [0, -droop * 0.9, 0]), unit(plus(up, d, 0.5)), long * 0.26, long * 0.17, tone * 1.1, 0.1);
  return Array.from({ length: 7 }, (_, i) => spine(i / 6));
}

/** Places at about even steps between two. */
export const every = (from: number, to: number, step: number): number[] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
};

/**
 * Snow or loose earth over a grid of points on the ground. `high` says how high it is at a place, and
 * where it is below the ground there is none: so it thins out along a ragged line. `tone` is how light it is,
 * and `here` picks the part of it to make.
 */
export function strewn(xs: readonly number[], zs: readonly number[], high: (x: number, z: number) => number, tone: (x: number, z: number) => number, seed: number, here: (x: number, z: number) => boolean = () => true): BufferGeometry {
  const [nx, nz] = [xs.length - 1, zs.length - 1];
  const points: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  const index = new Map<number, number>();
  const heights: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) heights.push(high(xs[i]!, zs[j]!));
  const point = (i: number, j: number) => {
    const k = j * (nx + 1) + i;
    const known = index.get(k);
    if (known !== undefined) return known;
    const [x, z] = [xs[i]!, zs[j]!];
    points.push(x, Math.max(-0.03, heights[k]!), z);
    tones.push(tone(x, z));
    index.set(k, tones.length - 1);
    return tones.length - 1;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    if (Math.max(heights[k]!, heights[k + 1]!, heights[k + nx + 1]!, heights[k + nx + 2]!) < -0.004 || !here((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2)) continue;
    const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
    // Cut across the shorter way, turn about, so that no ridges line up.
    if ((i + j) % 2) faces.push(a, c, b, b, c, d);
    else faces.push(a, c, d, a, d, b);
  }
  return skin(points, faces, tones, seed);
}
