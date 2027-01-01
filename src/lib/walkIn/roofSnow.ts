// Snow on a roof: one piece that lies over whatever covering the roof has, worked out from what is
// drawn there, so that every building of the catalogue can have it. It is part of the roof it lies on,
// and goes with that when the roof hides Elli.
//
// `thick` is an even quilt with a clean edge at the eaves, as on a house whose roof keeps the warmth
// in. `thin` is patchy, with the covering showing through where it has blown off or melted. Neither lies
// against a chimney, and a level can name other places that are kept thawed, as over a hearth whose
// smoke goes out through the roof.
//
// Its sources are in ./coverings/sources.ts.

import { BufferGeometry, Float32BufferAttribute } from "three";
import { hash3 } from "../random";
import type { Drawing } from "./coverings";
import type { SurfaceName } from "./surfaces";

export const SNOW_LOADS = ["thin", "thick"] as const;
export type SnowLoad = (typeof SNOW_LOADS)[number];

/** How snow lies on a building's roofs. */
export interface RoofSnow {
  lies: SnowLoad;
  /** Where warmth keeps it thawed, besides round the chimneys: places in the building's own frame, and how far round each. */
  thawed?: readonly { x: number; z: number; radius: number }[];
}

/** What a roof is covered with: snow lies on this, and on what stands no higher over it than `RIDGE`, as a ridge's boards and stones. */
const COVERS: ReadonlySet<SurfaceName> = new Set(["thatch", "thatchEnd", "turf", "shinglesX", "shinglesZ", "roofBoardsX", "roofBoardsZ"]);
const RIDGE = 0.18;

/** How deep it lies, how far apart its points are, and how far from a chimney it begins, in metres. */
const LOADS = {
  thick: { deep: 0.21, step: 0.36, warm: 0.12 },
  thin: { deep: 0.11, step: 0.24, warm: 0.55 },
} as const satisfies Record<SnowLoad, { deep: number; step: number; warm: number }>;

/** What is lower than this, in metres, or smaller, in square metres, is no roof: a building's foot can have the same boards. */
const ROOF = { low: 0.7, small: 1.5 } as const;
/** The side of the squares the roof is measured in. */
const CELL = 0.07;
/** Loose straws and a fringe are smaller than this, in square metres, and carry no snow. */
const STRAW = 0.006;
/** How far it hangs over the edge, and how far its edge reaches down onto the roof. */
const [OVER, INTO] = [0.05, 0.05];

const smooth = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Soft noise over the ground, between 0 and 1. */
function patches(x: number, z: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [a, b] = [smooth(0, 1, x - i), smooth(0, 1, z - j)];
  const at = (m: number, n: number) => hash3(i + m + 0.31, j + n + 0.77, seed);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

/** Calls `at` with the height of each triangle of `g` over the middle of every square it covers. */
function measure(g: BufferGeometry, x0: number, z0: number, wide: number, long: number, least: number, at: (k: number, y: number) => void): void {
  const p = g.getAttribute("position");
  const count = g.index ? g.index.count : p.count;
  const point = (n: number) => (g.index ? g.index.getX(n) : n);
  for (let n = 0; n < count; n += 3) {
    const [a, b, c] = [point(n), point(n + 1), point(n + 2)];
    const [ax, ay, az] = [(p.getX(a) - x0) / CELL, p.getY(a), (p.getZ(a) - z0) / CELL];
    const [bx, by, bz] = [(p.getX(b) - x0) / CELL, p.getY(b), (p.getZ(b) - z0) / CELL];
    const [cx, cy, cz] = [(p.getX(c) - x0) / CELL, p.getY(c), (p.getZ(c) - z0) / CELL];
    // Twice its area as seen from above, in squares: next to none for what stands upright.
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) * CELL * CELL < 2 * least) continue;
    const [i0, i1] = [Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), Math.min(wide - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))];
    const [j0, j1] = [Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.5)), Math.min(long - 1, Math.floor(Math.max(az, bz, cz) - 0.5))];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [x, z] = [i + 0.5, j + 0.5];
      const u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area;
      const v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      at(j * wide + i, u * ay + v * by + (1 - u - v) * cy);
    }
  }
}

