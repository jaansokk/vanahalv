// The shore of a lake so wide that it is called a sea: a low grassy edge, reddish sand, a line of
// washed-up reed, boulders, and water with no other side. The sea can rise over the sand to the grass.
// Its boulders, and the way it shades a piece, are the other grounds' too (./bank.ts, ./pit.ts,
// ./waydown.ts).

import { IcosahedronGeometry, type BufferAttribute, type BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { merged, own, put, rod, sheet, smooth, type Drawn, type V3 } from "../kit";
import { tuft } from "./folded";

/** Smooth noise about 0, from -1 to 1. */
export const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;
/** From 0 at `a` to 1 at `b`, without corners. */
export const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Makes a piece lighter or darker from place to place, where it stands now: sand that is wet, earth that lies deep. Changes and returns it. */
export function shaded(g: BufferGeometry, tone: (x: number, y: number, z: number) => number): BufferGeometry {
  const at = g.getAttribute("position");
  const grain = g.getAttribute("grain") as BufferAttribute;
  for (let i = 0; i < at.count; i++) grain.setW(i, grain.getW(i) * tone(at.getX(i), at.getY(i), at.getZ(i)));
  return g;
}

/** A boulder about `r` in radius, its middle at the origin: a ball that has lost its sides to a few broad flat faces, with worn edges between them. */
export function boulder(r: number, scale: V3, seed: number, detail = 4): BufferGeometry {
  const random = mulberry32(seed * 73 + 11);
  const faces = Array.from({ length: 11 }, (_, i) => {
    // Spread round it as a spiral, and then put out of order.
    const y = 1 - (2 * (i + 0.5)) / 11 + (random() - 0.5) * 0.3;
    const a = i * 2.4 + random() * 0.9;
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    return [Math.cos(a) * s, y, Math.sin(a) * s, 0.74 + 0.24 * random()] as const;
  });
  const ico = new IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    let sum = 1;
    for (const [u, v, w, d] of faces) sum += Math.max(0, (x * u + y * v + z * w) / d) ** 14;
    const k = r * sum ** (-1 / 14) * (1.08 + 0.05 * rolls(x * 2.2 + seed, y * 2.2, z * 2.2) + 0.03 * rolls(x * 6, y * 6 + seed, z * 6));
    at.setXYZ(i, x * k * scale[0], y * k * scale[1], z * k * scale[2]);
  }
  g.computeVertexNormals();
  return own(g);
}

/** Half the ground it brings, along the shore and across. */
const LONG = 12;
const DEEP = 7;
/** The water's level while it is still, and once it has risen, and how high the grass's edge stands. */
const SEA = -0.1;
const RISEN = 0.23;
const CREST = 0.34;
/** The bed goes down from here, this much in a metre. */
const FALL = { from: 0.5, by: 0.1 };

/** 1 along the middle, 0 at both ends, where everything comes back to the level of the ground round it. */
const middle = (x: number) => ease(0, 2.6, LONG - Math.abs(x));

/** Where the grass breaks off. */
const edge = (x: number) => 3.7 + middle(x) * (0.6 * rolls(x * 0.33, 1, 1) + 0.16 * rolls(x * 1.9, 5, 1) + 0.05 * rolls(x * 6, 2, 1));
/** How high the grass is there. */
const crest = (x: number) => CREST * middle(x) * (1 + 0.12 * rolls(x * 0.8, 7, 3));

/** The grass behind its edge: an even slope down to the ground round the place, so that she can walk it. */
const BACK = 4.7;
const turf = (x: number, z: number) => crest(x) * Math.min(1, (DEEP - z) / (DEEP - BACK)) - 0.03 * middle(x) * ease(0.5, 0, Math.abs(z - BACK));

/** The sand, and the lake's bed, which is the same sand further out. */
function sand(x: number, z: number): number {
  const m = middle(x);
  const slope = z < FALL.from ? (z - FALL.from) * FALL.by : 0;
  // Blown up against the grass here and there, and trodden into hollows where it is dry.
  const drift = 0.2 * m * ease(0.9, 0, edge(x) - z) * ease(0.25, 0.75, smooth(x * 0.7, 3, 9));
  const dry = ease(-0.4, 1, z);
  return slope + drift + m * (0.035 * rolls(x * 0.42, 1, z * 0.42) * ease(3, 0.6, z) + 0.014 * dry * rolls(x * 3.1, 4, z * 3.1) + 0.008 * dry * rolls(x * 7.5, 4, z * 7.5));
}

