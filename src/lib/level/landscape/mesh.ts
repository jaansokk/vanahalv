// The land's surface and its water as triangles, cut across x into pieces, so that only those in view
// are drawn. The points lie on every step's and slope's own edges, so that where Elli walks the
// surface is the shapes' tops, close together near her ground and further apart beyond it. Pure, so
// it can be tested; the drawing is in ../../../world/landscape/.

import type { Area } from "../contract";
import { LAND_KINDS, type LandKind } from "./contract";
import { outside, type Break, type Land, type Way } from "./land";
import { ease } from "./lines";

/** The mesh's trial values, in metres. */
export const MESH = Object.freeze({
  /** How wide a piece is. */
  piece: 32,
  /** How far apart its points are on Elli's ground, and at most, far from it. */
  near: 0.7,
  far: 5,
  /** How much further apart they lie with each metre beyond it. */
  grow: 0.11,
  /** How far the surface goes down at a piece's edges, so that no gap shows between two. */
  skirt: 0.5,
});

/** A road's side is this far where no road runs near. */
const NO_ROAD = 60;

/** How far out from a road's edge a place is, no further than its verge reaches. Two roads that meet have the same there, whichever is the nearer. */
export const outOf = (road: Way | null): number => (road ? Math.min(VERGE, Math.abs(road.side) - road.half) : VERGE);
const VERGE = 2.5;

/** One piece of the surface. */
export interface LandPiece {
  positions: Float32Array;
  normals: Float32Array;
  /** The share of each kind at each point, in the order of `LAND_KINDS`: the first four, and the next three with how wet it is. Moss is what they, the peat and the snow leave, since all add up to one. */
  kindsA: Uint8Array;
  kindsB: Uint8Array;
  /** The share of peat at each point, and how low it lies by water with a shore of it, from 0 to 1. Null in a level that has none. */
  peat: Float32Array | null;
  /** The share of snow at each point, and how far it is out from the edge of the nearest road, below 0 on it, which is where the snow is trodden. Null in a level that has none. */
  snow: Float32Array | null;
  /** The road at each point: how far from its middle, half its width, how deep its ruts are, and how much grows between them. */
  way: Float32Array;
  indices: Uint32Array;
}

/** The points along one axis from `from` to `to`: every break, and as many between as `step` asks. */
function pointsAlong(from: number, to: number, breaks: readonly number[], step: (at: number) => number): number[] {
  const fixed = [from, ...breaks.filter((b) => b > from + 0.02 && b < to - 0.02).sort((a, b) => a - b), to];
  const out: number[] = [from];
  for (const next of fixed.slice(1)) {
    const last = out[out.length - 1]!;
    if (next - last < 0.004) continue;
    // Evenly by the spacing wanted, which changes along the way.
    let count = 0;
    for (let at = last; at < next - 1e-6; ) {
      const s = step(at);
      count += Math.min(1, (next - at) / s);
      at += s;
    }
    const n = Math.max(1, Math.round(count));
    if (n > 1) {
      const marks: number[] = [];
      let at = last;
      for (let i = 1; i < n; i++) marks.push((at += step(at)));
      // Stretched to end where the next break is.
      const by = (next - last) / (at + step(at) - last);
      for (const m of marks) out.push(last + (m - last) * by);
    }
    out.push(next);
  }
  return out;
}

const within = (breaks: readonly Break[], lo: number, hi: number) => breaks.filter((b) => b.to >= lo && b.from <= hi).map((b) => b.at);

/** Whether the land has peat and snow anywhere, which its material draws only where they are. */
export function drawsIn({ def }: Pick<Land, "def">): { peaty: boolean; snowy: boolean } {
  const has = (kind: LandKind) => def.around === kind || [...def.ground, ...(def.patches ?? []), ...(def.roads ?? [])].some((d) => d.of === kind) || (def.water ?? []).some((w) => w.shore === kind);
  return { peaty: has("peat"), snowy: has("snow") };
}

