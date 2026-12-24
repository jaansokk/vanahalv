// What houses share: plaster walls with openings, fields of boards, windows, shutters, doors and their
// casings, and roofs covered piece by piece. Used by ./things/manor.ts and ./things/barracks.ts, and
// free for any other house.
//
// Each is made as if on a wall one looks straight at: x along the wall, y up from the floor, the
// wall's face at z 0, and the wall itself behind it, towards -z. `stand` then turns the lot and
// sets it where the wall is.

import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import { hash3, mulberry32 } from "../random";
import type { BodyBox } from "./contract";
import { cross, ease, mix, rolls, toned, unit } from "./growing";
import { box, cut, hewn, own, put, ring, rod, type Drawn, type V2, type V3 } from "./kit";
import type { SurfaceId } from "./surfaces";

/** An opening in a wall: its middle along the wall, its foot, and how wide and high it is. */
export interface Opening {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** How light a point of a surface is, against its plain colour. */
export type Tone = (x: number, y: number) => number;

/** Turns what was made on a wall about the vertical, `yaw` radians, and moves it: 0 faces +z, a quarter turn +x. */
export function stand(drawn: readonly Drawn[], at: V3, yaw = 0): Drawn[] {
  for (const d of drawn) put(d.geometry, at, [0, yaw, 0]);
  return [...drawn];
}
/** Puts pieces in a part. */
export const inPart = (drawn: readonly Drawn[], part: string): Drawn[] => drawn.map((d) => ({ ...d, part }));

// ---- Faces, each corner with its own light.

/** Gathers faces of one surface. Its grain is where a point is, so colour runs on through a wall. */
class Faces {
  private readonly at: number[] = [];
  private readonly n: number[] = [];
  private readonly tone: number[] = [];
  constructor(private readonly seed: number) {}
  /** Four corners, anticlockwise from outside. */
  quad(points: readonly V3[], normals: V3 | readonly V3[], tones: readonly number[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.at.push(...points[i]!);
      this.n.push(...((typeof normals[0] === "number" ? normals : normals[i]!) as V3));
      this.tone.push(tones[i]!);
    }
  }
  get empty(): boolean {
    return this.at.length === 0;
  }
  geometry(): BufferGeometry {
    const random = mulberry32(5003 * (this.seed + 1));
    const [ox, oy, oz] = [random() * 40, random() * 40, random() * 40];
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.at), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("grain", new BufferAttribute(new Float32Array(this.tone.flatMap((t, i) => [this.at[i * 3]! + ox, this.at[i * 3 + 1]! + oy, this.at[i * 3 + 2]! + oz, t])), 4));
    return own(g);
  }
}

/** `from` to `to` in steps of about `cell`, with every edge between them met. */
function steps(from: number, to: number, edges: readonly number[], cell: number): number[] {
  const stops = [...new Set([from, ...edges.filter((e) => e > from + 1e-4 && e < to - 1e-4), to])].sort((a, b) => a - b);
  return stops.slice(1).reduce<number[]>((out, b) => {
    const a = out[out.length - 1]!;
    const n = Math.max(1, Math.ceil((b - a) / cell));
    for (let i = 1; i <= n; i++) out.push(i === n ? b : mix(a, b, i / n));
    return out;
  }, [from]);
}

/** How far a plastered wall's face stands out at a point: it was smoothed by hand, and rolls a little. */
export const waver = (x: number, y: number, seed: number, uneven: number): number => uneven * (0.7 * rolls(x * 0.9 + seed * 3.1, y * 0.9, seed) + 0.3 * rolls(x * 2.7, y * 2.7 + seed, seed));

export interface WallOptions {
  /** Where it begins and ends along x, and its foot and top. */
  long: V2;
  high: V2;
  thick: number;
  holes?: readonly Opening[];
  face: SurfaceId;
  /** Its other side: left out where nobody sees it. */
  back?: SurfaceId;
  /** Its top and ends, where it is cut away to look in, as its face by default. */
  edge?: SurfaceId;
  /** The sides of its openings, as its face by default. */
  reveal?: SurfaceId;
  tone?: Tone;
  /** How high it goes where that isn't one height: under a vault, or up a gable. */
  top?: (x: number) => number;
  uneven?: number;
  cell?: number;
  seed?: number;
}