/** The still water's own level. It comes up to the ground round the place along the ends and far out, too little to see. */
const level = (x: number, z: number) => SEA + (-0.004 - SEA) * (1 - middle(x) * ease(-DEEP, -DEEP + 2.6, z));
/** And the risen water's, which comes down to it. */
const rise = (x: number, z: number) => RISEN * middle(x) * ease(-DEEP, -DEEP + 2.6, z);

const brinks = new Map<number, number>();
/** Where the still water meets the sand, as z. Every row of points asks, so each answer is kept. */
function brink(x: number): number {
  let z = brinks.get(x);
  if (z !== undefined) return z;
  z = 1.5;
  while (z > -DEEP && sand(x, z) > level(x, z)) z -= 0.02;
  brinks.set(x, z);
  return z;
}

/** How far out the last waves have wet the sand, past the water's edge. */
const wet = (x: number) => 0.4 + 0.3 * rolls(x * 0.55, 8, 2) + 0.14 * rolls(x * 1.7, 9, 2);

/** How far a row of waves, or its crest, is bent out of the straight. */
const bow = (x: number, seed: number) => middle(x) * (0.6 * rolls(x * 0.2, seed, 1) + 0.13 * rolls(x * 0.9, seed, 2));
/** How much of a wave there is in a row at `x`, from 0 to 1, so that no row runs the whole way. */
const swell = (x: number, row: number, seed: number) => ease(0.36, 0.66, smooth(x * 0.26 + seed * 3 + row * 7.7, row * 4.7, seed));
/** Where in its row a wave stands highest. From there it falls off steeply towards the shore. */
const PEAK = 0.8;

/** Waves that come in to the shore in rows, `long` apart, up to `high`: a long back, and a steep front. */
function wave(x: number, z: number, high: number, long: number, seed: number): number {
  const at = (z + bow(x, seed)) / long;
  const row = Math.floor(at);
  const f = at - row;
  const up = f < PEAK ? (f / PEAK) ** 2.4 : ease(1, PEAK, f);
  const here = 0.22 + 0.78 * swell(x, row, seed);
  return high * (up * here - 0.2 + 0.1 * rolls(x * 2.4, seed, z * 3.4)) * middle(x) * ease(-DEEP, -DEEP + 0.7, z);
}

/**
 * White on the water, in a ragged line: smooth in front, towards the shore, and torn into fingers
 * behind. `at` is its front, and `wide` how far it reaches back, 0 where there is none.
 */
function lace(at: (x: number) => readonly [z: number, y: number], wide: (x: number) => number, seed: number, back: (x: number, z: number) => number, reach = LONG - 0.5): BufferGeometry {
  const width = (x: number) => wide(x) * ease(0, 0.6, reach - Math.abs(x));
  // Only as long as there is any, stretch by stretch.
  const spans: [number, number][] = [];
  for (let x = -reach; x < reach; x += 0.1) {
    if (width(x) < 0.008) continue;
    const last = spans.at(-1);
    if (last && x - last[1] < 0.15) last[1] = x;
    else spans.push([x, x]);
  }
  return merged(spans.filter(([a, b]) => b - a > 0.25).map(([a, b]) => {
    const n = Math.round((b - a) * 20);
    const line = Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n));
    return sheet(n, 3, (u, v) => {
      const x = a + (b - a) * u;
      const [z, y] = line[Math.round(u * n)]!;
      // One row in front of the line, and the fingers behind it.
      const k = 1 - v;
      const finger = 0.2 + 1.1 * smooth(x * 5.2, seed, 1) ** 2 + 0.25 * smooth(x * 12, seed, 5);
      const to = z - width(x) * finger * k + 0.02 * rolls(x * 5, seed, 2) * (1 - k);
      const over = u === 0 || u === 1 ? -0.01 : 0.014 * (v === 0 ? 0.1 : v === 1 ? -0.4 : 1.3);
      return [x, (k === 0 ? y : back(x, to)) + over, to];
    });
  }));
}

