// A round village pond right across the road, with six flat stones to kneel on evenly round its rim:
// one for each of six. It is someone in disguise. Its banks shut over whoever drinks, like lids over an
// eye, and when it is drained there is a firm way across it, over whatever lay at its bottom. After
// the longer pond that opens a way (./pond.ts).

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { eyes, shutEyes, type EyePair } from "../eyes";
import { clamp, ease, mix, rolls, skin, stem, toned } from "../growing";
import { ball, bent, merged, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import { grownIn, restStone } from "../stones";
import { tuft } from "./folded";
import ponds from "./pond";

const PI = Math.PI;
/** Half the square of ground it brings, and half its water, along the road and across. */
const HALF = 4.9;
const A = 2.85;
const B = 2.7;
const WATER = -0.12;
/** The way across, along x: how far it goes down, how far out that is reached and from where it goes down, and half its width. */
const WAY = { deep: 0.3, level: 1.4, from: 2.9, half: 0.75 };
const BED = -0.56;
/** The bank down to the bed in steps: how far out each begins, as a share of the way to the shore, and how deep it is. */
const BANK = [[0.9, 0.14], [0.81, 0.28], [0.71, 0.42]] as const;
/** The outlet at the back, between two of the stones: its middle, half its width, where the gate stands in it (./sluice.ts), and how deep it is there. */
export const OUTLET = { x: -1.55, half: 0.48, gate: -3.95, deep: 0.3 };
/** The six stones: how far from the middle, and at which turns, so that the road goes between them. */
const STONES = { out: 3.2, w: 0.66, d: 0.5, turns: [30, 90, 150, 210, 270, 330] };

/** The shore, `turn` round from +x towards the near side, `k` times as far out: round, but not a circle. */
function shore(turn: number, k = 1): V2 {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const wobble = 1 + 0.03 * rolls(c * 1.8, 11, s * 1.8);
  return [c * A * k * wobble, s * B * k * wobble];
}

const wayHigh = (x: number) => -WAY.deep * ease(WAY.from, WAY.level, Math.abs(x)) ** 0.9;

/** The ground's height wherever there is any: grass, the bank, the bed, the way across it and the outlet. */
function high(x: number, z: number): number {
  const turn = Math.atan2(z / B, x / A);
  const [sx, sz] = shore(turn);
  const k = Math.hypot(x, z) / Math.hypot(sx, sz);
  const bed = BED * ease(1.02, 0.6, k) ** 0.75 + 0.02 * rolls(x * 3, 2, z * 3) * ease(1, 0.8, k);
  const over = wayHigh(x) + 0.008 * rolls(x * 5, 6, z * 5);
  const off = Math.abs(z) - WAY.half - 0.08 * rolls(x * 1.6, 1, Math.sign(z));
  const y = Math.max(bed, mix(over, BED, ease(0, 0.45, off)));
  // The outlet goes down from the bed to the gate, and past it runs out in the grass.
  const cut = ease(OUTLET.half + 0.2, OUTLET.half - 0.14, Math.abs(x - OUTLET.x)) * (z < -1.6 ? 1 : 0);
  const floor = z > OUTLET.gate ? -OUTLET.deep : mix(-OUTLET.deep, 0, ease(OUTLET.gate - 0.05, -HALF + 0.08, z));
  return Math.min(y, mix(0, floor, cut));
}

const AROUND = 180;

/** The outer edge at a turn, with a point put exactly in each corner so that the ground is square. */
function edge(turn: number): V2 {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const k = HALF / Math.max(Math.abs(c), Math.abs(s));
  return [c * k, s * k];
}

/** How far its firm turf goes where it lies in a level's own ground: past the stones, and out along the outlet. From there on it thins out (`turfOut`). */
function turfEdge(turn: number): V2 {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const round = 3.72 + 0.06 * rolls(c * 2.6, 21, s * 2.6);
  // The outlet's two banks, seen from the middle.
  const from = Math.atan2(-HALF, OUTLET.x);
  const along = s < 0 ? ease(0.42, 0.2, Math.abs(turnTo(turn, from))) : 0;
  const k = mix(round, Math.hypot(HALF, OUTLET.x) + 0.12, along);
  return [c * k, s * k];
}
/** Whether the level's own road runs there, up to the pond, which its turf leaves open. */
const trodden = (x: number, z: number) => ease(0.86, 0.6, Math.abs(z) + 0.12 * rolls(x * 2.4, 5, z * 2.4)) * ease(2.75, 3.05, Math.abs(x));
/** The turf that thins out into a level's meadow: all there at the firm turf's edge, and gone at an uneven line half a metre to a metre further out. */
function turfOut(): Drawn {
  const [ROUND, OUT] = [140, 9];
  const points: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= OUT; j++) for (let i = 0; i < ROUND; i++) {
    const turn = (i / ROUND) * PI * 2;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const far = 4.42 + 0.36 * rolls(c * 2.1, 31, s * 2.1) + 0.14 * rolls(c * 6, 8, s * 6);
    const r = mix(3.4, Math.min(far, HALF - 0.12), j / OUT);
    const [x, z] = [c * r, s * r];
    // Over the outlet's sides it lies as low as they do.
    points.push(x, Math.min(0, high(x, z)) + mix(0.026, 0.006, j / OUT), z);
    tones.push(ease(far, 3.8, r) * (Math.abs(x - OUTLET.x) < OUTLET.half + 0.1 && z < 0 ? 0 : 1) * (1 - trodden(x, z)));
    if (j === OUT) continue;
    const [q, n] = [j * ROUND + i, j * ROUND + ((i + 1) % ROUND)];
    faces.push(q, n, q + ROUND, n, n + ROUND, q + ROUND);
  }
  return { surface: "turfEdge", geometry: skin(points, faces, tones, 41) };
}
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/**
 * Its grass, its bed and its outlet. `sunk`, the grass ends a little way out, going down under the ground
 * a level has there, and thins out over that, so that nothing shows where the one gives way to the other.
 */