/** The land's pieces. */
export function landPieces(land: Land): LandPiece[] {
  const { extent } = land;
  const { peaty, snowy } = drawsIn(land);
  const pieces: LandPiece[] = [];
  const spacing = (away: number) => Math.min(MESH.far, MESH.near + Math.max(0, away - 3) * MESH.grow);
  const toFirm = (at: number, axis: "x" | "z", among: readonly Area[]) => among.reduce((d, a) => Math.min(d, Math.max(0, a[axis][0] - at, at - a[axis][1])), 200);
  const count = Math.max(1, Math.round((extent.x[1] - extent.x[0]) / MESH.piece));
  const cut = (i: number) => extent.x[0] + ((extent.x[1] - extent.x[0]) * i) / count;
  for (let i = 0; i < count; i++) {
    const [x0, x1] = [cut(i), cut(i + 1)];
    const here = land.firm.filter((a) => a.x[1] > x0 - 6 && a.x[0] < x1 + 6);
    const xs = pointsAlong(x0, x1, within(land.breaks.x, -Infinity, Infinity), (x) => spacing(toFirm(x, "x", land.firm)));
    const zs = pointsAlong(extent.z[0], extent.z[1], within(land.breaks.z, x0, x1), (z) => spacing(here.length > 0 ? toFirm(z, "z", here) : 10 + toFirm(z, "z", land.firm)));
    pieces.push(piece(land, xs, zs, peaty, snowy));
  }
  return pieces;
}