/** A plastered wall with square openings right through it. */
export function wall({ long, high, thick, holes = [], face, back, edge = face, reveal = face, tone = () => 1, top: under, uneven = 0.01, cell = 0.3, seed = 0 }: WallOptions): Drawn[] {
  const xs = steps(...long, holes.flatMap((h) => [h.x - h.w / 2, h.x + h.w / 2]), cell);
  const ys = steps(...high, holes.flatMap((h) => [h.y, h.y + h.h]), cell);
  const open = (x: number, y: number) => holes.some((h) => Math.abs(x - h.x) < h.w / 2 && y > h.y && y < h.y + h.h);
  const heaps = new Map<SurfaceId, Faces>();
  const of = (s: SurfaceId) => heaps.get(s) ?? heaps.set(s, new Faces(seed)).get(s)!;
  const low = (x: number, y: number) => (under ? Math.min(y, under(x)) : y);
  const front = (x: number, y: number): V3 => [x, low(x, y), waver(x, y, seed, uneven)];
  const behind = (x: number, y: number): V3 => [x, low(x, y), -thick - waver(x, y, seed + 7, uneven)];
  const normal = (x: number, y: number, way: 1 | -1): V3 => {
    const s = way > 0 ? seed : seed + 7;
    const e = 0.02;
    return unit([(waver(x - e, y, s, uneven) - waver(x + e, y, s, uneven)) / (2 * e), (waver(x, y - e, s, uneven) - waver(x, y + e, s, uneven)) / (2 * e), way]);
  };
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b, c, d] = [xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!];
    if (open((a + b) / 2, (c + d) / 2) || (under && Math.max(under(a), under(b)) <= c)) continue;
    const p: V2[] = [[a, c], [b, c], [b, d], [a, d]];
    of(face).quad(p.map(([x, y]) => front(x, y)), p.map(([x, y]) => normal(x, y, 1)), p.map(([x, y]) => tone(x, y)));
    if (!back) continue;
    const q = [...p].reverse();
    of(back).quad(q.map(([x, y]) => behind(x, y)), q.map(([x, y]) => normal(x, y, -1)), q.map(([x, y]) => tone(x, y)));
  }
  // Through the wall from face to back, along an edge that has the wall on its left going from p to q.
  const through = (s: SurfaceId, p: V2, q: V2, dark: number) => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const n: V3 = [(q[1] - p[1]) / long, -(q[0] - p[0]) / long, 0];
    const [t, u] = [tone(...p) * dark, tone(...q) * dark];
    of(s).quad([front(...p), behind(...p), behind(...q), front(...q)], n, [t, t, u, u]);
  };
  const along = (list: readonly number[], a: number, b: number) => list.filter((v) => v >= a - 1e-6 && v <= b + 1e-6);
  const run = (s: SurfaceId, points: readonly V2[], dark = 1) => points.slice(1).forEach((q, i) => through(s, points[i]!, q, dark));
  const [x0, x1, y0, y1] = [...long, ...high] as [number, number, number, number];
  const left = (h: Opening) => Math.max(x0, h.x - h.w / 2);
  const right = (h: Opening) => Math.min(x1, h.x + h.w / 2);
  const clear = (points: readonly V2[], s: SurfaceId) => points.slice(1).forEach((q, i) => {
    const p = points[i]!;
    const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (!open(Math.min(Math.max(mx, x0 + 1e-3), x1 - 1e-3), Math.min(Math.max(my, y0 + 1e-3), y1 - 1e-3))) through(s, p, q, 1);
  });
  clear([...xs].reverse().map((x): V2 => [x, y1]), edge);
  clear(ys.map((y): V2 => [x1, y]), edge);
  clear([...ys].reverse().map((y): V2 => [x0, y]), edge);
  for (const h of holes) {
    const [l, r, foot, top] = [left(h), right(h), h.y, h.y + h.h];
    if (h.x - h.w / 2 > x0) run(reveal, along(ys, foot, Math.min(top, y1)).map((y): V2 => [l, y]), 0.92);
    if (h.x + h.w / 2 < x1) run(reveal, along(ys, foot, Math.min(top, y1)).reverse().map((y): V2 => [r, y]), 0.92);
    if (foot > y0) run(reveal, along(xs, l, r).reverse().map((x): V2 => [x, foot]), 0.97);
    if (top < y1) run(reveal, along(xs, l, r).map((x): V2 => [x, top]), 0.72);
  }
  return [...heaps].filter(([, f]) => !f.empty).map(([surface, f]) => ({ surface, geometry: f.geometry() }));
}

// ---- Boards.

export interface BoardOptions {
  long: V2;
  high: V2;
  /** Which way they run. */
  way?: "up" | "along";
  /** The narrowest and the widest of them. */
  wide?: V2;
  thick?: number;
  /** Openings they are sawn off at. */
  holes?: readonly Opening[];
  tone?: Tone;
  bevel?: number;
  /** Plain boxes, for a side nobody comes near. */
  plain?: boolean;
  /** How far apart they lie. Something dark has to be under them then: a wall's boards touch. */
  gap?: number;
  /** The longest a board comes, so that a longer run is of several, joined where it falls. */
  most?: number;
  seed?: number;
}