function ground(sunk: boolean): Drawn[] {
  const RINGS = 26;
  const grass = sheet(AROUND, RINGS, (u, v) => {
    const turn = -u * PI * 2;
    const [ex, ez] = sunk ? turfEdge(turn) : edge(turn);
    // Its rim goes a little way in under the ground round it, so no gap shows.
    if (v === 0) return [ex + Math.sign(ex) * 0.03, Math.min(-0.03, high(ex, ez)), ez + Math.sign(ez) * 0.03];
    const [sx, sz] = shore(turn);
    const t = Math.min(1, (v - 1 / RINGS) / (0.93 - 1 / RINGS));
    // The turf breaks off over the water.
    const last = v > 0.97 ? 0.985 : 1;
    const [x, z] = [mix(ex, sx, t) * last, mix(ez, sz, t) * last];
    const y = Math.min(0, high(x, z));
    const roll = sunk
      ? mix(-0.05, 0.016, ease(0, 0.3, Math.hypot(ex - x, ez - z) + 0.08 * rolls(x * 5, 3, z * 5))) * ease(1, 0.9, t) - 0.07 * trodden(x, z)
      : 0.02 * rolls(x * 1.6, 1, z * 1.6) * ease(0, 0.2, t) * ease(1, 0.8, t);
    return [x, v > 0.97 ? Math.min(y, -0.07) : v > 0.93 ? Math.min(y, -0.015) : y + roll, z];
  }, { flip: true });
  const bed = sheet(AROUND, 22, (u, v) => {
    const turn = -u * PI * 2;
    const [x, z] = shore(turn, 1.05 * (1 - v) + 0.0002);
    return [x, high(x, z) - (v === 0 ? 0.05 : 0), z];
  }, { flip: true });
  return [
    ...(sunk ? [{ surface: "turf", geometry: grass } satisfies Drawn, turfOut()] : [{ surface: "grass", geometry: grass } satisfies Drawn]),
    { surface: "mud", geometry: toned(bed, 0.85) },
    // The outlet's bare floor and sides.
    { surface: "mud", geometry: sheet(10, 26, (u, v) => {
      const x = OUTLET.x + (2 * u - 1) * (OUTLET.half + 0.02);
      const z = mix(-2.05, -HALF + 0.16, v);
      return [x, high(x, z) + 0.012 - 0.05 * ease(0.7, 1, Math.abs(2 * u - 1)), z];
    }, { flip: true }) },
  ];
}

