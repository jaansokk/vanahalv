// Thatch of rye straw, for any roof and any slope: one thick coat combed down the slope, with a few
// soft steps where its courses lap, which waver and fade out, loose straw over it all and hanging
// shaggy from the eaves, rounded at its hips and verges, with turf laid along a plain ridge and the
// poles that carry it seen from below.
//
// It follows Hugo Kajara's 1960 section of a granary's thatch from Truba in Setomaa, a smoke cottage
// in Setomaa photographed by Viktor Reier, the eaves of a house in Serga by Uudu Rips, 1952, and
// Ants Viires's photo of thatch from below, Lithuania, 1969. Turf or flat stones on the ridge belong
// to the south-east. Crossed poles belong to the north and the islands, so there are none. The
// credits are in ./sources.ts.

import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import type { Point, Roof } from "../../buildings";
import { hash3 } from "../../random";
import { block, merged, polygons, rod, tint, v } from "../shapes";
import type { SurfaceName } from "../surfaces";
import type { CoveringMaker, Drawing, SlopeFace } from "./index";

/** How far apart the courses lie up the slope, about, and the straw's columns across it, in metres. */
const COURSE = 0.74;
const COLUMN = 0.36;
/** How much a course may stand up over the next one's foot. */
const STEP = 0.11;
/** How many locks of loose straw lie on a square metre, and hang from a metre of the eaves. */
const LOCKS = 15;
const FRINGE = 58;
/** How far the straw hangs past the roof's edge at the eaves and at a verge. */
const HANG = 0.1;
const VERGE = 0.09;
/** How its lowest edge is cut: square to the slope at 0, upright at 1. */
const CUT = 0.6;
/** The least it is thick at its edges, as laid. */
const LEAST = 0.27;
/** How far from a hip its rounding begins. */
const ROUND = 0.45;
/** How much the stalks beside a hip turn towards it, so that those of its two faces don't meet at a sharp angle: at 0 they run straight down. */
const FAN = 1.2;
/** The poles under it: their radius, and how far apart they lie. */
const POLE = 0.035;
const POLES = 0.42;

/** How one side of a face ends: wrapped round a hip to the next face, or at a verge. */
type Side = "hip" | "verge";

/**
 * One sloping face in a frame of its own: `u` runs along its eave, `s` up the slope from the eave and
 * `h` out from the plane of its underside.
 */
