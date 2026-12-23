// Thatch of rye straw, for any roof and any slope: laid in courses that lap like steps, combed down
// the slope, cut straight at the eaves and hanging a little past them, rounded at its hips and
// verges, with turf laid along a plain ridge and the poles that carry it seen from below.
//
// It follows Hugo Kajara's 1960 section of a granary's thatch from Truba in Setomaa, a smoke cottage
// in Setomaa photographed by Viktor Reier, the eaves of a house in Serga by Uudu Rips, 1952, and
// Ants Viires's photo of thatch from below, Lithuania, 1969. Turf or flat stones on the ridge belong
// to the south-east. Crossed poles belong to the north and the islands, so there are none.

import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import type { Point, Roof } from "../../buildings";
import { hash3 } from "../../random";
import { block, merged, polygons, rod, tint, v } from "../shapes";
import type { SurfaceName } from "../surfaces";
import type { CoveringMaker, Drawing, SlopeFace } from "./index";

/** How far apart the courses lie up the slope, about, and the straw's columns across it, in metres. */
const COURSE = 0.44;
const COLUMN = 0.21;
/** How much a course stands up over the next one's foot. */
const STEP = 0.06;
/** How far the straw hangs past the roof's edge at the eaves and at a verge. */
const HANG = 0.1;
const VERGE = 0.09;
/** How its lowest edge is cut: square to the slope at 0, upright at 1. */
const CUT = 0.6;
/** The least it is thick at its edges, as laid. */
const LEAST = 0.2;
/** How far from a hip its rounding begins. */
const ROUND = 0.45;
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

const MOSS = new Color("#aab98a");
const PALE = new Color("#ffeccb");

/** A point of the straw: where it is, its colour, and which way it looks where that is bent round a hip. */
interface Straws {
  p: Vector3;
  c: Color;
  bent?: Vector3;
}

/** Triangles with a colour at each corner. Its normals are smoothed over each strip on its own. */
class Straw {
  readonly parts: BufferGeometry[] = [];
  /** Rows of points, each as long as the next, joined into a strip that faces `out`. */
  strip(rows: readonly (readonly Straws[])[], out: Vector3): void {
    const wide = rows[0]!.length;
    const pos: number[] = [];
    const col: number[] = [];
    for (const row of rows) for (const { p, c } of row) (pos.push(p.x, p.y, p.z), col.push(c.r, c.g, c.b));
    const index: number[] = [];
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < wide; i++) index.push(r * wide + i, r * wide + i + 1, (r + 1) * wide + i + 1, r * wide + i, (r + 1) * wide + i + 1, (r + 1) * wide + i);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(col, 3));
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
    rows.flat().forEach(({ bent }, i) => bent && m.setXYZ(i, bent.x, bent.y, bent.z));
    this.parts.push(g);
  }
}