/** The road, worn down to earth: it comes to the pond at both ends, and goes on, firm, across its bed. */
function road(sunk: boolean): Drawn[] {
  return [{ surface: "earthSandy", geometry: sheet(110, 12, (u, v) => {
    const x = (2 * u - 1) * HALF;
    const under = ease(WAY.from + 0.1, WAY.from - 0.5, Math.abs(x));
    const half = mix(0.62, 0.68, under) + 0.09 * rolls(x * 1.7, Math.sign(v - 0.5), 3);
    const z = (2 * v - 1) * half;
    const rim = Math.min(v, 1 - v);
    // Two ruts in it, shallow enough to walk over.
    const ruts = 0.012 * Math.exp(-(((Math.abs(z) - 0.38) / 0.09) ** 2));
    // Both its ends go under the level's own road, which comes up to the pond.
    const down = sunk ? 0.08 * ease(3.15, 4.1, Math.abs(x) + 0.25 * rolls(x * 3, 8, z * 3)) : 0;
    return [x, Math.min(high(x, z), wayHigh(x) + 0.01) - 0.02 + 0.046 * ease(0, 0.16, rim) - ruts - down + 0.006 * rolls(x * 7, 4, z * 7), z];
  }) }];
}

// What lies in the mud, long and dark, on its side of the way: from its thin end to the end its eyes
// are in, which is near the middle of the pond.
const BACK: readonly V3[] = [[-2.25, -0.62, -0.72], [-1.75, -0.52, -1.18], [-1.0, -0.47, -1.5], [-0.15, -0.44, -1.5], [0.5, -0.45, -1.28], [0.95, -0.5, -1.12], [1.2, -0.62, -1.05]];
const backThick = (t: number) => 0.34 * Math.sin(PI * clamp(t * 0.86 + 0.07)) ** 0.6 * mix(0.75, 1.05, t);
const POND_EYES: EyePair = { size: 0.092, gap: 0.36, at: [0.62, WATER + 0.004, -1.2], way: [0, 1, 0.02], up: [0, 0, -1] };
/** How far down its eyes go with the water, to lie on it. */
const EYES_DOWN = -0.065;

function sunken(): Drawn[] {
  const g = stem(BACK, (t, a) => backThick(t) * (1 + 0.1 * rolls(Math.cos(a) * 1.5, t * 7, Math.sin(a) * 1.5) + 0.03 * rolls(Math.cos(a) * 5, t * 24, Math.sin(a) * 5)), { sides: 26, steps: 40, seed: 5 });
  return [{ surface: "slick", geometry: g }];
}

/** The mud once it has dried: plates a hand wide with dark cracks between them, their edges curling up. None on the way, nor on what lies in it. */
function plates(): Drawn[] {
  const random = mulberry32(31);
  const STEP = 0.125;
  const seeds: V2[] = [];
  for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) seeds.push([(i + 0.5 * (j % 2) + (random() - 0.5) * 0.7) * STEP, (j + (random() - 0.5) * 0.7) * STEP]);
  const points: number[] = [];
  const faces: number[] = [];
  const tones: number[] = [];
  const onBack = (x: number, z: number) => BACK.some(([bx, , bz], i) => {
    const next = BACK[i + 1];
    if (!next) return false;
    const t = clamp(((x - bx) * (next[0] - bx) + (z - bz) * (next[2] - bz)) / ((next[0] - bx) ** 2 + (next[2] - bz) ** 2));
    return Math.hypot(x - mix(bx, next[0], t), z - mix(bz, next[2], t)) < 0.34;
  });
  seeds.forEach(([x, z]) => {
    const [sx, sz] = shore(Math.atan2(z / B, x / A));
    if (Math.hypot(x, z) > Math.hypot(sx, sz) * 0.93 || Math.abs(z) < WAY.half + 0.12 || onBack(x, z) || (z < -1.8 && Math.abs(x - OUTLET.x) < 0.7)) return;
    // The cell of what is nearer to this seed than to any other: a square cut by each neighbour's halfway line.
    let cell: V2[] = [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]];
    for (const [ox, oz] of seeds) {
      const [nx, nz] = [ox - x, oz - z];
      const d2 = nx * nx + nz * nz;
      if (d2 === 0 || d2 > 0.16) continue;
      const side = ([px, pz]: V2) => (px - x) * nx + (pz - z) * nz - d2 / 2;
      cell = cell.flatMap((p, i) => {
        const q = cell[(i + 1) % cell.length]!;
        const [a, b] = [side(p), side(q)];
        const cutAt: V2 = [p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)];
        return a <= 0 ? (b <= 0 ? [p] : [p, cutAt]) : b <= 0 ? [cutAt] : [];
      });
    }
    if (cell.length < 3) return;
    const gap = 0.86 + 0.06 * random();
    const tone = 0.86 + 0.26 * random();
    const base = tones.length;
    const add = (px: number, pz: number, up: number, k: number) => {
      points.push(px, high(px, pz) + up, pz);
      tones.push(tone * k);
    };
    add(x, z, 0.02, 0.94);
    // Three rings: a shallow dish, its edge curled up, and its side going down into the crack.
    for (const [k, up, light] of [[0.62, 0.021, 1], [1, 0.029, 1.12], [1.05, -0.02, 0.4]] as const) for (const [px, pz] of cell) add(x + (px - x) * gap * k, z + (pz - z) * gap * k, up, light);
    const n = cell.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push(base, base + 1 + j, base + 1 + i);
      for (const r of [0, 1]) {
        const [p, q] = [base + 1 + r * n, base + 1 + (r + 1) * n];
        faces.push(p + i, p + j, q + i, p + j, q + j, q + i);
      }
    }
  });
  return [{ part: "cracks", surface: "mudDry", geometry: skin(points, faces, tones, 77) }];
}