interface Face {
  origin: Vector3;
  along: Vector3;
  up: Vector3;
  out: Vector3;
  /** How long it is from the eave to the top. */
  high: number;
  left: (s: number) => number;
  right: (s: number) => number;
  sides: (s: number) => readonly [Side, Side];
  /** How far its top runs on up the slope for each metre it stands out, to meet what is there: the other face at a ridge. */
  meets: number;
  /** The same for its foot, were it cut upright. */
  meetsWall: number;
  /** Which surface it is in, so the straw's grain runs down it. */
  surface: SurfaceName;
  thick: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Soft noise over a face, between 0 and 1. */
function patches(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [smooth(x - i), smooth(y - j)];
  const at = (m: number, n: number) => hash3(i + m + 0.37, j + n + 0.71, seed);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

const MOSS = new Color("#b3b598");
const PALE = new Color("#ffeccb");

/** Where a point lies in its straw, in metres across the stalks and down them, so that they run straight down the slope whichever way it falls. */
type Lay = readonly [across: number, down: number];

/** A point of the straw: where it is, its colour, how the straw lies there, and which way it looks where that is bent round a hip. */
interface Straws {
  p: Vector3;
  c: Color;
  lay: Lay;
  bent?: Vector3;
}

/** Triangles with a colour at each corner. Its normals are smoothed over each strip on its own. */
class Straw {
  readonly parts: BufferGeometry[] = [];
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly lay: number[] = [];
  /** Rows of points, each as long as the next, joined into a strip that faces `out`. `soft` turns it towards `out`, so its steps cast no hard line. */
  strip(rows: readonly (readonly Straws[])[], out: Vector3, soft = 0): void {
    const wide = rows[0]!.length;
    const all = rows.flat();
    const index: number[] = [];
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < wide; i++) index.push(r * wide + i, r * wide + i + 1, (r + 1) * wide + i + 1, r * wide + i, (r + 1) * wide + i + 1, (r + 1) * wide + i);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(all.flatMap(({ p }) => [p.x, p.y, p.z]), 3));
    g.setAttribute("color", new Float32BufferAttribute(all.flatMap(({ c }) => [c.r, c.g, c.b]), 3));
    g.setAttribute("lay", new Float32BufferAttribute(all.flatMap(({ lay }) => [...lay]), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    // Wound the other way where that is what faces out.
    const n = g.getAttribute("normal");
    let sum = 0;
    for (let i = 0; i < n.count; i++) sum += n.getX(i) * out.x + n.getY(i) * out.y + n.getZ(i) * out.z;
    if (sum < 0) {
      g.setIndex(index.map((_, i) => index[i - (i % 3) + (2 - (i % 3))]!));
      g.computeVertexNormals();
    }
    const m = g.getAttribute("normal");
    all.forEach(({ bent }, i) => {
      const q = bent ?? new Vector3(m.getX(i), m.getY(i), m.getZ(i)).addScaledVector(out, soft).normalize();
      m.setXYZ(i, q.x, q.y, q.z);
    });
    this.parts.push(g);
  }
  /** One lock of straw: a long thin triangle from `a`, `wide` across, to its tip `b`, its stalks lying along it from `lay`. */
  lock(a: Vector3, b: Vector3, across: Vector3, wide: number, looks: Vector3, c: Color, [u, s]: Lay): void {
    for (const p of [a.clone().addScaledVector(across, -wide / 2), b, a.clone().addScaledVector(across, wide / 2)]) (this.pos.push(p.x, p.y, p.z), this.nor.push(looks.x, looks.y, looks.z), this.col.push(c.r, c.g, c.b));
    this.lay.push(u - wide / 2, s, u, s + a.distanceTo(b), u + wide / 2, s);
  }
  /** All of it, the locks in one. */
  all(): BufferGeometry[] {
    if (!this.pos.length) return this.parts;
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3));
    g.setAttribute("lay", new Float32BufferAttribute(this.lay, 2));
    return [...this.parts, g];
  }
}

/** Where each course's foot lies up a slope `high` long, at uneven distances, and where the next would. The same on every face, so that they meet at a hip. */
export function coursesOf(high: number): number[] {
  const feet = [-HANG];
  for (;;) {
    const next = feet[feet.length - 1]! + COURSE * (0.76 + 0.48 * hash3(feet.length, 2, 9));
    feet.push(next);
    if (next > high - 0.35) return feet;
  }
}

/** One line of points across the straw: `s` up the slope, how much of its course's step it stands up, how much it wavers with the course's foot, and how light it is. */
interface Line {
  course: number;
  s: number;
  lift: number;
  waver: number;
  light: number;
}