/** One face's straw, from its underside out, and the poles under it. */
function thatched(f: Face): Drawing[] {
  const straw = new Straw();
  const seed = Math.round((f.origin.x + f.origin.z * 3 + f.up.x * 7 + f.up.z * 11) * 100) / 100;
  const at = (u: number, s: number, h: number) => f.origin.clone().addScaledVector(f.along, u).addScaledVector(f.up, s).addScaledVector(f.out, h);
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
  const colour = (u: number, s: number, by: number): Color => {
    const c = new Color().setRGB(by, by, by);
    c.multiplyScalar(0.8 + 0.34 * patches(u * 1.6, s * 0.45, seed) + 0.2 * (hash3(u, s, seed) - 0.5));
    c.lerp(c.clone().multiply(PALE), 0.7 * patches(u * 0.45, s * 0.35, seed + 5));
    const moss = Math.max(0, patches(u * 0.55, s * 0.8, seed + 9) - 0.6) * 2.2;
    return c.lerp(c.clone().multiply(MOSS), Math.min(0.6, moss));
  };

  const courses = Math.max(1, Math.round((f.high + HANG) / COURSE));
  const each = (f.high + HANG) / courses;
  for (let k = 0; k < courses; k++) {
    const foot = -HANG + k * each;
    const last = k === courses - 1;
    const h0 = T + (k === 0 ? 0 : STEP * 0.35);
    // The last course runs on to where the other face's meets it.
    const h1 = last ? T * 0.98 : T - STEP * 0.6;
    // Every other runs on under the next one's foot, further than that foot ever waves.
    const head = last ? f.high + h1 * f.meets : foot + each + 0.12;
    const sidesAt = f.sides(Math.max(0, foot + each * 0.5));
    const edges = (s: number, h: number): [number, number] => [f.left(s) - past(sidesAt[0], h), f.right(s) + past(sidesAt[1], h)];
    const wide = Math.max(0, f.right(foot) - f.left(foot));
    const n = Math.max(2, Math.round(wide / COLUMN));
    // Narrower columns at each side, for the rounding.
    const shares = Array.from({ length: n + 1 }, (_, i) => i / n);
    if (wide > 1.2) shares.splice(1, 0, 0.35 / n), shares.splice(-1, 0, 1 - 0.35 / n);
    const rowOf = (s: number, h: number, wave: number, by: number) => {
      const row: Straws[] = [];
      // The straw's height at each side is the same on both faces of a hip, so that they meet.
      const [l, r] = [h - round(0, sidesAt[0]), h - round(0, sidesAt[1])];
      let [a] = edges(s, l);
      let [, b] = edges(s, r);
      // Above where two hips meet it has run out: a point halfway.
      if (b < a) a = b = (a + b) / 2;
      const span = b - a;
      for (const [i, share] of shares.entries()) {
        const u = a + span * share;
        const d = Math.max(0, Math.min(u - a, b - u));
        const free = Math.min(1, d / 0.3);
        const side = u - a < b - u ? sidesAt[0] : sidesAt[1];
        const j = hash3(i * 1.7, k * 3.1, seed);
        const soft = patches(u * 1.4, k * 2.3, seed + 3) - 0.5;
        const p = at(u, s + free * wave * ((j - 0.5) * 0.07 + soft * 0.13), h - round(d, side) + free * ((j - 0.5) * 0.02 + soft * 0.03));
        const looks = side === "hip" ? bent(d, u - a < b - u) : undefined;
        row.push({ p, c: colour(u, s, by), ...(looks ? { bent: looks } : {}) });
      }
      return row;
    };
    // The lowest is cut across, between square to the slope and upright.
    const edge = rowOf(k === 0 ? foot + CUT * T * f.meetsWall : foot, h0, k === 0 ? 0.35 : 1, 0.98);
    straw.strip([edge, rowOf(head, h1, 0, 0.8)], f.out);
    // The course's foot: the cut ends of its straw. The lowest goes down to the underside.
    const under = k === 0 ? rowOf(foot, 0, 0.1, 0.75) : rowOf(foot + 0.02, h0 - STEP * 1.4, 1, 0.55);
    if (k === 0) for (const [i, q] of under.entries()) q.p.copy(at(edges(foot, 0)[0] + (edges(foot, 0)[1] - edges(foot, 0)[0]) * shares[i]!, foot + 0.02 * (hash3(i, 5, seed) - 0.5), 0));
    // Straw ends take the light as the straw above them does, so the steps stay soft.
    const looks = f.out.clone().addScaledVector(f.up, -0.7).normalize();
    const cut = (row: Straws[], by: number) => row.map(({ p, c }): Straws => ({ p, c: c.clone().multiplyScalar(by), ...(k === 0 ? {} : { bent: looks }) }));
    straw.strip([cut(under, 1), cut(edge, k === 0 ? 0.9 : 0.7)], f.up.clone().negate());
    // Loose ends of straw over it.
    const tips = Math.round(wide / (k === 0 ? 0.045 : 0.13));
    const pos: number[] = [];
    const col: number[] = [];
    for (let i = 0; i < tips; i++) {
      const x = hash3(i, k, seed + 1);
      const u = f.left(foot) + 0.05 + (wide - 0.1) * ((i + x) / tips);
      const long = 0.03 + 0.07 * hash3(k, i, seed + 2) ** 2;
      const h = k === 0 ? T * 0.6 * hash3(i, 3, seed) ** 2 : h0 - 0.01;
      const s = foot + (k === 0 ? CUT * h * f.meetsWall : 0);
      const c = colour(u, foot, 0.62 + 0.4 * x);
      // At the eaves they hang, and further up they lie on the course below.
      const tip = k === 0 ? at(u + 0.02 * (x - 0.5), s - 0.01, h).add(new Vector3(0, -long, 0)) : at(u + 0.03 * (x - 0.5), foot - long * 1.1, h0 - STEP * 0.8);
      for (const p of [at(u - 0.012, s + 0.02, h), tip, at(u + 0.012, s + 0.02, h)]) (pos.push(p.x, p.y, p.z), col.push(c.r, c.g, c.b));
    }
    if (pos.length) {
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new Float32BufferAttribute(col, 3));
      g.setAttribute("normal", new Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => [f.out.x, f.out.y, f.out.z]).flat(), 3));
      straw.parts.push(g);
    }
    // Its side at a verge, down to the underside.
    for (const [i, side] of sidesAt.entries()) {
      if (side !== "verge") continue;
      const u = (s: number) => (i === 0 ? f.left(s) - VERGE : f.right(s) + VERGE);
      const top = h0 - round(0, side);
      const c = (s: number, h: number, by: number) => ({ p: at(u(s), s, h), c: colour(s, h, by) });
      const end = last ? f.high + (h1 - round(0, side)) * f.meets : foot + each;
      straw.strip([[c(foot, 0, 0.5), c(last ? f.high : end, 0, 0.5)], [c(foot + (k === 0 ? CUT * top * f.meetsWall : 0), top, 0.8), c(end, h1 - round(0, side), 0.8)]], f.along.clone().multiplyScalar(i === 0 ? -1 : 1));
    }
  }

  // Its underside, dark with smoke and age, and the poles it is tied to.
  const [e0, e1] = f.sides(0);
  const [t0, t1] = f.sides(f.high);
  const low = -HANG;
  const corners = [at(f.left(low) - past(e0, 0), low, 0), at(f.right(low) + past(e1, 0), low, 0)];
  const poly: Vector3[] = [...corners];
  // Where the sides bend, as where a hip gives way to a gablet's verge.
  const bend = bendOf(f);
  if (bend !== null) poly.push(at(f.right(bend) + past(t1, 0), bend, 0));
  poly.push(at(f.right(f.high) + past(t1, 0), f.high, 0), at(f.left(f.high) - past(t0, 0), f.high, 0));
  if (bend !== null) poly.push(at(f.left(bend) - past(t0, 0), bend, 0));
  const below = tint(polygons([dedupe(poly).map((p): Point => [p.x, p.y, p.z])]), 0.62);
  flipped(below, f.out);
  const poles: BufferGeometry[] = [];
  const count = Math.max(2, Math.round((f.high - 0.1) / POLES));
  for (let i = 0; i <= count; i++) {
    const s = 0.04 + ((f.high - 0.16) * i) / count;
    const [a, b] = [f.left(s) + 0.02, f.right(s) - 0.02];
    if (b - a < 0.3) continue;
    const r = POLE * (0.85 + 0.35 * hash3(i, seed, 2));
    poles.push(tint(rod(at(a, s, -r * 0.9), at(b, s, -r * 0.9), r, 6), 0.75 + 0.4 * hash3(i, 1, seed)));
    // Twists of straw round the lowest pole, which is the one that shows from outside.
    if (i === 0) for (let u = a + 0.25; u < b - 0.1; u += 0.5 + 0.12 * hash3(u, 0, seed)) straw.parts.push(tint(twist(at(u, s, -r * 0.9), f, r), 0.95));
  }
  const long: SurfaceName = Math.abs(f.along.x) > Math.abs(f.along.z) ? "logsX" : "logsZ";
  return [
    { surface: f.surface, geometry: merged([...straw.parts, below]) },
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
    for (const way of [1, -1]) {
      // Its hips run in as far as they rise. A gablet stops them, and from there on its side is a verge.
      const inset = (s: number) => (share > 0 ? Math.min(s * cos, hipRun) : s * cos);
      faces.push({
        origin: new Vector3(r.cx, r.eave, r.cz + way * halfD),
        along: new Vector3(way, 0, 0),
        up: new Vector3(0, sin, -way * cos),
        out: new Vector3(0, cos, way * sin),
        high: long,
        left: (s) => -halfL + inset(s),
        right: (s) => halfL - inset(s),
        sides: (s) => (share > 0 && s * cos >= hipRun - 1e-6 ? ["verge", "verge"] : ["hip", "hip"]),
        meets: pitch,
        meetsWall: pitch,
        surface: "thatch",
        thick,
      });
      if (share >= 1) continue;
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
    const g = halfL - hipRun + (share > 0 ? VERGE : 0);
    // Where the two faces' straw meets, over the ridge.
    const lift = thick * 0.98 * (cos + sin * pitch);
    return [...faces.flatMap(thatched), ...ridge(new Vector3(r.cx - g, r.ridge, r.cz), new Vector3(r.cx + g, r.ridge, r.cz), pitch, lift)];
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