// The two lids: halves of a shell that turns about a line under the pond, as lids go over an eye. At
// rest they are in the ground outside the stones, and shut they meet over the middle.
const LID = { round: 3.85, high: 2 };
/** How far below the ground that line is, and how far from it the shell. */
const DOWN = (LID.round ** 2 - LID.high ** 2) / (2 * LID.high);
const SHELL = DOWN + LID.high;
/** Half the shell's length along the line. */
const LONG = LID.round / Math.sqrt(1 - (DOWN / SHELL) ** 2);
/** How far a lid turns from shut to under the ground. */
const OPEN = Math.acos(DOWN / SHELL) + 0.07;

function lid(side: 1 | -1): Drawn[] {
  const part = side === 1 ? "lid-near" : "lid-far";
  const U = 70;
  /** Where the lids meet: a ragged line both follow. */
  const seam = (x: number) => 0.05 * rolls(x * 1.6, 3, 9) + 0.022 * rolls(x * 5, 3, 9);
  const low = Math.acos(DOWN / SHELL) + 0.12;
  const place = (x: number, turn: number, thick: number): V3 => {
    const r = SHELL * Math.sqrt(Math.max(0, 1 - (x / LONG) ** 2)) - thick;
    return [x, -DOWN + Math.cos(turn) * r, Math.sin(turn) * r];
  };
  // The lines across it: `from` and `to` are shares of the way from its seam down to its foot, `thick` how deep under the turf.
  const strip = (rows: number, at: (v: number) => readonly [share: number, thick: number], rough: number, flip: boolean) =>
    sheet(U, rows, (u, v) => {
      const x = (2 * u - 1) * LONG * 0.985;
      const [share, thick] = at(v);
      const from = side * seam(x);
      const lumps = rough * (rolls(x * 2, share * 6, side * 4) + 0.5 * rolls(x * 6, share * 17, side * 4)) * Math.min(1, share * 8 + 0.3);
      return place(x, side * (from + 0.012 + (low - from) * share), thick - lumps);
    }, { flip: side === 1 ? flip : !flip });
  const random = mulberry32(side + 12);
  const hang: BufferGeometry[] = [];
  for (let i = 0; i < 120; i++) {
    const x = (2 * ((i + random()) / 120) - 1) * LONG * 0.93;
    const turn = side * (side * seam(x) + 0.02 + 0.03 * random());
    hang.push(put(tuft(0.13 + 0.1 * random(), 6, i + 3, 0.8), place(x, turn, 0.01), [-side * (0.5 + 0.6 * random()), 0, 0]));
  }
  for (let i = 0; i < 150; i++) {
    const x = (2 * random() - 1) * LONG * 0.8;
    const turn = side * (0.12 + 0.75 * random());
    hang.push(put(tuft(0.1 + 0.08 * random(), 6, i + 300, 0.6), place(x, turn, 0.0), [turn, 0, 0]));
  }
  return ([
    { surface: "grass", geometry: strip(16, (v) => [v, 0], 0.05, false) },
    { surface: "earth", geometry: strip(4, (v) => [0.006 * Math.sin(v * PI), 0.19 * v], 0.03, true) },
    { surface: "dark", geometry: strip(8, (v) => [v, 0.19], 0.02, true) },
    { surface: "grass", geometry: merged(hang) },
  ] satisfies Drawn[]).map((d) => ({ ...d, part }));
}