/** Boards side by side over a wall's face, standing `thick` out from it, no two as wide. They touch, and their taken-off edges draw the lines between them. For a floor, turn them down with `laid`. */
export function boards({ long, high, way = "up", wide = [0.14, 0.24], thick = 0.025, holes = [], tone, bevel = 0.007, plain = false, gap = 0, most = 9, seed = 0 }: BoardOptions): BufferGeometry[] {
  const random = mulberry32(3571 * (seed + 1));
  const up = way === "up";
  // `a` runs across the boards and `b` along them.
  const [a0, a1, b0, b1] = up ? [...long, ...high] : [...high, ...long];
  const span = (h: Opening): [V2, V2] => {
    const [x, y]: [V2, V2] = [[h.x - h.w / 2, h.x + h.w / 2], [h.y, h.y + h.h]];
    return up ? [x, y] : [y, x];
  };
  const spans = holes.map(span);
  const stops = [a0, ...spans.flatMap(([a]) => a).filter((a) => a > a0! + 0.02 && a < a1! - 0.02), a1].sort((p, q) => p! - q!) as number[];
  const out: BufferGeometry[] = [];
  for (let s = 0; s + 1 < stops.length; s++) {
    const [from, to] = [stops[s]!, stops[s + 1]!];
    if (to - from < 0.01) continue;
    const n = Math.max(1, Math.round((to - from) / ((wide[0] + wide[1]) / 2)));
    const share = Array.from({ length: n }, () => mix(wide[0], wide[1], random()));
    const sum = share.reduce((p, q) => p + q, 0);
    let a = from;
    for (const w0 of share) {
      const w = (w0 / sum) * (to - from);
      const middle = a + w / 2;
      const gone = spans.filter(([p]) => middle > p[0] && middle < p[1]).map(([, q]) => q).sort((p, q) => p[0] - q[0]);
      let b = b0!;
      const pieces: V2[] = [];
      for (const [p, q] of gone) {
        if (p - b > 0.02) pieces.push([b, p]);
        b = Math.max(b, q);
      }
      if (b1! - b > 0.02) pieces.push([b, b1!]);
      for (const [p, q] of pieces) {
        const joints = [p];
        while (q - joints[joints.length - 1]! > most) joints.push(joints[joints.length - 1]! + most * mix(0.55, 0.95, random()));
        joints.push(q);
        for (let i = 0; i + 1 < joints.length; i++) {
          const [c, d] = [joints[i]!, joints[i + 1]!];
          const t = thick * mix(0.86, 1.1, random());
          const [bw, bh] = up ? [w - gap, d - c - gap] : [d - c - gap, w - gap];
          const g = plain ? box(bw, bh, t) : hewn(bw, bh, t, bevel, 0.0015);
          put(g, up ? [middle, (c + d) / 2, t / 2] : [(c + d) / 2, middle, t / 2]);
          out.push(tone ? toned(g, (x, y) => tone(x, y)) : g);
        }
      }
      a += w;
    }
  }
  return out;
}

/** A floor laid over x and z, its top at `y`: boards or slabs made on a wall, laid down. */
export const laid = (g: BufferGeometry, y: number, thick: number): BufferGeometry => put(g, [0, y - thick, 0], [-Math.PI / 2, 0, 0]);

// ---- Windows, shutters and doors.

export interface WindowOptions {
  w: number;
  h: number;
  /** How many panes across and up: with an even number across, two leaves meet in the middle. */
  panes?: V2;
  /** Where a thicker bar crosses it, as a share of its height. */
  transom?: number;
  frame: SurfaceId;
  /** What is in it, or nothing: then one sees through. */
  pane?: SurfaceId;
  deep?: number;
  /** How wide a bar between panes is. Thicker than life, or it is lost from a distance. */
  bar?: number;
}