function piece(land: Land, xs: readonly number[], zs: readonly number[], peaty: boolean, snowy: boolean): LandPiece {
  const [w, h] = [xs.length, zs.length];
  // Each point once, and once more down the skirt along both ends.
  const total = w * h + 2 * h;
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const kindsA = new Uint8Array(total * 4);
  const kindsB = new Uint8Array(total * 4);
  const peat = peaty ? new Float32Array(total * 2) : null;
  const snow = snowy ? new Float32Array(total * 2) : null;
  const way = new Float32Array(total * 4);
  const heights = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) heights[i + w * j] = land.height(xs[i]!, zs[j]!);
  const put = (at: number, from: number, i: number, j: number, down: number) => {
    const [x, z] = [xs[i]!, zs[j]!];
    positions.set([x, heights[from]! - down, z], at * 3);
    // By the slopes of its neighbours, the nearer weighing more, so that a coarse edge doesn't bend it.
    const slope = (before: number, after: number, a: number, b: number, line: readonly number[], n: number) => {
      const left = n > 0 ? (heights[from]! - heights[before]!) / (line[n]! - line[n - 1]!) : null;
      const right = n < line.length - 1 ? (heights[after]! - heights[from]!) / (line[n + 1]! - line[n]!) : null;
      if (left === null || right === null) return left ?? right ?? 0;
      return (left * b + right * a) / (a + b);
    };
    const gx = slope(from - 1, from + 1, i > 0 ? xs[i]! - xs[i - 1]! : 1, i < w - 1 ? xs[i + 1]! - xs[i]! : 1, xs, i);
    const gz = slope(from - w, from + w, j > 0 ? zs[j]! - zs[j - 1]! : 1, j < h - 1 ? zs[j + 1]! - zs[j]! : 1, zs, j);
    const long = Math.hypot(gx, 1, gz);
    normals.set([-gx / long, 1 / long, -gz / long], at * 3);
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const at = i + w * j;
      const [x, z] = [xs[i]!, zs[j]!];
      put(at, at, i, j, 0);
      const k = land.kinds(x, z);
      for (let n = 0; n < 4; n++) kindsA[at * 4 + n] = Math.round(k[n]! * 255);
      for (let n = 4; n < 7; n++) kindsB[at * 4 + n - 4] = Math.round(k[n]! * 255);
      kindsB[at * 4 + 3] = Math.round(damp(land, x, z, heights[at]!) * 255);
      peat?.set([k[PEAT]!, low(land, x, z, heights[at]!)], at * 2);
      const road = land.way(x, z);
      snow?.set([k[SNOW]!, outOf(road)], at * 2);
      way.set(road ? [road.side, road.half, road.ruts, road.grown] : [NO_ROAD, 1, 0, 0], at * 4);
    }
  }
  const indices: number[] = [];
  const open = (i: number, j: number) => !land.gap((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2);
  for (let j = 0; j + 1 < h; j++) {
    for (let i = 0; i + 1 < w; i++) {
      if (!open(i, j)) continue;
      const a = i + w * j;
      // Along the way the ground bends less, so that a ridge isn't cut into teeth.
      if (Math.abs(heights[a]! - heights[a + w + 1]!) <= Math.abs(heights[a + 1]! - heights[a + w]!)) indices.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
      else indices.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  for (const end of [0, 1]) {
    const i = end * (w - 1);
    const base = w * h + end * h;
    for (let j = 0; j < h; j++) {
      const from = i + w * j;
      const at = base + j;
      put(at, from, i, j, MESH.skirt);
      kindsA.copyWithin(at * 4, from * 4, from * 4 + 4);
      kindsB.copyWithin(at * 4, from * 4, from * 4 + 4);
      peat?.copyWithin(at * 2, from * 2, from * 2 + 2);
      snow?.copyWithin(at * 2, from * 2, from * 2 + 2);
      way.copyWithin(at * 4, from * 4, from * 4 + 4);
      if (j + 1 === h || !open(Math.min(i, w - 2), j)) continue;
      if (end === 0) indices.push(from, at, at + 1, from, at + 1, from + w);
      else indices.push(from, at + 1, at, from, from + w, at + 1);
    }
  }
  return { positions, normals, kindsA, kindsB, peat, snow, way, indices: new Uint32Array(indices) };
}

const PEAT = LAND_KINDS.indexOf("peat");
const SNOW = LAND_KINDS.indexOf("snow");

/** How wet the ground is there, from 0 to 1: under water and just above it. By a shore of peat it is `low` instead, which darkens it and never makes it shine. */
function damp(land: Land, x: number, z: number, y: number): number {
  let wet = 0;
  for (const v of land.waters) {
    const off = outside(v.area, x, z);
    if (off < 2 && !v.peaty) wet = Math.max(wet, ease(0.3, 0.02, y - v.y) * ease(0.8, 0, off) * (v.ours ? ease(0, 0.6, land.loose(x, z)) : 1));
  }
  return wet;
}

/** How low the ground lies by water with a shore of peat, from 0 a hand above it to 1 at its edge and under it. */
function low(land: Land, x: number, z: number, y: number): number {
  let most = 0;
  for (const v of land.waters) if (v.peaty) most = Math.max(most, ease(0.1, 0, y - v.y) * ease(1.2, 0, outside(v.area, x, z)));
  return most;
}

/** A sheet of still water, with how much of it shows at each point: none at the shore's edge. */
export interface WaterSheet {
  positions: Float32Array;
  /** How deep it is at each point, in metres, below 0 where the land rises out of it. */
  depths: Float32Array;
  indices: Uint32Array;
  /** Whether it is a forest lake's dark water. */
  dark: boolean;
}

/** The land's still water. Where two stretches overlap, only the first is drawn, so that neither shines through the other. */
export function waterSheets(land: Land): WaterSheet[] {
  return land.waters.map(({ y, area, dark }, n) => {
    const earlier = land.waters.slice(0, n).map((v) => v.area);
    const step = (v: number) => Math.max(0.5, v / 90);
    const along = (axis: "x" | "z") => {
      const [from, to] = area[axis];
      const cuts = [...land.breaks[axis].map((b) => b.at), ...earlier.flatMap((a) => a[axis])];
      return pointsAlong(from, to, cuts, () => step(to - from));
    };
    const [xs, zs] = [along("x"), along("z")];
    const w = xs.length;
    const positions = new Float32Array(w * zs.length * 3);
    const depths = new Float32Array(w * zs.length);
    const indices: number[] = [];
    zs.forEach((z, j) =>
      xs.forEach((x, i) => {
        positions.set([x, y, z], (i + w * j) * 3);
        depths[i + w * j] = y - land.height(x, z);
      }),
    );
    for (let j = 0; j + 1 < zs.length; j++) {
      for (let i = 0; i + 1 < w; i++) {
        const [mx, mz] = [(xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2];
        const a = i + w * j;
        if (Math.max(depths[a]!, depths[a + 1]!, depths[a + w]!, depths[a + w + 1]!) <= 0) continue;
        if (earlier.some((e) => outside(e, mx, mz) === 0)) continue;
        indices.push(a, a + w, a + w + 1, a, a + w + 1, a + 1);
      }
    }
    return { positions, depths, indices: new Uint32Array(indices), dark };
  });
}