/** Reeds in two clumps at the back, on either side of the outlet. */
function reeds(): Drawn[] {
  const random = mulberry32(177);
  const leaves: BufferGeometry[] = [];
  const heads: BufferGeometry[] = [];
  for (const [from, to, count] of [[-2.95, -2.5, 26], [-1.3, -0.78, 22]] as const) for (let i = 0; i < count; i++) {
    const [sx, sz] = shore(mix(from, to, (random() + random()) / 2), 0.94 + 0.09 * random());
    const tall = 0.7 + 0.65 * random();
    const [lx, lz] = [(random() - 0.5) * 0.45 * tall, (random() - 0.4) * 0.3 * tall];
    if (i % 6 === 0) {
      const tip: V3 = [sx + lx * 0.25, tall * 1.08, sz + lz * 0.25];
      leaves.push(bent([[sx, -0.4, sz], [sx + lx * 0.08, tall * 0.5, sz], tip], 0.008, 4, 4));
      heads.push(bent([[tip[0] - lx * 0.03, tip[1] - 0.14, tip[2]], [tip[0], tip[1] - 0.06, tip[2]], [tip[0] + lx * 0.02, tip[1] + 0.03, tip[2]]], 0.02, 6, 4));
      continue;
    }
    const turn = random() * 3.1;
    const [cx, cz] = [Math.cos(turn), Math.sin(turn)];
    leaves.push(sheet(1, 6, (u, v) => {
      const w = 0.018 * (1 - v ** 2.2) * (u - 0.5) * 2;
      return [sx + lx * v ** 2.2 + cx * w, -0.4 + (tall + 0.4) * (v - 0.12 * v ** 5), sz + lz * v ** 2.2 + cz * w];
    }));
  }
  return [{ surface: "reed", geometry: merged(leaves) }, { surface: "woodDark", geometry: merged(heads) }];
}

function pond(sunk: boolean): Drawn[] {
  // Its eyes first: a ball's bumps are by how many pieces came before it, and they are the same eyes wherever it lies.
  const out: Drawn[] = [...eyes(POND_EYES), ...ground(sunk), ...road(sunk), ...sunken(), ...plates(), ...lid(1), ...lid(-1), ...reeds()];
  out.push({ part: "water", surface: "waterPond", geometry: merged([
    sheet(72, 6, (u, v) => {
      const [x, z] = shore(-u * PI * 2, 1.0 - v * 0.9999);
      return [x, WATER, z];
    }, { flip: true }),
    sheet(2, 6, (u, v) => [OUTLET.x + (2 * u - 1) * (OUTLET.half + 0.06), WATER - 0.002, mix(-1.9, OUTLET.gate, v)], { flip: true }),
  ]) });
  // What runs out under the gate while it empties.
  out.push({ part: "stream", surface: "waterPond", geometry: sheet(4, 14, (u, v) => {
    const z = mix(OUTLET.gate + 0.35, -HALF + 0.3, v);
    return [OUTLET.x + (2 * u - 1) * (OUTLET.half - 0.1) * mix(1, 0.4, v ** 2), high(OUTLET.x, z) + 0.09 + 0.012 * rolls(u * 4, v * 9, 2), z];
  }, { flip: true }) });
  STONES.turns.forEach((deg, i) => {
    const a = (deg / 180) * PI;
    const at: V3 = [Math.cos(a) * STONES.out, 0, Math.sin(a) * STONES.out * (B / A) ** 0.5];
    // Long along the rim, whoever kneels on it facing the water.
    const turn = PI / 2 - a + 0.12 * Math.sin(i * 4);
    const [w, d] = [STONES.w * (1 + 0.07 * Math.sin(i * 7)), STONES.d * (1 + 0.07 * Math.cos(i * 5))];
    out.push({ surface: "fieldstone", geometry: toned(put(restStone(w, 0.05, d, 3 + i * 5.3, 4), at, [0, turn, 0]), 1.12) });
    out.push({ surface: "grass", geometry: put(grownIn(w, d, 90 + i * 31, 9, 0.1), at, [0, turn, 0]) });
  });
  const random = mulberry32(23);
  for (const [x, z, size] of [[-3.75, -3.4, 0.2], [-3.4, -3.75, 0.12], [3.7, 3.55, 0.13]] as const) out.push({ surface: "fieldstone", geometry: put(ball(size, [1.25, 0.75, 1], 0.18, 2), [x, size * 0.35, z], [0, x * 5, 0]) });
  // Grass wherever nobody treads: not on the road, round the stones, or in the outlet.
  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 420; i++) {
    const [x, z] = [(random() * 2 - 1) * (HALF - 0.08), (random() * 2 - 1) * (HALF - 0.08)];
    const r = Math.hypot(x, z);
    if (r < 3.72 || Math.abs(z) < 0.85) continue;
    const by = z < OUTLET.gate && Math.abs(x - OUTLET.x) < 0.75;
    if (z < -2 && Math.abs(x - OUTLET.x) < 0.7 && !by) continue;
    tufts.push(put(tuft((z < 0 ? 0.13 : 0.09) + 0.12 * random() + (by ? 0.12 : 0), 8, i), [x, Math.min(0, high(x, z)), z]));
  }
  // Sedge over the outlet's end, where it is lost in the grass.
  for (let i = 0; i < 46; i++) {
    const [x, z] = [OUTLET.x + (random() * 2 - 1) * 0.62, mix(-4.35, -HALF + 0.3, random())];
    tufts.push(put(tuft(0.24 + 0.18 * random(), 8, i + 700, 0.7, 0.013), [x, high(x, z), z]));
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  if (sunk) {
    // The meadow's short grass goes on over its turf to the water, thinner between the stones.
    const short: BufferGeometry[] = [];
    for (let i = 0; i < 1500; i++) {
      const [x, z] = [(random() * 2 - 1) * 4.6, (random() * 2 - 1) * 4.6];
      const r = Math.hypot(x, z);
      const [sx, sz] = shore(Math.atan2(z / B, x / A), 1.04);
      if (r < Math.hypot(sx, sz) || r > 4.6 || Math.abs(z) < 0.8 + 0.2 * random() || (z < -2 && Math.abs(x - OUTLET.x) < 0.7)) continue;
      if (STONES.turns.some((deg) => Math.hypot(x - Math.cos((deg / 180) * PI) * STONES.out, z - Math.sin((deg / 180) * PI) * STONES.out * (B / A) ** 0.5) < 0.4)) continue;
      short.push(put(tuft(0.08 + 0.1 * random(), 6, i + 900, 0.6, 0.009), [x, Math.min(0, high(x, z)) + 0.01, z]));
    }
    out.push({ surface: "turf", geometry: merged(short) });
  }
  return out;
}