/** A window for an opening `w` by `h`, from the middle of its foot: its frame, its leaves, their bars and one pane behind them. Its front is at z 0. */
export function windowIn({ w, h, panes = [2, 4], transom, frame, pane, deep = 0.08, bar = 0.03 }: WindowOptions): Drawn[] {
  const out: Drawn[] = [];
  const add = (bw: number, bh: number, x: number, y: number, z: number, d: number) => out.push({ surface: frame, geometry: put(hewn(bw, bh, d, 0.006, 0.001), [x, y, z]) });
  const f = 0.055;
  for (const s of [-1, 1]) add(f, h, s * (w / 2 - f / 2), h / 2, -deep / 2, deep);
  add(w - 2 * f, f, 0, f / 2, -deep / 2, deep);
  add(w - 2 * f, f, 0, h - f / 2, -deep / 2, deep);
  const [cols, rows] = panes;
  const [iw, ih] = [w - 2 * f, h - 2 * f];
  const heavy = transom === undefined ? -1 : Math.round(transom * rows);
  // The bars between the leaves are plain, for there are many of them.
  const strip = (bw: number, bh: number, x: number, y: number, d: number) => out.push({ surface: frame, geometry: put(box(bw, bh, d), [x, y, -deep * 0.45]) });
  for (let i = 1; i < cols; i++) {
    const thick = i * 2 === cols ? 0.06 : bar;
    strip(thick, ih, -iw / 2 + (iw * i) / cols, h / 2, thick === bar ? 0.03 : 0.05);
  }
  for (let j = 1; j < rows; j++) {
    const thick = j === heavy ? 0.065 : bar;
    strip(iw, thick, 0, f + (ih * j) / rows, thick === bar ? 0.026 : 0.056);
  }
  if (pane) out.push({ surface: pane, geometry: put(box(iw + 0.01, ih + 0.01, 0.01), [0, h / 2, -deep * 0.62]) });
  return out;
}

/** The plaster band raised round an opening, from the middle of its foot, with a sill under it and, with `head`, a small cornice over it. */
export function surround({ w, h, wide = 0.11, out = 0.035, sill = true, head = false, surface, stone = surface }: { w: number; h: number; wide?: number; out?: number; sill?: boolean; head?: boolean; surface: SurfaceId; stone?: SurfaceId }): Drawn[] {
  // Its back is sunk in the wall, which rolls.
  const d = out + 0.03;
  const z = out - d / 2;
  const list: Drawn[] = [-1, 1].map((s) => ({ surface, geometry: put(hewn(wide, h + (sill ? 0 : 0), d, 0.008, 0.002), [s * (w / 2 + wide / 2), h / 2, z]) }));
  list.push({ surface, geometry: put(hewn(w + 2 * wide, wide, d, 0.008, 0.002), [0, h + wide / 2, z]) });
  if (sill) list.push({ surface: stone, geometry: put(hewn(w + 2 * wide + 0.1, 0.07, out + 0.13, 0.01, 0.002), [0, -0.035, (out + 0.07) / 2]) });
  if (head) list.push({ surface, geometry: put(hewn(w + 2 * wide + 0.16, 0.08, out + 0.13, 0.014, 0.002), [0, h + wide + 0.04, (out + 0.07) / 2]) });
  return list;
}

/** A shutter `w` by `h`, hung at x 0 and lying towards +x, from its foot: boards on two ledges, with an iron strap at each. */
export function shutter(w: number, h: number, surface: SurfaceId, iron: SurfaceId = "iron", seed = 0): Drawn[] {
  const out: Drawn[] = boards({ long: [0, w], high: [0, h], wide: [0.13, 0.19], thick: 0.028, seed }).map((geometry) => ({ surface, geometry }));
  for (const y of [h * 0.16, h * 0.84]) {
    out.push({ surface, geometry: put(hewn(w * 0.9, 0.09, 0.022, 0.005, 0.001), [w / 2, y, 0.038]) });
    out.push({ surface: iron, geometry: put(box(w * 0.55, 0.03, 0.008), [w * 0.27, y, 0.053]) });
    out.push({ surface: iron, geometry: rod([0, y - 0.05, 0.03], [0, y + 0.05, 0.03], 0.014, 0.014, 6) });
  }
  return out;
}

export interface LeafOptions {
  w: number;
  h: number;
  /** Boards held by ledges, or a joiner's frame with sunk panels. */
  kind?: "boards" | "panels";
  /** How many panels up a joiner's door, and how many beside each other. */
  panels?: V2;
  surface: SurfaceId;
  iron?: SurfaceId;
  thick?: number;
  handle?: boolean;
  seed?: number;
}

