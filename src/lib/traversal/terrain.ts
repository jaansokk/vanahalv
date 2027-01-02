// A level's traversal terrain: what its shapes mean for moving through it, and the geometry the
// movement rules ask about. Solid blocks, some tilted into slopes, bodies of water, level ice, and the
// edges and branches Elli can catch. Pure, so it can be tested. See ../level/README.md.

import type { Downhill, LevelModule, ShapeDef, Slope } from "../level/contract";
import type { Flat, Vec3 } from "./body";
import { iceOf, type Ice } from "./ice";

const DEG = Math.PI / 180;

/**
 * A solid block. A slope is tilted about one horizontal axis, `rx` or `rz`, in radians. An object's
 * box is turned about the vertical by `ry`, its yaw in radians, and is never tilted.
 */
export interface Solid {
  id: string;
  center: Vec3;
  /** Half its size along each of its own axes, before the tilt. */
  half: Vec3;
  rx: number;
  rz: number;
  ry?: number;
}

/** A body of water: a box whose top is the surface. */
export interface Water {
  id: string;
  min: Vec3;
  max: Vec3;
}

/** A slope's top: where it falls, how steeply, and whether it starts a slide. */
export interface SlopeFace {
  id: string;
  solid: Solid;
  /** The way down, a unit direction on the ground. */
  down: Flat;
  /** Its steepness in radians. */
  angle: number;
  slippery: boolean;
}

/** An edge Elli can catch at the top of a ledge, along `a` to `b`, which faces `normal`. */
export interface LedgeEdge {
  kind: "ledge";
  shape: string;
  /** The edge's height. */
  y: number;
  a: Flat;
  b: Flat;
  /** The way the face below the edge looks, out of the block. */
  normal: Flat;
}

/** A branch, or a bar, that Elli catches from below or beside: its axis along `a` to `b`. */
export interface Branch {
  kind: "branch";
  shape: string;
  /** The height her hands hold it at, its centre. */
  y: number;
  /** The height of its top, where she stands once she has climbed onto it. */
  top: number;
  a: Flat;
  b: Flat;
  /** How far it reaches either side of its axis, across it. */
  across: number;
}

export type Grip = LedgeEdge | Branch;

export interface Terrain {
  solids: Solid[];
  water: Water[];
  slopes: SlopeFace[];
  ice: Ice[];
  grips: Grip[];
}

/** The tilt that makes a box's top fall towards `down` by `degrees`: about x and about z, in radians. */
export function slopeRotation(slope: Slope): { rx: number; rz: number } {
  const a = slope.degrees * DEG;
  const turn: Record<Downhill, { rx: number; rz: number }> = {
    "+x": { rx: 0, rz: -a },
    "-x": { rx: 0, rz: a },
    "+z": { rx: a, rz: 0 },
    "-z": { rx: -a, rz: 0 },
  };
  return turn[slope.down];
}

const DOWN: Record<Downhill, Flat> = { "+x": { x: 1, z: 0 }, "-x": { x: -1, z: 0 }, "+z": { x: 0, z: 1 }, "-z": { x: 0, z: -1 } };

const solidOf = (s: ShapeDef): Solid => {
  const { rx, rz } = s.slope ? slopeRotation(s.slope) : { rx: 0, rz: 0 };
  return {
    id: s.id,
    center: { x: s.at[0], y: s.at[1], z: s.at[2] },
    half: { x: s.size[0] / 2, y: s.size[1] / 2, z: s.size[2] / 2 },
    rx,
    rz,
  };
};

/** Whether a shape blocks movement: solid unless it says otherwise, and water never. */
export const isSolid = (s: ShapeDef): boolean => !s.water && s.solid !== false;

