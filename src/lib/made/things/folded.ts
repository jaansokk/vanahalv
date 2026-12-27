// A forest folded across the road: its floor taken like a sheet and rolled over itself, trees and
// all. She walks up on to the fold, jumps from its lip over the gap, and walks down the far side.
// The trees and the grass tufts are the pond's too (./pond.ts).

import { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ball, bent, cut, grained, merged, own, put, rod, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";

/** Triangles with normals of their own, so leaves and grass take the light as a mass and not each by itself. */
function shaped(points: readonly V3[], normals: readonly V3[], seed: number, spread = 0.12): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals.flatMap(([x, y, z]) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  })), 3));
  return own(grained(g, seed, spread));
}

/** One bough of a spruce, out along +x from the trunk: a drooping spine with ragged twigs hanging to both sides of it. */
function bough(long: number, droop: number, random: () => number, points: V3[], normals: V3[], angle: number, y: number): void {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const add = (p: V3, n: V3) => {
    points.push([p[0] * c - p[2] * s, p[1] + y, p[0] * s + p[2] * c]);
    normals.push([n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c]);
  };
  const spine = (t: number): V3 => [long * t, -droop * long * (1.25 * t ** 1.5 - 0.3 * t ** 4), 0];
  const N = 4;
  for (let i = 0; i < N; i++) {
    const [t0, t1] = [0.06 + (0.94 * i) / N, 0.06 + (0.94 * (i + 1)) / N];
    const [a, b] = [spine(t0), spine(t1)];
    for (const side of [1, -1]) {
      // A twig's fan: from the spine out and down, its tip a little further along than its foot.
      const wide = long * [0.3, 0.34, 0.24, 0.12][i]! * (0.75 + 0.5 * random());
      const tip = spine(Math.min(1.05, t1 + 0.1 + 0.08 * random()));
      const out: V3 = [tip[0], tip[1] - wide * (0.45 + 0.4 * random()), side * wide];
      const mid: V3 = [a[0] + (b[0] - a[0]) * 0.35, a[1] - wide * 0.35, side * wide * 0.72];
      const up: V3 = [0.35, 0.95, side * 0.1];
      const over: V3 = [0.5, 0.45, side * 0.8];
      add(a, up); add(side > 0 ? mid : b, side > 0 ? over : up); add(side > 0 ? b : mid, side > 0 ? up : over);
      add(b, up); add(side > 0 ? mid : out, over); add(side > 0 ? out : mid, over);
    }
  }
}

/**
 * A spruce `high` metres tall, standing at the origin: boughs in whorls that droop like ragged
 * skirts, longest at the bottom, on a trunk bare for `bare` of its height.
 */
export function spruce(high: number, seed: number, bare = 0.16, wide = 0.23): Drawn[] {
  const random = mulberry32(seed * 101 + 7);
  const points: V3[] = [];
  const normals: V3[] = [];
  const whorls = Math.round(7 + high * 1.1);
  const reach = high * wide * (0.92 + 0.16 * random());
  for (let i = 0; i < whorls; i++) {
    const t = i / whorls;
    const y = high * (bare + (0.985 - bare) * t ** 0.92);
    // A tree isn't a cone: some whorls reach further, and here and there a bough is gone.
    const long = reach * (1 - t) ** 0.8 * (0.82 + 0.36 * random()) + 0.045 * high * 0.4;
    const n = Math.max(5, Math.round(9 - 4 * t));
    const start = random() * 6;
    for (let k = 0; k < n; k++) {
      if (t < 0.75 && random() < 0.09) continue;
      bough(long * (0.72 + 0.42 * random()), 0.42 + 0.3 * (1 - t) + 0.18 * random(), random, points, normals, start + ((k + 0.5 * random()) / n) * Math.PI * 2, y + (random() - 0.5) * high * 0.03);
    }
  }
  const thick = 0.02 + high * 0.017;
  const lean = (random() - 0.5) * 0.03 * high;
  // Darkness round the trunk behind the boughs, so that no light shows through the middle.
  const core = rod([0, high * (bare + 0.05), 0], [0, high * 0.93, 0], reach * 0.4, 0.01, 7, 0.02);
  return [
    { surface: "needles", geometry: merged([shaped(points, normals, seed, 0.18), core]) },
    { surface: "bark", geometry: bent([[0, -0.12, 0], [lean * 0.4, high * 0.4, 0], [0, high * 0.965, 0]], (k) => thick * (1.25 - 1.1 * k) + (k < 0.06 ? thick * 0.35 : 0), 7, 8) },
  ];
}