/** A door leaf, hung at x 0 and reaching to x `w`, from just over the floor, its middle at z 0. Both its sides are finished. */
export function doorLeaf({ w, h, kind = "panels", panels = [1, 3], surface, iron = "iron", thick = 0.05, handle = true, seed = 0 }: LeafOptions): Drawn[] {
  const out: Drawn[] = [];
  const foot = 0.015;
  const add = (s: SurfaceId, geometry: BufferGeometry) => out.push({ surface: s, geometry });
  if (kind === "boards") {
    for (const g of boards({ long: [0, w], high: [foot, h], wide: [0.14, 0.21], thick: thick * 0.7, seed })) add(surface, put(g, [0, 0, -thick * 0.35]));
    for (const y of [h * 0.14, h * 0.5, h * 0.86]) add(surface, put(hewn(w * 0.92, 0.12, 0.03, 0.006, 0.0015), [w / 2, y, -thick * 0.35 - 0.012]));
    for (const y of [h * 0.14, h * 0.86]) add(iron, put(box(w * 0.62, 0.04, 0.01), [w * 0.31, y, thick * 0.35 + 0.006]));
  } else {
    const [cols, rows] = panels;
    const [stile, rail] = [0.105, 0.12];
    for (const x of [stile / 2, w - stile / 2]) add(surface, put(hewn(stile, h - foot, thick, 0.006, 0.001), [x, (h + foot) / 2, 0]));
    // The lowest panel is the shortest, and the middle one the tallest.
    const shares = rows === 1 ? [1] : rows === 2 ? [0.4, 0.6] : [0.27, 0.43, 0.3];
    const room = h - foot - rail * (rows + 1) - 0.06;
    let y = foot;
    for (let j = 0; j <= rows; j++) {
      const high = j === 0 ? rail + 0.06 : rail;
      add(surface, put(hewn(w - 2 * stile, high, thick * 0.96, 0.006, 0.001), [w / 2, y + high / 2, 0]));
      y += high;
      if (j === rows) break;
      const p = room * shares[j]!;
      const inner = w - 2 * stile;
      for (let i = 0; i < cols; i++) {
        const pw = (inner - (cols - 1) * 0.09) / cols;
        const x = stile + pw / 2 + i * (pw + 0.09);
        add(surface, toned(put(box(pw + 0.01, p + 0.01, thick * 0.3), [x, y + p / 2, 0]), 0.86));
        add(surface, put(hewn(pw - 0.09, p - 0.09, thick * 0.62, 0.012, 0.001), [x, y + p / 2, 0]));
        if (i > 0) add(surface, put(hewn(0.09, p, thick * 0.94, 0.005, 0.001), [x - pw / 2 - 0.045, y + p / 2, 0]));
      }
      y += p;
    }
  }
  for (const y of [h * 0.15, h * 0.85]) add(iron, rod([0, y - 0.07, 0], [0, y + 0.07, 0], 0.017, 0.017, 6));
  if (handle) for (const s of [-1, 1]) {
    add(iron, put(box(0.05, 0.2, 0.01), [w - 0.055, 1.0, s * (thick / 2 + 0.004)]));
    if (kind === "boards") add(iron, put(ring(0.05, 0.009, 6, 14), [w - 0.055, 0.97, s * (thick / 2 + 0.016)], [Math.PI / 2, 0, 0]));
    else {
      add(iron, rod([w - 0.055, 1.03, s * (thick / 2)], [w - 0.055, 1.03, s * (thick / 2 + 0.05)], 0.012, 0.012, 6));
      add(iron, rod([w - 0.045, 1.03, s * (thick / 2 + 0.05)], [w - 0.175, 1.02, s * (thick / 2 + 0.05)], 0.013, 0.01, 6));
    }
  }
  return out;
}

/** The casing round a doorway, from the middle of its foot: two posts and a lintel, `wide` across, from `out` before the wall's face to `deep` behind it, and a threshold she steps over without a thought. */
export function casing({ w, h, wide = 0.12, out = 0.03, deep, surface, sill }: { w: number; h: number; wide?: number; out?: number; deep: number; surface: SurfaceId; sill?: SurfaceId }): Drawn[] {
  const d = out + deep;
  const z = (out - deep) / 2;
  const list: Drawn[] = [-1, 1].map((s) => ({ surface, geometry: put(hewn(wide, h, d, 0.01, 0.002), [s * (w / 2 + wide / 2), h / 2, z]) }));
  list.push({ surface, geometry: put(hewn(w + 2 * wide + 0.04, wide * 1.15, d + 0.012, 0.01, 0.002), [0, h + wide * 0.575, z]) });
  if (sill) list.push({ surface: sill, geometry: put(hewn(w, 0.03, d + 0.02, 0.006, 0.001), [0, 0.015, z]) });
  return list;
}

// ---- Roofs, and anything else laid piece by piece over a flat face.

/** What is left of a flat shape inside a flat, convex, anticlockwise one. */
export function clipped(shape: readonly V2[], by: readonly V2[]): V2[] {
  let left = [...shape];
  by.forEach((a, i) => {
    const b = by[(i + 1) % by.length]!;
    const side = ([x, y]: V2) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const kept: V2[] = [];
    left.forEach((p, k) => {
      const q = left[(k + 1) % left.length]!;
      const [s, t] = [side(p), side(q)];
      if (s >= 0) kept.push(p);
      if (s >= 0 !== t >= 0) kept.push([mix(p[0], q[0], s / (s - t)), mix(p[1], q[1], s / (s - t))]);
    });
    left = kept;
  });
  return left;
}
const area = (shape: readonly V2[]): number => shape.reduce((sum, [x, y], i) => sum + x * shape[(i + 1) % shape.length]![1] - y * shape[(i + 1) % shape.length]![0], 0) / 2;