function gripsOf(s: ShapeDef): Grip[] {
  const [cx, cy, cz] = s.at;
  const [hx, hy, hz] = [s.size[0] / 2, s.size[1] / 2, s.size[2] / 2];
  if (s.grip === "branch") {
    // Along its longer side.
    const alongX = hx >= hz;
    return [
      {
        kind: "branch",
        shape: s.id,
        y: cy,
        top: cy + hy,
        a: alongX ? { x: cx - hx, z: cz } : { x: cx, z: cz - hz },
        b: alongX ? { x: cx + hx, z: cz } : { x: cx, z: cz + hz },
        across: alongX ? hz : hx,
      },
    ];
  }
  const y = cy + hy;
  const edge = (a: Flat, b: Flat, normal: Flat): LedgeEdge => ({ kind: "ledge", shape: s.id, y, a, b, normal });
  return [
    edge({ x: cx - hx, z: cz - hz }, { x: cx - hx, z: cz + hz }, { x: -1, z: 0 }),
    edge({ x: cx + hx, z: cz - hz }, { x: cx + hx, z: cz + hz }, { x: 1, z: 0 }),
    edge({ x: cx - hx, z: cz - hz }, { x: cx + hx, z: cz - hz }, { x: 0, z: -1 }),
    edge({ x: cx - hx, z: cz + hz }, { x: cx + hx, z: cz + hz }, { x: 0, z: 1 }),
  ];
}

const terrains = new WeakMap<LevelModule, Terrain>();

/** What `module`'s shapes mean for moving through it. Read once per module. */
export function terrainOf(module: LevelModule): Terrain {
  let t = terrains.get(module);
  if (t) return t;
  const shapes = module.shapes ?? [];
  t = {
    solids: shapes.filter(isSolid).map(solidOf),
    water: shapes
      .filter((s) => s.water)
      .map((s) => ({
        id: s.id,
        min: { x: s.at[0] - s.size[0] / 2, y: s.at[1] - s.size[1] / 2, z: s.at[2] - s.size[2] / 2 },
        max: { x: s.at[0] + s.size[0] / 2, y: s.at[1] + s.size[1] / 2, z: s.at[2] + s.size[2] / 2 },
      })),
    slopes: shapes
      .filter((s) => s.slope && isSolid(s))
      .map((s) => ({ id: s.id, solid: solidOf(s), down: DOWN[s.slope!.down], angle: s.slope!.degrees * DEG, slippery: s.slippery === true })),
    ice: shapes.filter((s) => s.ice && isSolid(s) && !s.slope).map((s) => iceOf(s.id, s.at, s.size)),
    grips: shapes.filter((s) => s.grip && isSolid(s) && !s.slope).flatMap(gripsOf),
  };
  terrains.set(module, t);
  return t;
}

// Into and out of a solid's own frame: its centre at the origin, its tilt undone.

function toLocal(s: Solid, p: Vec3): Vec3 {
  let x = p.x - s.center.x;
  let y = p.y - s.center.y;
  let z = p.z - s.center.z;
  if (s.ry) {
    // Turned by ry about the vertical, as three.js turns a group: undone by turning back.
    const c = Math.cos(s.ry);
    const n = Math.sin(s.ry);
    [x, z] = [x * c - z * n, x * n + z * c];
  }
  if (s.rz !== 0) {
    const c = Math.cos(-s.rz);
    const n = Math.sin(-s.rz);
    [x, y] = [x * c - y * n, x * n + y * c];
  }
  if (s.rx !== 0) {
    const c = Math.cos(-s.rx);
    const n = Math.sin(-s.rx);
    [y, z] = [y * c - z * n, y * n + z * c];
  }
  return { x, y, z };
}

/**
 * The height of a solid's top at (x, z), or null where its top doesn't reach. A slope's top is a
 * tilted plane; any other block's is flat.
 */
export function topAt(s: Solid, x: number, z: number): number | null {
  if (s.rx === 0 && s.rz === 0) {
    const local = s.ry ? toLocal(s, { x, y: s.center.y, z }) : { x: x - s.center.x, z: z - s.center.z };
    const inside = Math.abs(local.x) <= s.half.x && Math.abs(local.z) <= s.half.z;
    return inside ? s.center.y + s.half.y : null;
  }
  // The top plane: through the centre lifted by half its height along its tilted up, n.
  const n = s.rz !== 0 ? { x: -Math.sin(s.rz), y: Math.cos(s.rz), z: 0 } : { x: 0, y: Math.cos(s.rx), z: Math.sin(s.rx) };
  const y = s.center.y + (s.half.y - n.x * (x - s.center.x) - n.z * (z - s.center.z)) / n.y;
  const local = toLocal(s, { x, y, z });
  const inside = Math.abs(local.x) <= s.half.x + 1e-9 && Math.abs(local.z) <= s.half.z + 1e-9;
  return inside ? y : null;
}

/** How far something reaches on the ground. */
interface Extent {
  min: Flat;
  max: Flat;
}