function body(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  const BOTTOM = -0.9;
  const out: BodyBox[] = [];
  // The grass round it, in strips along x that end at the shore. The road's own strip ends where the way goes down.
  const strips = [WAY.half, 1.3, 1.75, 2.15, 2.48, B];
  strips.slice(1).forEach((to, i) => {
    const from = strips[i]!;
    const x = shore(Math.asin(Math.min(1, (from + to) / 2 / B)))[0];
    for (const s of [1, -1]) for (const t of [1, -1]) out.push(box(s === 1 ? x : -HALF, s === 1 ? HALF : -x, BOTTOM, 0, t === 1 ? from : -to, t === 1 ? to : -from));
  });
  for (const s of [1, -1]) out.push(box(s === 1 ? WAY.from : -HALF, s === 1 ? HALF : -WAY.from, BOTTOM, 0, -WAY.half, WAY.half));
  out.push(box(-HALF, HALF, BOTTOM, 0, B, HALF), box(-HALF, OUTLET.x - OUTLET.half, BOTTOM, 0, -HALF, -B), box(OUTLET.x + OUTLET.half, HALF, BOTTOM, 0, -HALF, -B));
  out.push(box(OUTLET.x - OUTLET.half, OUTLET.x + OUTLET.half, BOTTOM, -OUTLET.deep, OUTLET.gate - 0.3, -B), box(OUTLET.x - OUTLET.half, OUTLET.x + OUTLET.half, BOTTOM, -OUTLET.deep * 0.45, -HALF, OUTLET.gate - 0.3));
  // Its sides are steps too, so that she can walk out of it as out of the pond.
  for (const s of [1, -1]) out.push(box(OUTLET.x + s * (OUTLET.half - 0.1) - 0.1, OUTLET.x + s * (OUTLET.half - 0.1) + 0.1, BOTTOM, -OUTLET.deep / 2, OUTLET.gate - 0.3, -B));
  // Its bed, and the bank down to it in steps so low that whoever strays from the way walks out again anywhere.
  out.push(box(-A, A, BOTTOM, BED, -B, B));
  BANK.forEach(([k, deep]) => {
    strips.slice(1).forEach((to, i) => {
      const [z0, z1] = [Math.max(WAY.half, strips[i]! * k), to * k];
      if (z1 <= z0) return;
      const x = shore(Math.asin(Math.min(1, (strips[i]! + to) / 2 / B)), k)[0];
      for (const s of [1, -1]) for (const t of [1, -1]) out.push(box(s === 1 ? x : -A, s === 1 ? A : -x, BOTTOM, -deep, t === 1 ? z0 : -z1, t === 1 ? z1 : -z0));
    });
    for (const t of [1, -1]) out.push(box(-A, A, BOTTOM, -deep, t === 1 ? B * k : -B, t === 1 ? B : -B * k));
  });
  // The level part of the way, and the mud beside it.
  out.push(box(-WAY.level, WAY.level, BOTTOM, -WAY.deep, -WAY.half, WAY.half));
  for (const t of [1, -1]) out.push(box(-2, 2, BOTTOM, (BED - WAY.deep) / 2, t === 1 ? WAY.half : -1, t === 1 ? 1 : -WAY.half));
  // What lies in the mud: she can stand on it.
  out.push(box(-1.7, 1.05, BOTTOM, -0.42, -1.9, -0.9), box(-1.5, 0.85, BOTTOM, -0.28, -1.68, -1.12));
  // The way down to it and up again, at both ends.
  for (const s of [1, -1] as const) {
    const long = Math.hypot(WAY.from - WAY.level, WAY.deep);
    const [nx, ny] = [(-s * WAY.deep) / long, (WAY.from - WAY.level) / long];
    const thick = 0.3;
    out.push({ at: [(s * (WAY.from + WAY.level)) / 2 - (nx * thick) / 2, -WAY.deep / 2 - (ny * thick) / 2, 0], size: [long, thick, 2 * WAY.half], slope: { down: s === 1 ? "-x" : "+x", degrees: (Math.atan2(WAY.deep, WAY.from - WAY.level) * 180) / PI } });
  }
  return out;
}