export interface CoverOptions {
  /** How wide its pieces are, the narrowest and the widest, and how far one row is above another. */
  wide: V2;
  course: number;
  thick: number;
  /** How far a piece's lower edge lies over the row below. */
  lap?: number;
  /** How far apart pieces are, for bricks. */
  gap?: number;
  /** How far a piece's lower edge may be out of line. */
  ragged?: number;
  /** Its strips run on from row to row, as sheets of metal do, with a standing seam this high between them. */
  seam?: number;
  /** How unlike in tone its pieces are. */
  spread?: number;
  tone?: (p: V3) => number;
  seed?: number;
}

/**
 * Covers a flat, convex face piece by piece: shingles, tiles, planks, sheets of metal, bricks.
 * `corners` go anticlockwise seen from outside, the lower edge first, from left to right. Rows go up
 * from that edge, each lying over the one below it, and whole pieces are cut off at the face's sides.
 */
export function cover(corners: readonly V3[], { wide, course, thick, lap = 0, gap = 0, ragged = 0, seam = 0, spread = 0.1, tone = () => 1, seed = 0 }: CoverOptions): BufferGeometry[] {
  const random = mulberry32(8111 * (seed + 1));
  const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const o = corners[0]!;
  const u = unit(minus(corners[1]!, o));
  const n = unit(cross(u, minus(corners[corners.length - 1]!, o)));
  const v = cross(n, u);
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const flat = corners.map((c): V2 => [dot(minus(c, o), u), dot(minus(c, o), v)]);
  const [low, high] = [Math.min(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[0]))];
  const top = Math.max(...flat.map((p) => p[1]));
  const place = new Matrix4().makeBasis(new Vector3(...u), new Vector3(...v), new Vector3(...n)).setPosition(...o);
  const world = ([x, y]: V2): V3 => [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y];
  const out: BufferGeometry[] = [];
  const columns = (shift: number): number[] => {
    const xs = [low - shift];
    while (xs[xs.length - 1]! < high) xs.push(xs[xs.length - 1]! + mix(wide[0], wide[1], random()));
    return xs;
  };
  const strips = seam > 0 ? columns(wide[0] * 0.4) : null;
  for (let j = 0; j * course < top + (strips ? course / 2 : 0); j++) {
    const xs = strips ?? columns(random() * wide[1]);
    for (let i = 0; i + 1 < xs.length; i++) {
      // Strips of metal are joined where each sheet ended, not in line.
      const shift = strips ? (i % 2 ? 0.5 : 0) * course : 0;
      const y0 = j * course - shift - (j > 0 ? ragged * random() : 0);
      const y1 = (j + 1) * course - shift;
      const cell: V2[] = [[xs[i]! + gap / 2, y0 + gap / 2], [xs[i + 1]! - gap / 2, y0 + gap / 2], [xs[i + 1]! - gap / 2, y1 - gap / 2 + (gap ? 0 : ragged)], [xs[i]! + gap / 2, y1 - gap / 2 + (gap ? 0 : ragged)]];
      const shape = clipped(cell, flat);
      if (shape.length < 3 || area(shape) < 1e-3) continue;
      const height = thick * mix(0.92, 1.08, random());
      const tilt = (random() - 0.5) * lap * 0.35;
      const over = ([x, y]: V2) => height + lap * (1 - (y - y0) / course) + tilt * ((x - xs[i]!) / (xs[i + 1]! - xs[i]!));
      const own_ = mix(1 - spread, 1 + spread, random()) * tone(world([shape.reduce((s, p) => s + p[0], 0) / shape.length, shape.reduce((s, p) => s + p[1], 0) / shape.length]));
      out.push(slab(shape, over, own_, random).applyMatrix4(place));
    }
  }
  if (strips) for (const x of strips.slice(1)) {
    const line = clipped([[x - 0.005, -1], [x + 0.005, -1], [x + 0.005, top + 1], [x - 0.005, top + 1]], flat);
    if (line.length < 3) continue;
    const [a, b] = [Math.min(...line.map((p) => p[1])), Math.max(...line.map((p) => p[1]))];
    if (b - a < 0.08) continue;
    const g = hewn(0.035, b - a, seam, 0.006, 0.003);
    out.push(toned(put(g, [x, (a + b) / 2, thick + seam / 2]), 0.9).applyMatrix4(place));
  }
  return out;
}