/** One face's straw, from its underside out, and the poles under it. */
function thatched(f: Face): Drawing[] {
  const straw = new Straw();
  const seed = Math.round((f.origin.x + f.origin.z * 3 + f.up.x * 7 + f.up.z * 11) * 100) / 100;
  const at = (u: number, s: number, h: number) => f.origin.clone().addScaledVector(f.along, u).addScaledVector(f.up, s).addScaledVector(f.out, h);
  /** Each face has its own stretch of straw, so that no two show the same stalks. The stalks shift a little up and down beside each other, so that their picture doesn't repeat in rows. */
  const lay = (u: number, s: number): Lay => [u + 13.7 * hash3(seed, 1, 5), 17.3 * hash3(seed, 2, 5) - s + 0.9 * patches(u * 0.5, 7, seed + 11)];
  /** The same for a shape that isn't built of rows, by where its points lie on the slope. */
  const laid = (g: BufferGeometry): BufferGeometry => {
    const p = g.getAttribute("position");
    const list = Array.from({ length: p.count }, (_, i) => {
      const q = new Vector3().fromBufferAttribute(p, i).sub(f.origin);
      return lay(q.dot(f.along), q.dot(f.up));
    });
    return g.setAttribute("lay", new Float32BufferAttribute(list.flat(), 2));
  };
  const T = f.thick;
  const rise = Math.abs(f.up.y);
  /** How far a side of the straw at height `h` stands past the edge of the underside. */
  const past = (side: Side, h: number) => (side === "hip" ? rise * h : VERGE);
  /** How much lower the straw is rounded off at a distance from a side. */
  const round = (d: number, side: Side) => {
    const [reach, drop] = side === "hip" ? [ROUND, 0.1] : [0.22, T * 0.42];
    return d >= reach ? 0 : drop * (1 - Math.sqrt(1 - (1 - d / reach) ** 2));
  };
  /** Which way the straw looks by a hip: halfway to the next face at its edge, and its own way further in. */
  const bent = (d: number, left: boolean): Vector3 | undefined => {
    if (d >= ROUND) return undefined;
    const next = f.along.clone().multiplyScalar(left ? -rise : rise).add(new Vector3(0, Math.sqrt(1 - rise * rise), 0));
    return f.out.clone().addScaledVector(next, 1 - d / ROUND).normalize();
  };
  /** How far the straw is drawn towards a hip at a distance from it, across the stalks: none from where its rounding begins. */
  const fan = (d: number, side: Side, left: boolean) => (side === "hip" ? ((left ? -1 : 1) * FAN * ROUND * Math.max(0, 1 - d / ROUND) ** 2) / 2 : 0);
  /** Its colour: soft and slow across the roof, so no edge shows, with moss in wide patches, more by the ridge and the eaves. */
  const colour = (u: number, s: number, by: number): Color => {
    const c = new Color().setScalar(by * (0.88 + 0.2 * patches(u * 0.9, s * 0.4, seed)));
    c.lerp(c.clone().multiply(PALE), 0.7 * patches(u * 0.4, s * 0.35, seed + 5));
    const end = Math.abs((2 * s) / f.high - 1) ** 2;
    const moss = smooth(Math.min(1, Math.max(0, (patches(u * 0.26, s * 0.4, seed + 9) + 0.22 * end - 0.56) * 3)));
    return c.lerp(c.clone().multiply(MOSS), 0.75 * moss);
  };

  const feet = coursesOf(f.high);
  const courses = feet.length - 1;
  /** How high a course's step stands at a place along it: here thick, there gone. By a side it is the same on both faces. */
  const step = (k: number, u: number, free: number) => STEP * ((1 - free) * 0.45 + free * Math.min(1, Math.max(0, 2.4 * patches(u * 0.6, k * 2.7, seed + 3) - 0.6)));
  const waver = (k: number, u: number, free: number) => free * (0.24 * (patches(u * 0.5, k * 3.3, seed + 7) - 0.5) + 0.09 * (patches(u * 2.1, k * 1.9, seed + 8) - 0.5));
  /** How thick the straw is under its steps: a soft swell. */
  const swell = (u: number, s: number, free: number) => free * 0.05 * (patches(u * 0.6, s * 0.6, seed + 4) - 0.5);

  const lines: Line[] = [];
  for (let k = 0; k < courses; k++) {
    const [foot, long] = [feet[k]!, feet[k + 1]! - feet[k]!];
    // A step swells up in a hand's breadth, with no edge to throw a hard line, and its back falls away to the next one's foot.
    if (k > 0) lines.push({ course: k, s: foot - 0.06, lift: 0, waver: 1, light: 0.9 }, { course: k, s: foot + 0.03, lift: 0.7, waver: 1, light: 0.98 });
    lines.push({ course: k, s: foot + (k === 0 ? 0 : 0.14), lift: 1, waver: k === 0 ? 0.3 : 1, light: 1.03 }, { course: k, s: foot + long * 0.55, lift: 0.5, waver: 0.5, light: 1 });
  }
  const kept = lines.filter((l) => l.s < f.high - 0.12);
  kept.push({ course: courses - 1, s: f.high, lift: 0.1, waver: 0, light: 0.95 });
  // Where a hip gives way to a gablet's verge, a line for each.
  const bend = bendOf(f);
  const turn = bend === null ? -1 : kept.findIndex((l) => l.s >= bend);
  if (bend !== null && turn > 0) {
    // Partway between its neighbours in all else, so that it leaves no crease across the slope.
    const [p, q] = [kept[turn - 1]!, kept[turn]!];
    const t = (bend - p.s) / Math.max(1e-6, q.s - p.s);
    const mix = (x: number, y: number) => x + (y - x) * t;
    const line: Line = { course: t < 0.5 ? p.course : q.course, s: bend, lift: mix(p.lift, q.lift), waver: mix(p.waver, q.waver), light: mix(p.light, q.light) };
    kept.splice(turn, 0, line, line);
  }
  const after = (i: number) => turn > 0 && i > turn;
  const sidesOf = (i: number) => (turn > 0 ? (after(i) ? f.sides(f.high) : f.sides(0)) : f.sides(f.high / 2));

  const wide = Math.max(0.1, f.right(-HANG) - f.left(-HANG));
  const n = Math.max(2, Math.round((wide - 0.9) / COLUMN));
  const rows = kept.map((l, i) => {
    const [left, right] = sidesOf(i);
    const s0 = bend !== null && turn > 0 ? (after(i) ? Math.max(l.s, bend) : Math.min(l.s, bend)) : l.s;
    const top = i === kept.length - 1;
    const edge = T * (top ? 0.98 : 1) + step(l.course, 0, 0) * l.lift;
    const [hl, hr] = [edge - round(0, left), edge - round(0, right)];
    let a = f.left(s0) - past(left, hl);
    let b = f.right(s0) + past(right, hr);
    // Above where two hips meet it has run out: a point halfway.
    if (b < a) a = b = (a + b) / 2;
    // Closer columns by each side, for the rounding.
    const share = Math.min(1, (b - a) / 1.2);
    const us = [0, 0.08, 0.22, 0.45].map((d) => a + d * share);
    const [u0, u1] = [us[3]!, b - 0.45 * share];
    for (let j = 1; j < n; j++) us.push(u0 + ((u1 - u0) * j) / n);
    us.push(...[0.45, 0.22, 0.08, 0].map((d) => b - d * share));
    return us.map((u): Straws => {
      const d = Math.max(0, Math.min(u - a, b - u));
      const side = u - a < b - u ? left : right;
      const free = Math.min(1, d / 0.6);
      const h = T * (top ? 0.98 : 1) + step(l.course, u, free) * l.lift + (top ? 0 : swell(u, s0, free)) - round(d, side);
      // The lowest is cut across, between square to the slope and upright, and the top meets the other face's.
      const s = s0 + waver(l.course, u, free) * l.waver + (i === 0 ? CUT * h * f.meetsWall : 0) + (top ? h * f.meets : 0);
      // The two lines at a gablet's foot look the same way, so that no crease shows between them.
      const looks = (side === "hip" ? bent(d, u - a < b - u) : undefined) ?? (turn > 0 && (i === turn || i === turn + 1) ? f.out : undefined);
      return { p: at(u, s, h), c: colour(u, s0, l.light), lay: lay(u + fan(d, side, u - a < b - u), s), ...(looks ? { bent: looks } : {}) };
    });
  });
  straw.strip(rows, f.out, 0.75);

  // The eaves' cut edge, down to the underside.
  const [eaveL, eaveR] = [f.left(-HANG) - past(f.sides(0)[0], 0), f.right(-HANG) + past(f.sides(0)[1], 0)];
  const first = rows[0]!;
  const cutLooks = f.out.clone().addScaledVector(f.up, -1.1).normalize();
  // It turns over softly into the slope.
  const brow = f.out.clone().addScaledVector(f.up, -0.45).normalize();
  const under = first.map(({ p, c, lay: [across, down] }): Straws => {
    const u = Math.min(eaveR, Math.max(eaveL, p.clone().sub(f.origin).dot(f.along)));
    const low = at(u, -HANG, 0);
    return { p: low, c: c.clone().multiplyScalar(0.66), lay: [across, down + low.distanceTo(p)], bent: cutLooks };
  });
  // Its two ends stand over the underside's own.
  under[0]!.p = at(eaveL, -HANG, 0);
  under[under.length - 1]!.p = at(eaveR, -HANG, 0);
  straw.strip([under, first.map(({ p, c, lay }) => ({ p, c, lay, bent: brow }))], f.up.clone().negate());

  // Loose straw hanging from the eaves, in locks one over another, longer here and there.
  const down = new Vector3(0, -1, 0);
  const hanging = Math.round(wide * FRINGE);
  for (let i = 0; i < hanging; i++) {
    const r = (k: number) => hash3(i + 0.5, k + 0.3, seed + 21);
    const u = f.left(-HANG) + wide * ((i + r(1)) / hanging);
    const h = T * (0.02 + 0.94 * r(2));
    const s = -HANG + CUT * h * f.meetsWall + 0.01;
    const long = (0.13 + 0.22 * r(3)) * (0.55 + 0.95 * patches(u * 1.6, 3, seed + 22));
    const way = f.up.clone().multiplyScalar(-0.75 - 0.5 * r(4)).add(down.clone().multiplyScalar(0.75)).addScaledVector(f.along, 0.5 * (r(5) - 0.5)).normalize();
    const from = at(u, s, h);
    straw.lock(from, from.clone().addScaledVector(way, long), f.along, 0.025 + 0.035 * r(6), cutLooks, colour(u, 0, 0.62 + 0.62 * r(7)), lay(u, s));
  }
  // And lying down the whole slope, some over the lip of a step.
  let area = 0;
  for (let k = 0; k < courses; k++) {
    const [foot, next] = [feet[k]!, Math.min(f.high, feet[k + 1]!)];
    const middle = (foot + next) / 2;
    const [a, b] = [f.left(middle) + 0.12, f.right(middle) - 0.12];
    if (b - a < 0.3) continue;
    const count = Math.round((b - a) * (next - foot) * LOCKS);
    area += count;
    for (let i = 0; i < count; i++) {
      const r = (j: number) => hash3(i + 0.5 + area, j + 0.3, seed + 31);
      const u = a + (b - a) * ((i + r(1)) / count);
      const free = Math.min(1, (Math.min(u - f.left(middle), f.right(middle) - u) + 0.1) / 0.6);
      const side = u - f.left(middle) < f.right(middle) - u ? f.sides(middle)[0] : f.sides(middle)[1];
      const shape = (s: number) => {
        const t = Math.min(1, Math.max(0, (s - foot - 0.07) / (next - foot)));
        const d = Math.min(u - f.left(s), f.right(s) - u);
        return T + step(k, u, free) * (1 - 0.9 * t) + swell(u, s, free) - round(Math.max(0, d), side) + 0.014;
      };
      const over = r(2) < 0.6;
      const long = 0.24 + 0.34 * r(3);
      const lip = foot + waver(k, u, free);
      const tip = over ? lip - 0.02 - 0.1 * r(4) : lip + 0.06 + (next - foot - 0.1) * r(4);
      const head = Math.min(f.high - 0.05, tip + long);
      if (head - tip < 0.12 || (k === 0 && over)) continue;
      // By a hip its upper end would hang in the air past the next face.
      if (u < f.left(head) || u > f.right(head)) continue;
      const drift = 0.12 * (r(5) - 0.5);
      const low = over ? shape(lip + 0.07) - 0.3 * step(k, u, free) : shape(tip) + 0.012;
      straw.lock(at(u, head, shape(head) - 0.018), at(u + drift, tip, low), f.along, 0.02 + 0.035 * r(6), f.out, colour(u, tip, 0.76 + 0.5 * r(7)), lay(u + 5.1 * r(8), head));
    }
  }

  // Its sides at a verge, down to the underside.
  for (const i of [0, 1] as const) {
    const edge = rows.map((row, k) => ({ q: row[i === 0 ? 0 : row.length - 1]!, k })).filter(({ k }) => sidesOf(k)[i] === "verge");
    if (edge.length < 2) continue;
    const foot = edge.map(({ q, k }): Straws => {
      const s = Math.min(f.high, k === 0 ? -HANG : q.p.clone().sub(f.origin).dot(f.up));
      return { p: at(i === 0 ? f.left(s) - VERGE : f.right(s) + VERGE, s, 0), c: q.c.clone().multiplyScalar(0.6), lay: lay(0, s) };
    });
    const looks = f.along.clone().multiplyScalar(i === 0 ? -1 : 1);
    straw.strip([foot, edge.map(({ q }) => ({ p: q.p, c: q.c.clone().multiplyScalar(0.85), lay: [lay(0, 0)[0] + q.p.clone().sub(f.origin).dot(f.out), q.lay[1]] as Lay }))], looks);
  }

  // Its underside, dark with smoke and age, and the poles it is tied to.
  const low = -HANG;
  /** The underside between two heights, with its sides as they are there. */
  const between = (s0: number, s1: number, [l, r]: readonly [Side, Side]): Point[] =>
    dedupe([at(f.left(s0) - past(l, 0), s0, 0), at(f.right(s0) + past(r, 0), s0, 0), at(f.right(s1) + past(r, 0), s1, 0), at(f.left(s1) - past(l, 0), s1, 0)]).map((p): Point => [p.x, p.y, p.z]);
  // In two where a hip gives way to a gablet's verge: the outline bends inwards there.
  const flats = bend === null ? [between(low, f.high, f.sides(f.high / 2))] : [between(low, bend, f.sides(0)), between(bend, f.high, f.sides(f.high))];
  const below = tint(polygons(flats), 0.62);
  flipped(below, f.out);
  laid(below);
  const poles: BufferGeometry[] = [];
  const count = Math.max(2, Math.round((f.high - 0.1) / POLES));
  for (let i = 0; i <= count; i++) {
    const s = 0.04 + ((f.high - 0.16) * i) / count;
    const [a, b] = [f.left(s) + 0.02, f.right(s) - 0.02];
    if (b - a < 0.3) continue;
    const r = POLE * (0.85 + 0.35 * hash3(i, seed, 2));
    poles.push(tint(rod(at(a, s, -r * 0.9), at(b, s, -r * 0.9), r, 6), 0.75 + 0.4 * hash3(i, 1, seed)));
    // Twists of straw round the lowest pole, which is the one that shows from outside.
    if (i === 0) for (let u = a + 0.25; u < b - 0.1; u += 0.5 + 0.12 * hash3(u, 0, seed)) straw.parts.push(laid(tint(twist(at(u, s, -r * 0.9), f, r), 0.95)));
  }
  const long: SurfaceName = Math.abs(f.along.x) > Math.abs(f.along.z) ? "logsX" : "logsZ";
  return [
    { surface: f.surface, geometry: merged([...straw.all(), below]) },
    { surface: long, geometry: merged(poles) },
  ];
}