/** A birch `high` metres tall, standing at the origin: a pale bent trunk, thin branches, and a crown of small hanging leaves that light comes through. */
export function birch(high: number, seed: number): Drawn[] {
  const random = mulberry32(seed * 57 + 3);
  const sway = (random() - 0.5) * 0.16 * high;
  const line = (t: number): V3 => [sway * Math.sin(t * 2.4), high * t, sway * 0.5 * Math.sin(t * 4)];
  const thick = 0.02 + high * 0.013;
  const branches: BufferGeometry[] = [];
  const points: V3[] = [];
  const normals: V3[] = [];
  const n = Math.round(7 + high * 2);
  for (let i = 0; i < n; i++) {
    const t = 0.36 + (0.6 * i) / n;
    const angle = i * 2.4 + random();
    const long = high * (0.27 * (1.08 - t) + 0.05) * (0.8 + 0.5 * random());
    const [a, c, s] = [line(t), Math.cos(angle), Math.sin(angle)];
    const way = (u: number): V3 => [a[0] + c * long * u, a[1] + long * (1.15 * u - 1.25 * u ** 2.4), a[2] + s * long * u];
    branches.push(bent([a, way(0.35), way(0.7), way(1)], (u) => thick * 0.36 * (1 - 0.85 * u), 4, 5));
    // Leaves hang in strings under the outer half.
    const strings = Math.round(5 + long * 6);
    for (let k = 0; k < strings; k++) {
      const from = way(0.35 + 0.65 * ((k + random()) / strings));
      const drop = long * (0.25 + 0.5 * random());
      const m = 3 + Math.round(drop * 7);
      const [ox, oz] = [(random() - 0.5) * 0.16, (random() - 0.5) * 0.16];
      for (let j = 0; j < m; j++) {
        const size = 0.024 + 0.022 * random();
        const p: V3 = [from[0] + ox * (j / m) + (random() - 0.5) * 0.09, from[1] - (drop * j) / m, from[2] + oz * (j / m) + (random() - 0.5) * 0.09];
        const turn = random() * 6.3;
        const [u, v] = [Math.cos(turn) * size, Math.sin(turn) * size];
        points.push([p[0], p[1] + size, p[2]], [p[0] - u, p[1], p[2] - v], [p[0] + u, p[1], p[2] + v]);
        points.push([p[0] - u, p[1], p[2] - v], [p[0], p[1] - size * 1.5, p[2]], [p[0] + u, p[1], p[2] + v]);
        for (let q = 0; q < 6; q++) normals.push([c * 0.5, 0.8, s * 0.5]);
      }
    }
  }
  return [
    { surface: "leaves", geometry: shaped(points, normals, seed) },
    { surface: "woodDark", geometry: merged(branches) },
    { surface: "birchTrunk", geometry: bent([[0, -0.12, 0], line(0.25), line(0.5), line(0.75), line(0.98)], (k) => thick * (1.2 - 1.05 * k), 8, 10) },
  ];
}