/** One flat piece: its outline in x and y, its underside at z 0 and its top at a height of its own for each point. Its grain runs along y. */
export function slab(shape: readonly V2[], over: (p: V2) => number, tone: number, random: () => number): BufferGeometry {
  const at: number[] = [];
  const add = (...points: V3[]) => points.forEach((p) => at.push(...p));
  const n = shape.length;
  for (let i = 1; i + 1 < n; i++) {
    const [a, b, c] = [shape[0]!, shape[i]!, shape[i + 1]!];
    add([...a, over(a)], [...b, over(b)], [...c, over(c)]);
    add([...a, 0], [...c, 0], [...b, 0]);
  }
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % n]!;
    add([...p, 0], [...q, 0], [...q, over(q)]);
    add([...p, 0], [...q, over(q)], [...p, over(p)]);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  const [ox, oy, oz] = [random() * 40, random() * 40, random() * 40];
  const grain = new Float32Array((at.length / 3) * 4);
  for (let i = 0; i < at.length / 3; i++) grain.set([at[i * 3]! + ox, at[i * 3 + 1]! + oy, at[i * 3 + 2]! + oz, tone], i * 4);
  g.setAttribute("grain", new BufferAttribute(grain, 4));
  return own(g);
}

// ---- What years do to plaster.

/** A crack in a plaster wall through `points`, widest at its first: a thin dark line lying on the wall's face, which `at` gives. */
export function crack(points: readonly V2[], wide: number, at: (x: number, y: number) => number): BufferGeometry {
  const line: V2[] = [];
  points.slice(1).forEach((q, i) => {
    const p = points[i]!;
    const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.09));
    for (let k = 0; k < n; k++) line.push([mix(p[0], q[0], k / n) + (hash3(i, k, 3) - 0.5) * 0.06, mix(p[1], q[1], k / n) + (hash3(i, k, 8) - 0.5) * 0.03]);
  });
  line.push(points[points.length - 1]!);
  const faces = new Faces(line.length);
  const side = (i: number, s: 1 | -1): V3 => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = (s * wide * (1 - i / (line.length - 1)) ** 0.6 * mix(0.6, 1.2, hash3(i, 5, 2))) / 2;
    const [x, y] = [line[i]![0] + ((b[1] - a[1]) / l) * w, line[i]![1] - ((b[0] - a[0]) / l) * w];
    return [x, y, at(x, y) + 0.005];
  };
  for (let i = 0; i + 1 < line.length; i++) faces.quad([side(i, -1), side(i, 1), side(i + 1, 1), side(i + 1, -1)], [0, 0, 1], [1, 1, 1, 1]);
  return faces.geometry();
}

/** A place where plaster has fallen off in flakes and the bricks show, `w` by `h` about its middle, on a wall whose face `at` gives. Give it the wall's own surface as `plaster`, for the broken edge. */
export function bareBrick(x: number, y: number, w: number, h: number, at: (x: number, y: number) => number, plaster: SurfaceId, seed = 0): Drawn[] {
  const n = 19;
  const flake = (more: number): V2[] => Array.from({ length: n }, (_, i): V2 => {
    const a = (i / n) * Math.PI * 2;
    const r = 0.5 * mix(0.62, 1.05, hash3(i, seed, 4)) * mix(0.85, 1.1, hash3(Math.floor(i / 4), seed, 9));
    return [x + Math.cos(a) * (w * r + more), y + Math.sin(a) * (h * r + more)];
  });
  const shape = flake(0);
  const z = at(x, y);
  const rows: Drawn[] = [
    { surface: plaster, geometry: toned(put(cut(flake(0.022), 0.012), [0, 0, z]), 0.62) },
    { surface: "mortar", geometry: toned(put(cut(shape, 0.012), [0, 0, z + 0.003]), 0.72) },
  ];
  const random = mulberry32(977 * (seed + 1));
  const [low, l, r] = [y - h * 0.6, x - w * 0.6, x + w * 0.6];
  for (let j = 0; low + j * 0.082 < y + h * 0.6; j++) for (let bx = l - (j % 2) * 0.13 - random() * 0.03; bx < r; bx += 0.262) {
    const tone = mix(0.6, 0.78, random());
    const cell: V2[] = [[bx, low + j * 0.082], [bx + 0.248, low + j * 0.082], [bx + 0.248, low + j * 0.082 + 0.068], [bx, low + j * 0.082 + 0.068]];
    // The hole's outline goes in and out, so a brick is cut to each wedge of it from the middle.
    shape.forEach((p, i) => {
      const part = clipped(cell, [[x, y], p, shape[(i + 1) % n]!]);
      if (part.length > 2 && area(part) > 2e-4) rows.push({ surface: "brick", geometry: put(slab(part, () => 0.006, tone, mulberry32(seed * 31 + j * 7 + Math.round(bx * 50))), [0, 0, z + 0.008]) });
    });
  }
  return rows;
}