function water(): Drawn[] {
  const CALM = { high: 0.1, long: 1.5, seed: 3 };
  const WILD = { high: 0.31, long: 1.95, seed: 11 };
  const still = (x: number, z: number) => level(x, z) + wave(x, z, CALM.high, CALM.long, CALM.seed) * ease(brink(x) + 0.05, brink(x) - 0.8, z);
  // They lie down against the grass.
  const risen = (x: number, z: number) => rise(x, z) + wave(x, z, WILD.high, WILD.long, WILD.seed) * ease(edge(x) + 0.1, edge(x) - 0.9, z);
  const far = -DEEP - 0.02;
  // Dark walls under the water's outer edges, so that nobody looks through it and out below the place.
  const apron = (top: (x: number, z: number) => number) => merged([[-LONG, 1, -LONG, far], [-LONG, far, LONG, far], [LONG, far, LONG, 1]].map(([x0, z0, x1, z1]) => sheet(24, 1, (u, v) => {
    const [x, z] = [x0! + (x1! - x0!) * u, z0! + (z1! - z0!) * u];
    return [x, v === 0 ? top(x, z) - 0.001 : -1, z];
  }, { flip: false })));
  // It goes on a little way under the sand, so its edge is where the sand comes up through it.
  const calm = sheet(90, 80, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const z = far + (1 - far) * v;
    return [x, still(x, z), z];
  });
  const high = sheet(100, 116, (u, v) => {
    const x = (2 * u - 1) * LONG;
    const z = far + (edge(x) + 0.3 - far) * v;
    return [x, risen(x, z), z];
  });
  const out: Drawn[] = [
    { surface: "waterLake", geometry: calm, part: "water" },
    { surface: "waterLake", geometry: high, part: "sea" },
    { surface: "foam", geometry: lace((x) => [brink(x) + 0.02, level(x, brink(x)) + 0.004], (x) => 0.13 * ease(0.32, 0.6, smooth(x * 0.7, 2, 3)), 2, still), part: "water" },
    { surface: "foam", geometry: lace((x) => [edge(x) - 0.12, rise(x, 3) + 0.004], (x) => 0.26 * ease(0.2, 0.6, smooth(x * 0.8, 45, 3)), 45, risen, LONG - 1.6), part: "sea" },
    { surface: "mud", geometry: apron(still), part: "water" },
    { surface: "mud", geometry: apron(risen), part: "sea" },
  ];
  // White on the crests that stand highest, over the edge of the steep front.
  const crests = (of: (x: number, z: number) => number, { long, seed }: typeof CALM, rows: readonly number[], wide: number, from: number, part: string) => {
    for (const row of rows) {
      const top = (x: number) => (row + PEAK + 0.05) * long - bow(x, seed);
      out.push({ surface: "foam", part, geometry: lace((x) => [top(x), of(x, top(x))], (x) => wide * ease(from, from + 0.25, swell(x, row, seed) * (0.6 + 0.6 * smooth(x * 0.9, row, 5))), seed + row, of) });
      // And thin lace that an earlier crest left behind it.
      if (part === "sea") out.push({ surface: "foam", part, geometry: lace((x) => [top(x) - 0.62 + 0.12 * rolls(x * 1.3, row, 8), of(x, top(x) - 0.62 + 0.12 * rolls(x * 1.3, row, 8))], (x) => 0.13 * ease(0.52, 0.7, smooth(x * 0.8, row, 15)), seed + row + 40, of) });
    }
  };
  crests(still, CALM, [-2, -3], 0.1, 0.72, "water");
  crests(risen, WILD, [0, -1, -2, -3], 0.36, 0.5, "sea");
  return out;
}

/** Boulders at the water's edge, in two loose heaps and a few by themselves: x, z, radius, how flat. The last two go under when the sea rises. */
const BOULDERS: readonly (readonly [x: number, z: number, r: number, flat: number, of: "granite" | "graniteRed" | "dark granite"])[] = [
  [-7.7, -1.15, 0.78, 0.78, "graniteRed"],
  [-6.55, -0.75, 0.42, 0.75, "granite"],
  [-8.75, -0.7, 0.36, 0.8, "dark granite"],
  [-6.9, -1.9, 0.5, 0.7, "dark granite"],
  [-7.35, -0.25, 0.22, 0.7, "granite"],
  [-5.85, -1.35, 0.26, 0.7, "graniteRed"],
  [-9.2, -1.7, 0.45, 0.7, "graniteRed"],
  [5.3, -2.35, 0.62, 0.74, "dark granite"],
  [6.5, -1.6, 0.9, 0.72, "granite"],
  [7.75, -1.05, 0.48, 0.8, "graniteRed"],
  [7.35, -2.55, 0.55, 0.75, "graniteRed"],
  [6.05, -0.6, 0.27, 0.7, "graniteRed"],
  [8.45, -0.55, 0.24, 0.75, "granite"],
  [9.6, -3.3, 0.6, 0.62, "granite"],
  [1.6, -3.9, 0.66, 0.66, "dark granite"],
  [-3.1, -4.6, 0.6, 0.66, "graniteRed"],
  [-1.4, -1.35, 0.33, 0.62, "granite"],
  [2.7, -1.15, 0.3, 0.62, "graniteRed"],
];
/** How deep a boulder sits in the sand, as a share of its height. */
const SUNK = 0.3;
const boulderTop = ([x, z, r, flat]: (typeof BOULDERS)[number]) => sand(x, z) + r * flat * 2 * (1 - SUNK) * 0.92;