const CRACKS_UNDER = { cracks: { at: [0, -0.045, 0], hidden: true } } as const;
const LIDS_OPEN = { "lid-near": { turn: [OPEN, 0, 0], about: [0, -DOWN, 0], hidden: true }, "lid-far": { turn: [-OPEN, 0, 0], about: [0, -DOWN, 0], hidden: true } } as const;
const DRY = { stream: { at: [0, -0.12, 0], hidden: true } } as const;
const SUNK = [0, BED - 0.1 - WATER, 0] as const;

const sixPond: MadeThing = {
  id: "six-pond",
  name: "Pond with six stones round it",
  category: "terrain",
  settings: ["water", "village", "road"],
  draw: () => pond(false),
  states: {
    full: { label: "Full", seconds: 1.4, parts: { ...CRACKS_UNDER, ...LIDS_OPEN, ...DRY, eyes: shutEyes(POND_EYES) } },
    watching: { label: "Eyes under the water", seconds: 0.7, parts: { ...CRACKS_UNDER, ...LIDS_OPEN, ...DRY } },
    closing: { label: "Banks shut over it", seconds: 0.4, parts: { ...CRACKS_UNDER, ...DRY } },
    draining: { label: "Running out", seconds: 2, parts: { ...CRACKS_UNDER, ...LIDS_OPEN, water: { at: SUNK }, eyes: { at: [0, EYES_DOWN, 0] } } },
    dry: { label: "Dry, with a way across", seconds: 1.2, parts: { ...LIDS_OPEN, ...DRY, water: { at: SUNK, hidden: true }, eyes: { ...shutEyes(POND_EYES), at: [0, EYES_DOWN, 0] } } },
  },
  body: body(),
  references: ponds[0]!.references,
  changed: "Much smaller than the ponds photographed and nearly round, with its reeds at the back only, so that they hide nobody.",
  guessed: "That it is someone in disguise: the six stones round its rim, the eyes under its water, its banks that shut over it like lids, and what lies in its mud. The way across its bed, the outlet, and the measures.",
};

/** The same pond, for a level whose own ground comes up to its stones: leave that ground out from over the water and the outlet, no further out than 3.5 m. */
const sunkPond: MadeThing = { ...sixPond, id: "six-pond-sunk", name: "Pond with six stones, to lie in a level's ground", draw: () => pond(true) };

export default [sixPond, sunkPond];