/** A tuft of grass or sedge at the origin, `blades` of them, up to `high`. It takes the light as the ground under it does. */
export function tuft(high: number, blades: number, seed: number, spread = 0.5, width = 0.011): BufferGeometry {
  const random = mulberry32(seed * 31 + 5);
  const points: V3[] = [];
  const normals: V3[] = [];
  for (let i = 0; i < blades; i++) {
    const a = random() * 6.3;
    const long = high * (0.6 + 0.4 * random());
    const lean = long * spread * random();
    const [x, z] = [Math.cos(a) * high * 0.18 * random(), Math.sin(a) * high * 0.18 * random()];
    const side = random() * 6.3;
    const [u, v] = [Math.cos(side) * width, Math.sin(side) * width];
    const [p, q]: [V3, V3] = [[x - u, -0.015, z - v], [x + u, -0.015, z + v]];
    const mid = (k: number): V3 => [x + Math.cos(a) * lean * 0.35 + u * k, long * 0.62, z + Math.sin(a) * lean * 0.35 + v * k];
    const tip: V3 = [x + Math.cos(a) * lean, long * (1 - spread * 0.25 * random()), z + Math.sin(a) * lean];
    for (const [d, e, f] of [[p, q, mid(0.8)], [p, mid(0.8), mid(-0.8)], [mid(-0.8), mid(0.8), tip]] as const) {
      points.push(d, e, f, d, f, e);
      for (let k = 0; k < 6; k++) normals.push([Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25]);
    }
  }
  return shaped(points, normals, seed, 0.2);
}

// The fold, as it is cut on its near side. All of it runs across the road unchanged, 6 m deep.

const DEEP = 3;
const TOP = 2.2;
const FOOT = -6.6;
const RISE = -2.6;
/** The roll at the lip: its middle, its radius at the top, and how much that shrinks in a whole turn. */
const ROLL = { x: 0.25, y: 1.58, r: 0.62, less: 0.213 };
const FAR = { top: 1.6, x: 2.87, r: 0.3, flat: 3.7, foot: 6.6 };

/** A point of the forest floor in the cut, and which way it faces. */
interface Floor {
  p: V2;
  n: V2;
}

const RAMP = Math.hypot(RISE - FOOT, TOP);
const LEVEL = ROLL.x - RISE;
const NEAR_LONG = RAMP + LEVEL;

/** The near floor, `s` metres along it from the foot: up the slope, over the level, and round the roll, whose turn goes on inwards. */
function near(s: number): Floor {
  if (s <= RAMP) {
    const t = s / RAMP;
    return { p: [FOOT + (RISE - FOOT) * t, TOP * t], n: [-TOP / RAMP, (RISE - FOOT) / RAMP] };
  }
  if (s <= NEAR_LONG) return { p: [RISE + s - RAMP, TOP], n: [0, 1] };
  const turn = (s - NEAR_LONG) / (ROLL.r * 0.88);
  return round(turn);
}

/** On the roll, `turn` radians past the top. */
function round(turn: number): Floor {
  const r = ROLL.r - (ROLL.less * turn) / (Math.PI * 2);
  const n: V2 = [Math.sin(turn), Math.cos(turn)];
  return { p: [ROLL.x + n[0] * r, ROLL.y + n[1] * r], n };
}
const atTurn = (turn: number) => NEAR_LONG + turn * ROLL.r * 0.88;

const UNDER = 2.45;
const FAR_LIP = FAR.r * UNDER;
const FAR_LEVEL = FAR.flat - FAR.x;
const FAR_SLOPE = Math.hypot(FAR.foot - FAR.flat, FAR.top);
const FAR_LONG = FAR_LIP + FAR_LEVEL + FAR_SLOPE;