function shore(): Drawn[] {
  const out: Drawn[] = [];
  const ACROSS = 150;
  const seaward = (x: number, z: number) => brink(x) + wet(x) * middle(x) - z;
  const strand = sheet(ACROSS, 58, (u, v) => {
    const x = (2 * u - 1) * LONG;
    // Closer rows on the dry sand than on the bed.
    const z = v < 0.3 ? -DEEP + (v / 0.3) * (DEEP - 1.6) : -1.6 + ((v - 0.3) / 0.7) * (edge(x) + 0.35 + 1.6);
    return [x, v === 0 ? sand(x, z) - 0.05 : sand(x, z), z];
  });
  out.push({ surface: "sandShore", geometry: shaded(strand, (x, _, z) => (1 - 0.42 * ease(-0.05, 0.12, seaward(x, z))) * (1 - 0.3 * ease(1, 5, seaward(x, z)))) });

  // The grass, from the ground behind up to its broken edge, whose lip hangs over a little.
  const grass = sheet(ACROSS, 22, (u, v) => {
    const x = (2 * u - 1) * LONG;
    if (v === 0) return [x, -0.03, DEEP + 0.03];
    const t = Math.min(1, (v * 22 - 1) / 18);
    const past = Math.max(0, v * 22 - 19);
    const e = edge(x);
    const z = DEEP + (e - DEEP) * t - [0, 0.05, 0.09, 0.06][past]!;
    const y = turf(x, z) - [0, 0.012, 0.05, 0.1][past]! * middle(x);
    return [x * (Math.abs(x) === LONG && v > 0 ? 1.002 : 1), y + 0.02 * rolls(x * 1.7, 2, z * 1.7) * middle(x) * ease(0, 0.2, t), z];
  }, { flip: true });
  out.push({ surface: "grass", geometry: grass });
  // Under the lip, the bare face the lake has cut.
  out.push({ surface: "earth", geometry: sheet(ACROSS, 4, (u, v) => {
    const x = (2 * u - 1) * (LONG - 0.6);
    const top = crest(x) - 0.06;
    return [x, top - (top + 0.12) * v, edge(x) + 0.02 - 0.1 * v + 0.025 * rolls(x * 5, v * 3, 4)];
  }, { flip: true }) });

  const random = mulberry32(2922);
  const between = (a: number, b: number) => a + (b - a) * random();
  const green: BufferGeometry[] = [];
  const pale: BufferGeometry[] = [];
  // Thick along the edge, some of it hanging, thin behind.
  for (let i = 0; i < 250; i++) {
    const x = between(-LONG + 0.4, LONG - 0.4);
    const down = random() < 0.45;
    const g = tuft(down ? 0.2 : between(0.14, 0.3), 6, i + 1, 0.6);
    green.push(put(g, [x, crest(x) - (down ? 0.03 : 0.02), edge(x) + (down ? -0.05 : between(0, 0.35))], [down ? -between(1, 1.6) : 0, 0, 0]));
  }
  for (let i = 0; i < 170; i++) {
    const [x, k] = [between(-LONG + 0.1, LONG - 0.1), random() ** 1.4];
    const z = edge(x) + 0.3 + (DEEP - 0.45 - edge(x)) * k;
    green.push(put(tuft(between(0.1, 0.2), 6, i + 400, 0.5), [x, turf(x, z), z]));
  }
  // Tall pale grass that has crept out on the sand in a few places.
  for (const [cx, n] of [[-9.8, 14], [-4.6, 9], [-3.9, 16], [3.3, 11], [8.9, 18], [10.4, 8]] as const) {
    for (let i = 0; i < n; i++) {
      const x = cx + (random() + random() - 1) * 1.1;
      const z = edge(x) - 0.75 * random() ** 1.5 + 0.1;
      const y = z > edge(x) ? crest(x) : sand(x, z);
      (i % 3 ? pale : green).push(put(tuft(between(0.3, 0.55), 7, i + Math.round(cx * 10) + 900, 0.45, 0.012), [x, y, z]));
    }
  }
  out.push({ surface: "grass", geometry: merged(green) }, { surface: "reed", geometry: merged(pale) });

  // The line of washed-up reed: a dark low mat, and broken stalks lying along it.
  const line = (x: number) => brink(x) + 1.25 + 0.4 * rolls(x * 0.38, 3, 6) + 0.14 * rolls(x * 1.6, 3, 6);
  const thick = (x: number) => ease(0.34, 0.68, smooth(x * 0.62, 6, 6));
  out.push({ surface: "hayOld", geometry: shaded(sheet(320, 4, (u, v) => {
    const x = (2 * u - 1) * (LONG - 1.7);
    const w = 0.05 + 0.17 * thick(x) * (0.8 + 0.4 * rolls(x * 4, v < 0.5 ? 1 : 9, 6) + 0.6 * rolls(x * 12, v < 0.5 ? 1 : 9, 6));
    const z = line(x) + (2 * v - 1) * w;
    return [x, sand(x, z) - 0.02 + (0.06 * thick(x) + 0.02 * smooth(x * 9, v * 8, 2)) * (1 - (2 * v - 1) ** 2), z];
  }), () => 0.5) });
  const stalks: BufferGeometry[][] = [[], []];
  for (let i = 0; i < 520; i++) {
    const x = between(-LONG + 2, LONG - 2);
    const stray = i % 9 === 0;
    if (!stray && random() > 0.12 + thick(x)) continue;
    const z = line(x) + (random() + random() - 1) * (stray ? 1.1 : 0.24);
    const [half, turn] = [between(0.12, 0.42), (random() + random() - 1) * 0.8];
    const [dx, dz] = [Math.cos(turn) * half, Math.sin(turn) * half];
    const lift = stray ? 0.006 : between(0.02, 0.07);
    stalks[i % 2]!.push(rod([x - dx, sand(x - dx, z - dz) + lift, z - dz], [x + dx, sand(x + dx, z + dz) + between(0.005, 0.05), z + dz], 0.01, 0.006, 3));
  }
  out.push({ surface: "reed", geometry: merged(stalks[0]!) }, { surface: "hayOld", geometry: merged(stalks[1]!) });

  // Boulders, dark where the water wets them.
  BOULDERS.forEach(([x, z, r, flat, of], i) => {
    const dark = of === "dark granite" ? 0.7 : 1;
    const y = sand(x, z) + r * flat * (1 - 2 * SUNK);
    const g = put(boulder(r, [1.15, flat, 0.95], i + 1, r > 0.4 ? 5 : 3), [x, y, z], [0, i * 1.9, 0]);
    out.push({ surface: of === "graniteRed" ? of : "granite", geometry: shaded(g, (px, py, pz) => dark - dark * 0.42 * ease(0.06, -0.02, py - (SEA + 0.05 + 0.03 * rolls(px * 4, 1, pz * 4)))) });
  });
  // Pebbles where the waves turn, most of them by the boulders.
  for (let i = 0; i < 70; i++) {
    const near = BOULDERS[i % 14]!;
    const x = i % 4 ? near[0] + (random() + random() - 1) * 1.8 : between(-LONG + 1, LONG - 1);
    const z = brink(x) + (random() - 0.4) * 0.8;
    const r = between(0.035, 0.1);
    out.push({ surface: i % 3 ? "granite" : "graniteRed", geometry: put(boulder(r, [1.2, 0.65, 1], i + 60, 1), [x, sand(x, z) + r * 0.25, z], [0, i, 0]) });
  }
  return [...out, ...water()];
}