// ---- Rooms, open to the front and the right, where their walls are cut down to a low stub.

const QUARTER = Math.PI / 2;
/** How high a wall stands where it is cut away to look in, and how high its body is there all the same. */
export const STUB = 0.24;
export const BLOCKS = 2.4;
/** Which way each wall of a room faces: inwards. */
export const FACES = { back: 0, left: QUARTER, right: -QUARTER, front: Math.PI };

/** Darker towards the floor and into the corners, where less light comes. */
export const dusk = (half: number, x: number, y: number) => (0.8 + 0.2 * ease(0, 1.3, y)) * (0.84 + 0.16 * ease(0, 0.9, half - Math.abs(x)));

/** A plank floor from wall to wall, its boards running along x, with dark joints between them. */
export const plankFloor = (w: number, d: number, surface: SurfaceId, seed: number): Drawn[] => [
  { surface: "woodDark", geometry: toned(put(box(w, 0.02, d), [0, 0, 0]), 0.6) },
  ...boards({ long: [-w / 2, w / 2], high: [-d / 2, d / 2], way: "along", wide: [0.2, 0.29], thick: 0.035, bevel: 0.005, gap: 0.006, most: 4.6, seed }).map((g): Drawn => ({ surface, geometry: toned(laid(g, 0.022, 0.037), (x, _, z) => 0.82 + 0.18 * ease(0, 0.8, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)))) })),
];

/**
 * A door in the left or the right wall: its casing and its leaf. The left one folds back flat along
 * its wall, out of sight's way. The right wall is cut away, so its door stands in its frame alone,
 * and opens towards the back with its edge to the camera.
 */
export function doorIn(side: "left" | "right", x: number, z: number, w: number, h: number, thick: number, leaf: readonly Drawn[], frame: SurfaceId, sill: SurfaceId): Drawn[] {
  const s = side === "left" ? -1 : 1;
  const wide = 0.12;
  return [
    ...stand(casing({ w: w - 2 * wide + 0.04, h: h - wide + 0.01, wide, out: 0.045, deep: side === "left" ? thick + 0.03 : 0.12, surface: frame }), [s * x, 0, z], FACES[side]),
    { surface: sill, geometry: put(hewn(thick + 0.06, 0.03, w - 0.2, 0.006, 0.001), [s * (x + thick / 2 - 0.02), 0.012, z]) },
    // The leaf lies along +x as it is made: turned to run from its hinge across the doorway.
    ...inPart(stand(leaf, hinge(side, x, z, w), -s * QUARTER), `door-${side}`),
  ];
}
const hinge = (side: "left" | "right", x: number, z: number, w: number): V3 => (side === "left" ? [-x + 0.055, 0, z + w / 2 - 0.11] : [x + 0.02, 0, z - w / 2 + 0.11]);
/** How far a leaf turns to stand open, into the room. */
export const swung = (side: "left" | "right", x: number, z: number, w: number) => ({ turn: [0, side === "left" ? -2.92 : -1.5, 0] as V3, about: hinge(side, x, z, w) });
/** A leaf's body, across its doorway in the states it is shut in, and where it stands in those it is open in. */
export const leafBody = (side: "left" | "right", x: number, z: number, w: number, shut: readonly string[], open: readonly string[]): BodyBox[] => {
  const [hx, , hz] = hinge(side, x, z, w);
  return [
    ...(shut.length ? [{ ...solid(hx - 0.03, hx + 0.03, z - w / 2, z + w / 2, 2), in: shut }] : []),
    ...(open.length ? [{ ...(side === "left" ? solid(-x, -x + 0.2, hz + 0.02, hz + w - 0.24, 2) : solid(x - w + 0.24, x + 0.02, hz - 0.03, hz + 0.05, 2)), in: open }] : []),
  ];
};

// ---- What blocks her.

/** A body from corner to corner: along x, along z, and up from the ground, or from `y0`. */
export const solid = (x0: number, x1: number, z0: number, z1: number, y1: number, y0 = 0): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });

/** A wall's body along x (or, with `turned`, along z), `from` to `to`, with nothing where its doorways are: each its middle and its width. */
export function wallBody(from: number, to: number, across: V2, high: number, doors: readonly V2[] = [], turned = false): BodyBox[] {
  const stops = [from, ...[...doors].sort((a, b) => a[0] - b[0]).flatMap(([m, w]) => [m - w / 2, m + w / 2]), to];
  const out: BodyBox[] = [];
  for (let i = 0; i < stops.length; i += 2) if (stops[i + 1]! - stops[i]! > 0.01) out.push(turned ? solid(across[0], across[1], stops[i]!, stops[i + 1]!, high) : solid(stops[i]!, stops[i + 1]!, across[0], across[1], high));
  return out;
}