/** The slope's length at which a face's sides change from a hip to a verge, or null. */
function bendOf(f: Face): number | null {
  if (f.sides(0)[0] === f.sides(f.high)[0]) return null;
  let [a, b] = [0, f.high];
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (f.sides(m)[0] === f.sides(0)[0]) a = m;
    else b = m;
  }
  return b;
}

function dedupe(list: Vector3[]): Vector3[] {
  return list.filter((p, i) => p.distanceTo(list[(i + 1) % list.length]!) > 1e-4);
}

/** Turns a flat geometry's triangles and normals to face away from `out`. In place. */
function flipped(g: BufferGeometry, out: Vector3): void {
  const n = g.getAttribute("normal");
  if (n.getX(0) * out.x + n.getY(0) * out.y + n.getZ(0) * out.z < 0) return;
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 3) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
    p.setXYZ(i + 1, x, y, z);
  }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
}

/** A twist of straw round a pole, as a thin band on its lower half. */
function twist(at: Vector3, f: Face, r: number): BufferGeometry {
  const g = block([0.035, 2.3 * r, 2.3 * r], [0, 0, 0]);
  // Its own x lies along the pole.
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (const a of [p, n]) {
    for (let i = 0; i < a.count; i++) {
      const q = new Vector3().addScaledVector(f.along, a.getX(i)).addScaledVector(f.up, a.getY(i)).addScaledVector(f.out, a.getZ(i));
      if (a === p) q.add(at);
      a.setXYZ(i, q.x, q.y, q.z);
    }
  }
  return g;
}