function shoreBody(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, ...states: string[]): BodyBox => ({
    at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    size: [x1 - x0, y1 - y0, z1 - z0],
    ...(states.length ? { in: states } : {}),
  });
  /** A slope whose top goes from `y0` at `z0` to `y1` at `z1`. */
  const slope = (x: number, z0: number, y0: number, z1: number, y1: number): BodyBox => {
    const long = Math.hypot(z1 - z0, y1 - y0);
    const thick = 0.4;
    const [ny, nz] = [(z1 - z0) / long, -(y1 - y0) / long];
    return { at: [0, (y0 + y1) / 2 - (ny * thick) / 2, (z0 + z1) / 2 - (nz * thick) / 2], size: [2 * x, thick, long], slope: { down: y1 > y0 ? "-z" : "+z", degrees: (Math.atan2(Math.abs(y1 - y0), z1 - z0) * 180) / Math.PI } };
  };
  const top = CREST - 0.02;
  const end = LONG - 1.6;
  const out = [
    box(-LONG, LONG, -0.9, 0, FALL.from, DEEP),
    slope(LONG, -DEEP, -(DEEP + FALL.from) * FALL.by, FALL.from, 0),
    slope(end, BACK, top, DEEP, 0),
    { ...box(-LONG, LONG, -1.2, SEA, -DEEP, FALL.from), water: true },
    // She wades, and never out of the place.
    box(-LONG, LONG, -0.9, 1.6, -DEEP, -DEEP + 0.3),
    // The risen sea holds her off, higher than she jumps from the grass.
    box(-LONG, LONG, -0.8, 1.7, -DEEP + 0.3, 2.7, "risen"),
  ];
  // The grass's edge, stretch by stretch as it winds, lower at both ends, and the risen water up to it.
  const stretches = 9;
  for (let i = 0; i < stretches; i++) {
    const [x0, x1] = [-end + (2 * end * i) / stretches, -end + (2 * end * (i + 1)) / stretches];
    const at = [0.15, 0.5, 0.85].reduce((n, k) => n + edge(x0 + (x1 - x0) * k), 0) / 3;
    out.push(box(x0, x1, 0, top, at, BACK + 0.02), box(x0, x1, 0, 1.7, 2.7, at - 0.05, "risen"));
  }
  for (const side of [-1, 1]) {
    const [x0, x1] = side < 0 ? [-LONG + 0.8, -end] : [end, LONG - 0.8];
    out.push(box(x0, x1, 0, 0.13, 3.8, 5.4), box(x0 - (side < 0 ? 0.8 : 0), x1 + (side < 0 ? 0 : 0.8), 0, 1.7, 2.7, 3.7, "risen"));
  }
  for (const b of BOULDERS) {
    const [x, z, r] = b;
    if (boulderTop(b) - sand(x, z) < 0.3) continue;
    out.push(box(x - r * 0.85, x + r * 0.85, sand(x, z) - 0.2, boulderTop(b) - 0.03, z - r * 0.8, z + r * 0.8));
  }
  return out;
}