/** Keeps what `make` finds for each square of ground, `size` metres wide, from its corner at (x, z). */
function squares<T>(size: number, make: (x: number, z: number) => T): (x: number, z: number) => T {
  const known = new Map<number, T>();
  let [lastX, lastZ] = [NaN, NaN];
  let last: T;
  return (x, z) => {
    const ix = Math.floor(x / size);
    const iz = Math.floor(z / size);
    // Mostly asked about the same square again.
    if (ix === lastX && iz === lastZ) return last;
    const key = (ix + 0x4000) * 0x8000 + iz + 0x4000;
    let here = known.get(key);
    if (here === undefined) known.set(key, (here = make(ix * size, iz * size)));
    [lastX, lastZ, last] = [ix, iz, here];
    return here;
  };
}

/**
 * Finds which of `all` lie within `reach` of a spot on the ground, in their own order, and a few a
 * little further off. They are sorted out once for each square metre that is asked about, from those
 * about a wider square: a search for a way asks at thousands of spots, and a level has hundreds of
 * solids. `all` must never change.
 */
export function bySquares<T>(all: readonly T[], extentOf: (one: T) => Extent, reach = 0): (x: number, z: number) => readonly T[] {
  // A hair more, so that no rounding leaves out one that ends just there.
  const more = reach + 1e-6;
  const each = all.map((one) => ({ one, ...extentOf(one) }));
  const among = (some: typeof each, size: number, x: number, z: number) => some.filter((e) => e.min.x <= x + size + more && e.max.x >= x - more && e.min.z <= z + size + more && e.max.z >= z - more);
  const wide = squares(8, (x, z) => among(each, 8, x, z));
  return squares(1, (x, z) => among(wide(x, z), 1, x, z).map((e) => e.one));
}

type Find<T> = (x: number, z: number) => readonly T[];
const tops = new WeakMap<readonly Solid[], Find<Solid>>();
const faces = new WeakMap<readonly SlopeFace[], Find<SlopeFace>>();

/** `list` by its squares of ground, sorted once. */
function sorted<T>(known: WeakMap<readonly T[], Find<T>>, list: readonly T[], extentOf: (one: T) => Extent): Find<T> {
  let find = known.get(list);
  if (!find) known.set(list, (find = bySquares(list, extentOf)));
  return find;
}

const faceExtent = (f: SlopeFace): Extent => bounds(f.solid);

/** The highest solid top at (x, z) no higher than `from` and a little, or -Infinity where there is none. */
export function groundBelow(t: Terrain, x: number, z: number, from: number): number {
  let best = -Infinity;
  for (const s of sorted(tops, t.solids, bounds)(x, z)) {
    const y = topAt(s, x, z);
    if (y !== null && y <= from + 0.05 && y > best) best = y;
  }
  return best;
}

/** Water where Elli stands: its surface, and how deep it is to the ground under her. */
export interface WaterHere {
  id: string;
  surface: number;
  depth: number;
}

/** The water at `feet`, if her feet are below its surface and above its bottom. */
export function waterAt(t: Terrain, feet: Vec3): WaterHere | null {
  for (const w of t.water) {
    if (feet.x < w.min.x || feet.x > w.max.x || feet.z < w.min.z || feet.z > w.max.z) continue;
    if (feet.y >= w.max.y || feet.y < w.min.y - 0.5) continue;
    // The ground under her: something over her head under water is a ceiling, not the bottom.
    const ground = Math.max(groundBelow(t, feet.x, feet.z, Math.min(w.max.y, feet.y + 0.3)), w.min.y);
    return { id: w.id, surface: w.max.y, depth: w.max.y - ground };
  }
  return null;
}

/** The slope under feet at `feet`, within `tolerance` of its top, or null. */
export function slopeAt(t: Terrain, feet: Vec3, tolerance = 0.2): SlopeFace | null {
  for (const f of sorted(faces, t.slopes, faceExtent)(feet.x, feet.z)) {
    const y = topAt(f.solid, feet.x, feet.z);
    if (y !== null && Math.abs(y - feet.y) <= tolerance) return f;
  }
  return null;
}