/** The far floor, from under its lip, over the edge and down to its foot. */
function far(s: number): Floor {
  if (s <= FAR_LIP) {
    const a = (s - FAR_LIP) / FAR.r;
    const n: V2 = [Math.sin(a), Math.cos(a)];
    return { p: [FAR.x + n[0] * FAR.r, FAR.top - FAR.r + n[1] * FAR.r], n };
  }
  if (s <= FAR_LIP + FAR_LEVEL) return { p: [FAR.x + s - FAR_LIP, FAR.top], n: [0, 1] };
  const t = (s - FAR_LIP - FAR_LEVEL) / FAR_SLOPE;
  return { p: [FAR.flat + (FAR.foot - FAR.flat) * t, FAR.top * (1 - t)], n: [FAR.top / FAR_SLOPE, (FAR.foot - FAR.flat) / FAR_SLOPE] };
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Smooth noise about 0, from -1 to 1. */
const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;

/** How far the grass is above or below the true floor: next to nothing where she walks, and lumpy behind. */
const lump = (s: number, z: number, seed: number) => (rolls(s * 1.7, seed, z * 1.7) * (0.012 + 0.06 * ease(0.8, 1.6, -z) + 0.02 * ease(0.9, 1.8, z)) + 0.05 * ease(0.8, 1.6, -z)) * ease(0, 0.6, s) * (seed === 9 ? ease(0, 0.6, FAR_LONG - s) : 1);

/** Something at the origin set on the floor, square to it, `turn` round. */
function stand(g: BufferGeometry, { p, n }: Floor, z: number, turn = 0, sink = 0): BufferGeometry {
  return put(put(g, [0, -sink, 0], [0, turn, 0]), [p[0], p[1], z], [0, 0, -Math.atan2(n[0], n[1])]);
}

type Line = (s: number) => Floor;

/** The floor itself, from `s0` to `s1`: grass, or with `up` and edges that dive into the grass, a worn place on it. */
function ground(line: Line, s0: number, s1: number, seed: number): BufferGeometry {
  return sheet(Math.round((s1 - s0) * 11), 34, (u, v) => {
    const s = s0 + (s1 - s0) * u;
    const z = -DEEP + (2 * DEEP + 0.05) * v;
    const { p, n } = line(s);
    const h = lump(s, z, seed);
    return [p[0] + n[0] * h, p[1] + n[1] * h, z];
  });
}

/** A worn place on the grass, from `s0` to `s1` and `z0` to `z1`, its edges ragged and gone under the grass. */
function worn(line: Line, s0: number, s1: number, z0: number, z1: number, seed: number, ragged: number, open = false): BufferGeometry {
  const [across, along] = [Math.max(6, Math.round((s1 - s0) * 9)), Math.max(8, Math.round((z1 - z0) * 6))];
  return sheet(across, along, (u, v) => {
    const wide = s1 - s0 > z1 - z0;
    const wander = (k: number) => rolls((wide ? u * (s1 - s0) : v * (z1 - z0)) * 2.3, seed + k, 3) * ragged;
    const s = wide ? s0 + (s1 - s0) * u : s0 + wander(0) + (s1 + wander(5) - s0 - wander(0)) * u;
    const z = wide ? z0 + wander(0) + (z1 + wander(5) - z0 - wander(0)) * v : z0 + (z1 - z0) * v;
    const { p, n } = line(s);
    const side = wide ? Math.min(v, 1 - v) : Math.min(u, 1 - u);
    const end = open ? 1 : wide ? Math.min(u, 1 - u) * 4 : 1;
    const h = lump(s, z, seed > 50 ? 9 : 4) - 0.03 + 0.045 * ease(0, 0.22, side) * ease(0, 0.2, end) + 0.006 * rolls(s * 6, 1, z * 6);
    return [p[0] + n[0] * h, p[1] + n[1] * h, z];
  });
}

/** How thick the sheet's layers are along a floor, against how thick they are on the level: it thins towards the roll. */
type Thin = (s: number) => number;
const nearThin: Thin = (s) => 1 - 0.58 * ease(NEAR_LONG - 1.3, NEAR_LONG + 0.2, s);
const farThin: Thin = (s) => 0.5 + 0.5 * ease(0, FAR_LIP + 0.7, s);

interface Layer {
  surface: "grass" | "earth" | "sand";
  from: number;
  to: number;
  out: number;
}

// Turf, brown earth, and pale sand, by how far under the floor each begins and ends, and how far out of the cut it stands.
const LAYERS: readonly Layer[] = [
  { surface: "grass", from: 0, to: 0.085, out: 0.075 },
  { surface: "earth", from: 0.075, to: 0.31, out: 0.02 },
  { surface: "sand", from: 0.3, to: 0.42, out: 0.018 },
];
/** Further in, where the slope is thick enough: older floors folded under this one. */
const DEEPER: readonly Layer[] = [
  { surface: "earth", from: 0.62, to: 0.74, out: 0.02 },
  { surface: "sand", from: 0.98, to: 1.05, out: 0.015 },
  { surface: "earth", from: 1.05, to: 1.27, out: 0.025 },
];

/** The layers as they show in a cut side of the fold, near or back. */
function layers(line: Line, s0: number, s1: number, thin: Thin, seed: number, which = LAYERS): Drawn[] {
  return which.map(({ surface, from, to, out }, i) => ({
    surface,
    geometry: sheet(Math.round((s1 - s0) * 15), 4, (u, v) => {
      const s = s0 + (s1 - s0) * u;
      const { p, n } = line(s);
      const wave = (k: number) => (k === 0 && which === LAYERS ? 0 : rolls(s * 2.6, k * 7, seed) * 0.026 + rolls(s * 11, k * 7, seed) * 0.018);
      const [a, b] = [from + wave(i), to + wave(i + 1)];
      const d = (a + (b - a) * v) * thin(s);
      const swell = Math.sin(Math.PI * v) * 0.008 + rolls(s * 3, d * 9, seed + i) * 0.02 + rolls(s * 13, d * 30, seed + i) * 0.014;
      return [p[0] - n[0] * d, Math.max(-0.03, p[1] - n[1] * d), DEEP - 0.06 + out + swell];
    }, { thick: 0.13, way: [0, 0, -1] }),
  }));
}

/** Where a tree stands: on which floor, how far along it, how far back, how tall, and which. */
type Tree = readonly [line: "near" | "far", s: number, z: number, high: number, kind: "spruce" | "birch"];
const upTo = (x: number) => ((x - FOOT) / (RISE - FOOT)) * RAMP;
const level = (x: number) => RAMP + x - RISE;
const farAt = (x: number) => (x <= FAR.flat ? FAR_LIP + x - FAR.x : FAR_LIP + FAR_LEVEL + ((x - FAR.flat) / (FAR.foot - FAR.flat)) * FAR_SLOPE);

const TREES: readonly Tree[] = [
  // Up the slope, leaning back with it.
  ["near", upTo(-5.9), -2.2, 2.3, "spruce"],
  ["near", upTo(-5.1), -1.65, 2.9, "birch"],
  ["near", upTo(-4.5), -2.5, 3.3, "spruce"],
  ["near", upTo(-3.7), -1.6, 2.5, "spruce"],
  ["near", upTo(-3.1), -2.5, 3.3, "birch"],
  // Upright on the level.
  ["near", level(-2.2), -1.7, 3.1, "spruce"],
  ["near", level(-1.35), -2.45, 4.1, "spruce"],
  ["near", level(-0.65), -1.6, 2.5, "spruce"],
  ["near", level(-0.1), -2.5, 3.1, "birch"],
  // Out over the lip, sideways from it, and head down.
  ["near", atTurn(0.55), -1.55, 2.3, "spruce"],
  ["near", atTurn(1.0), -2.45, 2.3, "spruce"],
  ["near", atTurn(1.55), -1.7, 1.55, "spruce"],
  ["near", atTurn(2.1), -2.5, 1.35, "spruce"],
  ["near", atTurn(2.75), -1.6, 0.98, "spruce"],
  ["near", atTurn(3.35), -2.4, 0.9, "spruce"],
  // The far side.
  ["far", FAR_LIP - 0.42, -2.35, 1.1, "spruce"],
  ["far", farAt(3.05), -1.75, 2.7, "spruce"],
  ["far", farAt(3.65), -2.5, 3.6, "spruce"],
  ["far", farAt(4.3), -1.65, 2.8, "birch"],
  ["far", farAt(5), -2.45, 2.8, "spruce"],
  ["far", farAt(5.75), -1.7, 2.1, "spruce"],
];
const LINES = { near, far };

function folded(): Drawn[] {
  const out: Drawn[] = [];
  const rolled = atTurn(Math.PI * 1.5);
  // The mass under the sheet, with the hollow the lip hangs over, and the undercut far side.
  const shape = (line: Line, s0: number, s1: number): V2[] => Array.from({ length: 61 }, (_, i) => {
    const { p, n } = line(s0 + ((s1 - s0) * i) / 60);
    return [p[0] - n[0] * 0.045, Math.max(-0.05, p[1] - n[1] * 0.045)];
  });
  const mass: V2[] = [...shape(near, 0.1, rolled), [-0.34, 1.52], [-0.8, 1.5], [-1.3, 1.36], [-1.7, 1.02], [-1.92, 0.55], [-2, -0.05], [-6.4, -0.05]];
  out.push({ surface: "mud", geometry: cut(mass.reverse(), 2 * DEEP - 0.16) });
  const other: V2[] = [...shape(far, 0, FAR_LONG - 0.1), [6.4, -0.05], [3.2, -0.05], [3.32, 0.35], [3.24, 0.75], [3.02, 0.98]];
  out.push({ surface: "mud", geometry: cut(other.reverse(), 2 * DEEP - 0.16) });
  // The hollow is blind: a dark wall closes it behind.
  out.push({ surface: "dark", geometry: sheet(12, 6, (u, v) => [-2.05 + (2.35 - 0.75 * v ** 1.5 + 0.1 * rolls(3, v * 5, 1)) * u, 1.62 - 1.66 * v, -0.95 - 1.85 * u ** 2 + 0.12 * rolls(u * 5, v * 4, 2)], { thick: 0.1, way: [0, 0, -1] }) });

  // The floor over it, grass everywhere, with the road worn along its middle and pale earth at both edges.
  out.push({ surface: "grass", geometry: ground(near, 0, rolled, 4) }, { surface: "grass", geometry: ground(far, 0, FAR_LONG, 9) });
  out.push({ surface: "earth", geometry: worn(near, 0, NEAR_LONG - 0.2, -0.62, 0.6, 11, 0.16, true) });
  out.push({ surface: "earth", geometry: worn(far, FAR_LIP + 0.2, FAR_LONG, -0.6, 0.6, 63, 0.16, true) });
  out.push({ surface: "sand", geometry: worn(near, NEAR_LONG - 0.42, atTurn(0.72), -DEEP + 0.02, DEEP + 0.03, 21, 0.1) });
  out.push({ surface: "sand", geometry: worn(far, FAR_LIP - 0.4, FAR_LIP + 0.36, -DEEP + 0.02, DEEP + 0.03, 71, 0.08) });

  // The cut near side: the layers, which go on round and round inside the roll.
  out.push(...layers(near, 0, atTurn(Math.PI * 2 * 1.92), nearThin, 3), ...layers(far, 0, FAR_LONG, farThin, 8));
  const tapers = (from: number, to: number): Thin => (s) => 1 + 0.12 * (1 - ease(from, from + 1, s)) - 0.1 * ease(to - 0.9, to, s);
  out.push(...layers(near, 0, level(-1.75), tapers(0, level(-1.75)), 5, DEEPER), ...layers(far, farAt(3.45), FAR_LONG, tapers(farAt(3.45), FAR_LONG), 6, DEEPER.slice(0, 1)));

  const random = mulberry32(515);
  // Roots out of the cut and down from the hollow's roof.
  const root = (at: V3, way: V3, long: number, thick: number) => {
    const p = (t: number): V3 => [at[0] + way[0] * long * t + (random() - 0.5) * long * 0.3 * t, at[1] + way[1] * long * t + (random() - 0.5) * long * 0.2 * t, Math.min(at[2] + way[2] * long * t + 0.02, DEEP + 0.14)];
    out.push({ surface: "bark", geometry: bent([at, p(0.3), p(0.62), p(1)], (t) => thick * (1 - 0.8 * t), 5, 7) });
  };
  for (const [line, s, d] of [["near", 2.6, 0.15], ["near", 3.6, 0.2], ["near", 4.4, 0.13], ["near", 5.3, 0.2], ["near", 6, 0.13], ["near", 6.7, 0.18], ["far", 1.2, 0.17], ["far", 2, 0.14], ["far", 2.9, 0.18]] as const) {
    const { p, n } = LINES[line](s);
    const side = random() < 0.5 ? 1 : -1;
    root([p[0] - n[0] * d, p[1] - n[1] * d, DEEP - 0.05], [side * 0.55 - n[0] * 0.6, -n[1] * 0.75, 0.16], 0.4 + 0.3 * random(), 0.022);
  }
  for (const [x, y, z, long] of [[-0.75, 1.52, 2.6, 0.5], [-1.15, 1.45, 1.9, 0.6], [-0.55, 1.53, 1.2, 0.4], [-1.4, 1.35, 2.75, 0.42], [-0.95, 1.5, 0.3, 0.55], [2.95, 1.05, 2.5, 0.42], [3.1, 0.92, 1.3, 0.5], [2.9, 1.06, -0.4, 0.4]] as const) root([x, y, z], [0.12, -1, 0], long, 0.02);

  // Stones in the earth.
  for (const [x, y, size] of [[-5.15, 0.24, 0.1], [-4.2, 0.42, 0.15], [-3.5, 0.72, 0.11], [-3.05, 0.3, 0.17], [-2.55, 1.02, 0.12], [-2.3, 0.35, 0.1], [-1.75, 1.45, 0.08], [-3.8, 0.13, 0.12], [3.62, 0.62, 0.13], [4.2, 0.3, 0.16], [3.55, 0.2, 0.09], [4.75, 0.42, 0.09], [5.3, 0.16, 0.08]] as const) {
    out.push({ surface: "fieldstone", geometry: put(ball(size, [1.25, 0.85, 0.7], 0.22, 2), [x, y, DEEP - 0.07], [0, 0, x * 3]) });
  }

  // Trees, square to the floor wherever it goes.
  TREES.forEach(([line, s, z, high, kind], i) => {
    for (const d of kind === "birch" ? birch(high, i + 1) : spruce(high, i + 1, 0.15 + 0.07 * random(), high < 1.2 ? 0.3 : 0.235)) out.push({ ...d, geometry: stand(d.geometry, LINES[line](s), z, i * 1.7) });
  });
  // Seedlings on the near side, too low to hide anyone.
  for (const [line, s, z, high] of [["near", 1.4, 2.4, 0.4], ["near", 3.3, 1.7, 0.34], ["near", 4.1, 2.6, 0.42], ["near", 5.6, 2.3, 0.4], ["near", atTurn(1.2), 2.2, 0.4], ["near", atTurn(2.3), 1.5, 0.38], ["near", atTurn(2.9), 2.55, 0.36], ["far", 1.45, 2.5, 0.42], ["far", 2.6, 1.9, 0.36], ["far", 3.7, 2.5, 0.4]] as const) {
    for (const d of spruce(high, Math.round(s * 10), 0.1, 0.34)) out.push({ ...d, geometry: stand(d.geometry, LINES[line](s), z) });
  }

  // Grass: tufts off the road, and a fringe that hangs over the cut.
  const tufts: BufferGeometry[] = [];
  for (const [line, from, to, count] of [["near", 0.3, rolled - 0.4, 330], ["far", 0.1, FAR_LONG - 0.3, 160]] as const) {
    for (let i = 0; i < count; i++) {
      const s = from + (to - from) * random();
      const z = -DEEP + 0.1 + (2 * DEEP - 0.2) * random();
      if (Math.abs(z) < 0.72 || (line === "near" ? Math.abs(s - NEAR_LONG) < 0.5 : Math.abs(s - FAR_LIP) < 0.42)) continue;
      tufts.push(stand(tuft(z > 0 ? 0.11 + 0.08 * random() : 0.13 + 0.13 * random(), 7, i + 1), LINES[line](s), z, 0, 0.01));
    }
    for (let s = 0.4; s < to; s += 0.09) {
      const { p, n } = LINES[line](s + 0.05 * random());
      tufts.push(put(tuft(0.1 + 0.05 * random(), 4, Math.round(s * 100), 0.6), [p[0] - n[0] * 0.02, p[1] - n[1] * 0.02, DEEP + 0.03], [1.15 + 0.5 * random(), 0, -Math.atan2(n[0], n[1])]));
    }
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  return out;
}

function body(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0 = -DEEP, z1 = DEEP): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  const slope = (x0: number, x1: number, high: number, down: "-x" | "+x"): BodyBox => {
    const long = Math.hypot(x1 - x0, high);
    const [nx, ny] = [(down === "-x" ? -high : high) / long, (x1 - x0) / long];
    const thick = 0.45;
    return { at: [(x0 + x1) / 2 - (nx * thick) / 2, high / 2 - (ny * thick) / 2, 0], size: [long, thick, 2 * DEEP], slope: { down, degrees: (Math.atan2(high, x1 - x0) * 180) / Math.PI } };
  };
  const out = [
    // Up, along, and the roll she jumps from, which rounds off past its edge.
    slope(FOOT, RISE, TOP, "-x"),
    box(-5.7, -4.7, 0, 0.49),
    box(-4.7, -3.7, 0, 1.04),
    box(-3.7, -2.6, 0, 1.59),
    box(RISE, 0.5, 1.5, TOP),
    box(RISE, -1.9, 0, 1.5),
    box(-0.25, 0.72, 1, 2.07),
    box(0.72, 0.87, 1.25, 1.8),
    // The blind end of the hollow.
    box(-1.9, 0.2, 0, 1.5, -2.9, -1.4),
    // The far edge, undercut, and down.
    box(2.57, 2.7, 1.05, 1.5),
    box(2.7, FAR.flat, 1, FAR.top),
    box(3.2, FAR.flat, 0, 1),
    slope(FAR.flat, FAR.foot, FAR.top, "+x"),
    box(FAR.flat, 4.7, 0, 1.04),
    box(4.7, 5.7, 0, 0.49),
  ];
  // The trunks that stand nearest the road.
  for (const [line, s, z, high] of TREES) {
    const { p, n } = LINES[line](s);
    if (z < -2 || n[1] < 0.85 || high < 2) continue;
    out.push(box(p[0] + n[0] * 0.5 - 0.14, p[0] + n[0] * 0.5 + 0.14, p[1] - 0.1, p[1] + 1.6, z - 0.14, z + 0.14));
  }
  return out;
}

const foldedForest: MadeThing = {
  id: "folded-forest",
  name: "Forest folded across the road",
  category: "terrain",
  settings: ["forest", "road"],
  draw: folded,
  states: { folded: { label: "Folded" } },
  body: body(),
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a forest floor rolled over itself like a sheet, with its trees square to it all the way round, its layers cut open on the near side, and a band of pale earth on each edge to show where to jump from and to.",
};

export default [foldedForest];