export const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

const lakeShore: MadeThing = {
  id: "lake-shore",
  name: "Shore of a lake like a sea",
  category: "terrain",
  settings: ["water"],
  draw: shore,
  states: {
    still: { label: "Still", seconds: 3, parts: { sea: { at: [0, -1.25, 0] } } },
    risen: { label: "Risen to the grass", seconds: 3, parts: { water: { at: [0, -0.9, 0] } } },
  },
  body: shoreBody(),
  references: [
    { title: "Kunest Peipus", maker: "Zariecki", year: "2017", collection: "Wikimedia Commons", url: commons("Kunest_Peipus.jpg"), licence: "CC BY-SA 4.0", took: "Reddish boulders and dark ones where the waves turn, brown grey water with a few short white crests, and sand that is dark where it is wet" },
    { title: "Beach of Peipsi lake, Estonia", maker: "KalervoK", year: "2017", collection: "Wikimedia Commons", url: commons("Beach_of_Peipsi_lake,_Estonia_.JPG"), licence: "CC BY-SA 4.0", took: "The colour of dry sand, trodden into hollows, tall thin grass creeping out on it, and water to the horizon" },
    { title: "Kallaste rannik", maker: "Ivo Kruusamägi", year: "2010", collection: "Wikimedia Commons", url: commons("Kallaste_rannik.JPG"), licence: "CC BY-SA 3.0", took: "How big boulders lie in heaps with small ones between them, some out in the shallows by themselves" },
    { title: "Fotopostkaart. Aurulaev \"Taara\" Peipsi järvel, MM F 557/33", maker: "Brachmann, as written on the picture", year: "1913–1935", collection: "Estonian Maritime Museum", url: "https://www.muis.ee/museaalview/139654", licence: "none stated", took: "The risen sea: row behind row, white and torn where a wave breaks, with dark water between" },
  ],
  changed: "Everything is closer together than on the lake: the sand is four metres wide and the water six, and it ends in a straight line for a level's mist to close. The water comes level with the ground round the place at both ends and far out. Reed, grass and boulders lie close to each other that the pictures show on different shores.",
  guessed: "The sea that rises: how high it comes, and that it stops at the grass. The line of washed-up reed. In play she wades up to her waist and no further. The risen water is a wall to her, not water to swim in, since a level's water is the same in every state.",
};

export default [lakeShore];