/** Whether the segment from `a` to `b` passes through a solid, other than those named in `except`. */
export function segmentBlocked(t: Terrain, a: Vec3, b: Vec3, except: ReadonlySet<string> = new Set()): boolean {
  for (const s of t.solids) {
    if (!except.has(s.id) && crosses(s, a, b)) return true;
  }
  return false;
}

/** Whether the segment from `a` to `b` passes through the solid `s`, touching it included. */
/**
 * How far from `from` the way along `dir`, a unit direction, is clear of everything solid, up to
 * `max` metres: for a pose that would otherwise reach into a wall, as a swimmer's arms into a bank.
 */
export function clearAhead(t: Terrain, from: Vec3, dir: Vec3, max: number, except: ReadonlySet<string> = new Set()): number {
  const at = (d: number) => ({ x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d });
  if (!segmentBlocked(t, from, at(max), except)) return max;
  let clear = 0;
  let blocked = max;
  // Halved ten times: to within a thousandth of the way.
  for (let i = 0; i < 10; i++) {
    const mid = (clear + blocked) / 2;
    if (segmentBlocked(t, from, at(mid), except)) blocked = mid;
    else clear = mid;
  }
  return clear;
}

export function crosses(s: Solid, a: Vec3, b: Vec3): boolean {
  const p = toLocal(s, a);
  const q = toLocal(s, b);
  // Slabs: clip the segment to each of the box's three axes in turn.
  let lo = 0;
  let hi = 1;
  for (const k of ["x", "y", "z"] as const) {
    const d = q[k] - p[k];
    const h = s.half[k];
    if (Math.abs(d) < 1e-12) {
      if (p[k] < -h || p[k] > h) return false;
      continue;
    }
    let t0 = (-h - p[k]) / d;
    let t1 = (h - p[k]) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0);
    hi = Math.min(hi, t1);
    if (lo > hi) return false;
  }
  return true;
}

/** A solid's extent on the world's axes: its own for a block, and around its tilt for a slope. */
export function bounds(s: Solid): { min: Vec3; max: Vec3 } {
  const { x: hx, y: hy, z: hz } = s.half;
  let ex = hx;
  let ey = hy;
  let ez = hz;
  if (s.ry) {
    ex = Math.abs(hx * Math.cos(s.ry)) + Math.abs(hz * Math.sin(s.ry));
    ez = Math.abs(hx * Math.sin(s.ry)) + Math.abs(hz * Math.cos(s.ry));
  }
  if (s.rz !== 0) {
    ex = Math.abs(hx * Math.cos(s.rz)) + Math.abs(hy * Math.sin(s.rz));
    ey = Math.abs(hx * Math.sin(s.rz)) + Math.abs(hy * Math.cos(s.rz));
  }
  if (s.rx !== 0) {
    ey = Math.abs(hy * Math.cos(s.rx)) + Math.abs(hz * Math.sin(s.rx));
    ez = Math.abs(hy * Math.sin(s.rx)) + Math.abs(hz * Math.cos(s.rx));
  }
  const c = s.center;
  return { min: { x: c.x - ex, y: c.y - ey, z: c.z - ez }, max: { x: c.x + ex, y: c.y + ey, z: c.z + ez } };
}

/**
 * Whether the box from `min` to `max` is clear of every solid other than those in `except`. A
 * slope counts by the box around it, so this errs towards no room.
 */
export function roomFor(t: Terrain, min: Vec3, max: Vec3, except: ReadonlySet<string> = new Set()): boolean {
  for (const s of t.solids) {
    if (except.has(s.id)) continue;
    const b = bounds(s);
    if (min.x < b.max.x && max.x > b.min.x && min.y < b.max.y && max.y > b.min.y && min.z < b.max.z && max.z > b.min.z) return false;
  }
  return true;
}

/** Whether (x, z) lies on a solid's footprint, at least `margin` inside it. */
export function onTop(s: Solid, x: number, z: number, margin: number): boolean {
  const local = s.ry ? toLocal(s, { x, y: s.center.y, z }) : { x: x - s.center.x, z: z - s.center.z };
  return Math.abs(local.x) <= s.half.x - margin && Math.abs(local.z) <= s.half.z - margin;
}

/** Whether the point `p` lies inside a solid. */
export function inside(s: Solid, p: Vec3): boolean {
  const l = toLocal(s, p);
  return Math.abs(l.x) <= s.half.x && Math.abs(l.y) <= s.half.y && Math.abs(l.z) <= s.half.z;
}