/** The snow on what `drawn` covers a roof with, or null where it covers none. */
export function roofSnow(drawn: readonly Drawing[], { lies, thawed = [] }: RoofSnow): BufferGeometry | null {
  const covers = drawn.filter((d) => COVERS.has(d.surface));
  if (covers.length === 0) return null;
  const { deep, step, warm } = LOADS[lies];
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { geometry } of covers) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    [x0, x1, z0, z1] = [Math.min(x0, min.x), Math.max(x1, max.x), Math.min(z0, min.z), Math.max(z1, max.z)];
  }
  const [wide, long] = [Math.ceil((x1 - x0) / CELL) + 1, Math.ceil((z1 - z0) / CELL) + 1];
  const top = new Float32Array(wide * long).fill(-Infinity);
  for (const { geometry } of covers) measure(geometry, x0, z0, wide, long, STRAW, (k, y) => void (y > ROOF.low && (top[k] = Math.max(top[k]!, y))));
  if (top.filter((y) => y !== -Infinity).length * CELL * CELL < ROOF.small) return null;
  // What else is up there: boards along the ridge lie under the snow too, and a chimney stands out of it.
  const over = new Float32Array(wide * long).fill(-Infinity);
  for (const { surface, geometry } of drawn) if (!COVERS.has(surface)) measure(geometry, x0, z0, wide, long, 0, (k, y) => void (over[k] = Math.max(over[k]!, y)));
  const chimneys: [number, number][] = [];
  for (let k = 0; k < top.length; k++) {
    if (top[k] === -Infinity || over[k]! <= top[k]!) continue;
    if (over[k]! < top[k]! + RIDGE) top[k] = over[k]!;
    else chimneys.push([(k % wide) + 0.5, Math.floor(k / wide) + 0.5]);
  }
  /** How far a place is from the nearest chimney, in metres. */
  const fromChimney = (x: number, z: number) => {
    let least = Infinity;
    for (const [i, j] of chimneys) least = Math.min(least, (i * CELL + x0 - x) ** 2 + (j * CELL + z0 - z) ** 2);
    return Math.sqrt(least);
  };
  const cell = (x: number, z: number) => {
    const [i, j] = [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
    return i < 0 || j < 0 || i >= wide || j >= long ? -1 : j * wide + i;
  };
  const covered = (x: number, z: number) => {
    const k = cell(x, z);
    return k >= 0 && top[k] !== -Infinity;
  };
  /** The roof's height round a place: the snow evens out what is smaller than `r`. */
  const roof = (x: number, z: number, r: number) => {
    let [sum, n] = [0, 0];
    for (let a = -r; a <= r + 1e-6; a += CELL) for (let b = -r; b <= r + 1e-6; b += CELL) {
      // As much of either side, so that it doesn't sink at an edge.
      if (!covered(x + a, z + b) || !covered(x - a, z - b)) continue;
      sum += top[cell(x + a, z + b)]!;
      n++;
    }
    return n > 0 ? sum / n : top[cell(x, z)]!;
  };
  let [low, high] = [Infinity, -Infinity];
  for (const y of top) if (y !== -Infinity) [low, high] = [Math.min(low, y), Math.max(high, y)];
  /** How high it stands over the roof, `y`, at a place: below 0 where there is none. */
  const height = (x: number, z: number, y: number) => {
    let warmth = smooth(warm * 2.4, warm * 0.8, fromChimney(x, z) + 0.12 * patches(x * 3, z * 3, 7));
    for (const t of thawed) warmth = Math.max(warmth, smooth(t.radius * 1.35, t.radius * 0.7, Math.hypot(x - t.x, z - t.z) + 0.35 * t.radius * (patches(x * 1.9, z * 1.9, 3) - 0.5)));
    // Thin, it goes first up by the ridge, where warm air gathers under the roof, and holds longest by the eaves.
    const lying = lies === "thick" ? 0.9 + 0.2 * patches(x * 0.6, z * 0.6, 5) : 2.4 * (0.72 * patches(x * 0.62, z * 0.62, 11) + 0.28 * patches(x * 1.45, z * 1.45, 13) - 0.12 - 0.36 * ((y - low) / (high - low)));
    return deep * Math.min(1.2, lying) * (1 - warmth) - (deep + 0.05) * warmth;
  };

  // A grid of points over it, those outside drawn in to its edge.
  const [nx, nz] = [Math.max(2, Math.ceil((x1 - x0) / step)), Math.max(2, Math.ceil((z1 - z0) / step))];
  const points: { x: number; z: number; y: number; h: number; edge: boolean }[] = [];
  const index = new Map<number, number>();
  const point = (i: number, j: number): number | null => {
    const key = j * (nx + 1) + i;
    const known = index.get(key);
    if (known !== undefined) return known < 0 ? null : known;
    let [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz];
    if (!covered(x, z)) {
      let [best, least] = [null as [number, number] | null, (1.5 * step) ** 2];
      for (let a = -1.5 * step; a <= 1.5 * step; a += CELL) for (let b = -1.5 * step; b <= 1.5 * step; b += CELL) {
        const far = a * a + b * b;
        if (far < least && covered(x + a, z + b)) [best, least] = [[x + a, z + b], far];
      }
      if (!best) return index.set(key, -1), null;
      [x, z] = best;
    }
    const y = roof(x, z, lies === "thick" ? 0.21 : 0.14);
    points.push({ x, z, y, h: Math.max(-0.12, height(x, z, y)), edge: false });
    index.set(key, points.length - 1);
    return points.length - 1;
  };
  const inside = (i: number, j: number) => covered(x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz) || covered(x0 + ((x1 - x0) * i) / nx + CELL / 2, z0 + ((z1 - z0) * j) / nz + CELL / 2);
  const faces: number[] = [];
  /** Which way round a triangle goes, seen from above, and whether it is one at all. */
  const add = (a: number, b: number, c: number) => {
    const [p, q, r] = [points[a]!, points[b]!, points[c]!];
    const area = (q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z);
    if (area < 0.002 || Math.max(p.h, q.h, r.h) <= 0) return;
    faces.push(a, b, c);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (![[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([m, n]) => inside(m!, n!))) continue;
    const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
    if (a === null || b === null || c === null || d === null) continue;
    // Cut turn about, so that no ridges line up.
    if ((i + j) % 2) add(a, c, b), add(b, c, d);
    else add(a, c, d), add(a, d, b);
  }
  if (faces.length === 0) return null;

  // Its edge: what only one triangle has is closed down to the roof.
  const sides = new Map<string, [number, number]>();
  for (let f = 0; f < faces.length; f += 3) for (const [a, b] of [[faces[f]!, faces[f + 1]!], [faces[f + 1]!, faces[f + 2]!], [faces[f + 2]!, faces[f]!]] as const) {
    if (!sides.delete(`${b},${a}`)) sides.set(`${a},${b}`, [a, b]);
  }
  const outward = new Map<number, [number, number]>();
  for (const [a, b] of sides.values()) {
    const [dx, dz] = [points[b]!.x - points[a]!.x, points[b]!.z - points[a]!.z];
    for (const k of [a, b]) {
      const o = outward.get(k) ?? [0, 0];
      outward.set(k, [o[0] - dz, o[1] + dx]);
      points[k]!.edge = true;
    }
  }
  const [positions, colours]: [number[], number[]] = [[], []];
  for (const { x, y, z, h, edge } of points) {
    // A little lower at its edge, where it is rounded.
    positions.push(x, y + (edge && h > 0 ? h * 0.82 : h), z);
    const tone = 0.93 + 0.1 * patches(x * 1.1, z * 1.1, 17);
    colours.push(tone, tone, tone);
  }
  const foot = new Map<number, number>();
  for (const [k, [ox, oz]] of outward) {
    const { x, y, z, h } = points[k]!;
    const l = Math.hypot(ox, oz) || 1;
    const out = h > 0 ? OVER : 0;
    foot.set(k, positions.length / 3);
    positions.push(x + (ox / l) * out, y - INTO + Math.min(0, h), z + (oz / l) * out);
    colours.push(0.86, 0.88, 0.9);
  }
  for (const [a, b] of sides.values()) {
    if (points[a]!.h <= 0 && points[b]!.h <= 0) continue;
    const [c, d] = [foot.get(a)!, foot.get(b)!];
    faces.push(a, c, b, b, c, d);
  }
  // Only the points that a face uses: one without would have a normal without a length.
  const used = [...new Set(faces)];
  const at = new Map(used.map((k, i) => [k, i]));
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(used.flatMap((k) => positions.slice(k * 3, k * 3 + 3)), 3));
  g.setAttribute("color", new Float32BufferAttribute(used.flatMap((k) => colours.slice(k * 3, k * 3 + 3)), 3));
  g.setIndex(faces.map((k) => at.get(k)!));
  g.computeVertexNormals();
  return g;
}