/** Turf laid over a ridge, sod by sod, with a flat stone here and there to hold it. */
function ridge(a: Vector3, b: Vector3, pitch: number, lift: number): Drawing[] {
  const along = b.clone().sub(a);
  const long = along.length();
  if (long < 0.05) return [];
  along.normalize();
  const side = new Vector3().crossVectors(along, new Vector3(0, 1, 0)).normalize();
  const sods: BufferGeometry[] = [];
  const stones: BufferGeometry[] = [];
  const count = Math.max(1, Math.round(long / 0.55));
  for (let i = 0; i < count; i++) {
    const r = (k: number) => hash3(i + 0.3, k + 0.7, long);
    const [x0, x1] = [(long * i) / count - 0.02, (long * (i + 1)) / count + 0.02];
    const thick = 0.07 + 0.03 * r(1);
    // A sod's section: down one side, over the ridge and down the other, a little askew.
    const reach = [0.3 + 0.1 * r(2), 0.3 + 0.1 * r(3)] as const;
    const section: [number, number][] = [
      [-reach[0], -reach[0] * pitch - 0.02],
      [-reach[0] * 0.96, -reach[0] * pitch + thick * 0.9],
      [-0.12, -0.12 * pitch + thick + 0.01],
      [0, thick * 0.75],
      [0.12, -0.12 * pitch + thick + 0.01],
      [reach[1] * 0.96, -reach[1] * pitch + thick * 0.9],
      [reach[1], -reach[1] * pitch - 0.02],
    ];
    const put = (x: number, [z, y]: [number, number], j: number) => {
      const q = a.clone().addScaledVector(along, x).addScaledVector(side, z + 0.03 * (hash3(i, j, x) - 0.5));
      return q.add(new Vector3(0, lift + y, 0));
    };
    const pos: number[] = [];
    const tri = (...list: Vector3[]) => list.forEach((q) => pos.push(q.x, q.y, q.z));
    const [front, back] = [section.map((q, j) => put(x0, q, j)), section.map((q, j) => put(x1, q, j))];
    for (let j = 0; j + 1 < section.length; j++) (tri(front[j]!, front[j + 1]!, back[j + 1]!), tri(front[j]!, back[j + 1]!, back[j]!));
    // Its two ends.
    const [m0, m1] = [put(x0, [0, -0.03], 9), put(x1, [0, -0.03], 9)];
    for (let j = 0; j + 1 < section.length; j++) (tri(m0, front[j + 1]!, front[j]!), tri(m1, back[j]!, back[j + 1]!));
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    sods.push(tint(g, 0.8 + 0.4 * r(4)));
    if (r(5) > 0.62) {
      const s = r(6) > 0.5 ? 1 : -1;
      const tilt = -s * Math.atan(pitch);
      const [w, d] = [0.24 + 0.1 * r(7), 0.17 + 0.05 * r(8)];
      const flat = block([w, 0.045, d], [0, 0, 0], [0, (r(9) - 0.5) * 0.5, 0]);
      flat.rotateX(-tilt);
      // Lay it along the ridge, whichever way that runs.
      flat.rotateY(Math.atan2(-along.z, along.x));
      const q = a.clone().addScaledVector(along, (x0 + x1) / 2).addScaledVector(side, s * 0.2);
      stones.push(tint(flat.translate(q.x, q.y + lift - 0.2 * pitch + thick + 0.03, q.z), 0.8 + 0.3 * r(10)));
    }
  }
  return [{ surface: "turf", geometry: merged(sods) }, ...(stones.length ? [{ surface: "stone" as const, geometry: merged(stones) }] : [])];
}

/** The surface whose grain runs down a face: along z for one that falls to ±z, and along x for one that falls to ±x. */
const grain = (up: Vector3): SurfaceName => (Math.abs(up.z) >= Math.abs(up.x) ? "thatch" : "thatchEnd");

export const thatch: CoveringMaker = {
  roof: (r: Roof) => {
    const [halfL, halfD] = [r.length / 2, r.depth / 2];
    const share = Math.min(1, Math.max(0, r.gablet));
    const rise = r.ridge - r.eave;
    const long = Math.hypot(rise, halfD);
    const [cos, sin] = [halfD / long, rise / long];
    const hipRun = halfD * (1 - share);
    const thick = Math.max(LEAST, r.thatch);
    const pitch = rise / halfD;
    const faces: Face[] = [];
    /** Whether the end that way is a gable though the other is a hip. */
    const gabled = (way: number) => r.gabled === way;
    for (const way of [1, -1]) {
      // Its hips run in as far as they rise. A gablet stops them, and from there on its side is a verge.
      const inset = (s: number) => (share > 0 ? Math.min(s * cos, hipRun) : s * cos);
      faces.push({
        origin: new Vector3(r.cx, r.eave, r.cz + way * halfD),
        along: new Vector3(way, 0, 0),
        up: new Vector3(0, sin, -way * cos),
        out: new Vector3(0, cos, way * sin),
        high: long,
        left: (s) => -halfL + (gabled(-way) ? 0 : inset(s)),
        right: (s) => halfL - (gabled(way) ? 0 : inset(s)),
        sides: (s) => (share > 0 && s * cos >= hipRun - 1e-6 ? ["verge", "verge"] : [gabled(-way) ? "verge" : "hip", gabled(way) ? "verge" : "hip"]),
        meets: pitch,
        meetsWall: pitch,
        surface: "thatch",
        thick,
      });
      if (share >= 1 || gabled(way)) continue;
      faces.push({
        origin: new Vector3(r.cx + way * halfL, r.eave, r.cz),
        along: new Vector3(0, 0, -way),
        up: new Vector3(-way * cos, sin, 0),
        out: new Vector3(way * sin, cos, 0),
        high: hipRun / cos,
        left: (s) => -halfD + s * cos,
        right: (s) => halfD - s * cos,
        sides: () => ["hip", "hip"],
        meets: pitch,
        meetsWall: pitch,
        surface: "thatchEnd",
        thick,
      });
    }
    const g = (way: number) => (gabled(way) ? halfL + VERGE : halfL - hipRun + (share > 0 ? VERGE : 0));
    // Where the two faces' straw meets, over the ridge.
    const lift = thick * 0.98 * (cos + sin * pitch);
    return [...faces.flatMap(thatched), ...ridge(new Vector3(r.cx - g(-1), r.ridge, r.cz), new Vector3(r.cx + g(1), r.ridge, r.cz), pitch, lift)];
  },
  slope: (face: SlopeFace) => {
    const [a, b, c, d] = face.map(v) as [Vector3, Vector3, Vector3, Vector3];
    const along = b.clone().sub(a).normalize();
    const rising = d.clone().sub(a);
    const up = rising.clone().addScaledVector(along, -rising.dot(along));
    const high = up.length();
    up.normalize();
    const out = new Vector3().crossVectors(along, up).normalize();
    const wide = b.distanceTo(a);
    const [l, r] = [d.clone().sub(a).dot(along), c.clone().sub(a).dot(along)];
    return thatched({
      origin: a,
      along,
      up,
      out: out.y < 0 ? out.negate() : out,
      high,
      left: (s) => (l * s) / high,
      right: (s) => wide + ((r - wide) * s) / high,
      sides: () => ["verge", "verge"],
      meets: 0,
      meetsWall: Math.tan(Math.asin(Math.min(0.95, Math.abs(up.y)))),
      surface: grain(up),
      thick: LEAST,
    });
  },
};
