// Bodies in a level and what is in their way: Elli's, a mover's, a fixed figure's and a guide's, and
// how near one comes to another or to anything solid, so that no character passes through Elli,
// another character or a solid thing. Seen from above, each part of a body is a box turned about the
// vertical or an upright post, between two heights. Pure, so it can be tested. See ./README.md, Movers.

import { body as inPlay, type Vec3 } from "../traversal/body";
import { bounds, type Solid } from "../traversal/terrain";
import type { Box, Id, LevelModule, WorldState } from "./contract";
import { boxesIn, worldTerrain } from "./reach";

const DEG = Math.PI / 180;

/** An upright post: a round body from `y0` to `y1`, as Elli's or a figure's. */
export interface Post {
  id: string;
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/** Part of a body or of something in its way: a box (turned about the vertical, or tilted as a slope, when it counts by the box around it) or a post. */
export type Part = Solid | Post;

/** Trial values, in metres. */
export const BODY = Object.freeze({
  /** How far short of anything in its way a character stops. */
  gap: 0.1,
  /** A fixed figure's body: a post of this radius, as tall as the figure (`figureRadius`). */
  figure: 0.3,
  /** A guide's body: a post of this radius and height. */
  guide: 0.2,
  guideHeight: 0.5,
  /** What Elli carries counts as a post of this radius around where she holds it, and as tall again. */
  held: 0.2,
  /** How far above a character's feet the top of a solid may be and still count as the ground under it, not in its way. */
  ground: 0.05,
});

const isPost = (p: Part): p is Post => "r" in p;

/** A box of a body, placed at `spot` and turned by `yaw` degrees as an object is: 0 faces +z, 90 faces +x. */
export function placed(id: string, spot: { x: number; y?: number; z: number }, yaw: number, box: Box): Solid {
  const r = yaw * DEG;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const [bx, by, bz] = box.at;
  return {
    id,
    center: { x: spot.x + bx * c + bz * n, y: (spot.y ?? 0) + by, z: spot.z - bx * n + bz * c },
    half: { x: box.size[0] / 2, y: box.size[1] / 2, z: box.size[2] / 2 },
    rx: 0,
    rz: 0,
    ry: r,
  };
}

/** A body of boxes, as a mover's, standing at `spot` and facing `yaw` degrees. Each part's id is `owner#index`. */
export function bodyOf(owner: Id, boxes: readonly Box[], spot: { x: number; y?: number; z: number }, yaw: number): Solid[] {
  return boxes.map((b, i) => placed(`${owner}#${i}`, spot, yaw, b));
}

/**
 * Elli's body with her feet at `feet`, and what she carries where she holds it, if anything. Her
 * post is as wide and as tall as her body (../traversal/body.ts); what she carries is its own size.
 */
export function elliParts(feet: Vec3, held: Vec3 | null = null): Post[] {
  const body: Post[] = [{ id: "@elli", x: feet.x, z: feet.z, r: inPlay.radius, y0: feet.y, y1: feet.y + inPlay.height }];
  if (held) body.push({ id: "@held", x: held.x, z: held.z, r: BODY.held, y0: held.y - BODY.held, y1: held.y + BODY.held });
  return body;
}

/** A guide's body with its feet, or for a flier its middle's foot, at `at`. */
export function guidePart(id: Id, at: Vec3): Post {
  return { id, x: at.x, z: at.z, r: BODY.guide, y0: at.y, y1: at.y + BODY.guideHeight };
}

/** How wide the post of a figure `height` tall is, as a radius: no wider than it is tall, for somebody very small. */
export const figureRadius = (height: number): number => Math.min(BODY.figure, height / 2);

const figures = new WeakMap<LevelModule, Part[]>();

/** The level's fixed figures as bodies: each a post where it stands, as tall as it is, or the boxes of one that lies. */
export function figureParts(module: LevelModule): Part[] {
  let parts = figures.get(module);
  if (!parts) {
    parts = (module.actors ?? []).flatMap((a): Part[] => {
      if (a.body) return bodyOf(a.id, a.body, a.at, a.yaw ?? 0);
      const height = a.height ?? 1.6;
      return [{ id: a.id, x: a.at.x, z: a.at.z, r: figureRadius(height), y0: a.at.y ?? 0, y1: (a.at.y ?? 0) + height }];
    });
    figures.set(module, parts);
  }
  return parts;
}

const resting = new WeakMap<WorldState, Part[]>();

/**
 * What Elli can carry, wherever it rests in `world`: its boxes, or a library model as a post as wide
 * and as tall as its size. Not what she carries, nor what is gone or hidden. A character stops short
 * of a thing put down in its way, as of anything solid. Read once per world.
 */
export function restingParts(module: LevelModule, world: WorldState): Part[] {
  let parts = resting.get(world);
  if (!parts) {
    parts = [];
    for (const o of module.objects ?? []) {
      const s = world.objects[o.id];
      if (!o.carry || !s || typeof s.place !== "object" || o.hiddenIn?.includes(s.state)) continue;
      if (o.boxes) parts.push(...bodyOf(o.id, boxesIn(o, s.state), s.place, s.yaw));
      else {
        const size = o.size ?? 0.4;
        parts.push({ id: o.id, x: s.place.x, z: s.place.z, r: size / 2, y0: s.place.y ?? 0, y1: (s.place.y ?? 0) + size });
      }
    }
    resting.set(world, parts);
  }
  return parts;
}

/** A part's lowest and highest points. */
export function heights(p: Part): [number, number] {
  if (isPost(p)) return [p.y0, p.y1];
  if (p.rx !== 0 || p.rz !== 0) {
    const b = bounds(p);
    return [b.min.y, b.max.y];
  }
  return [p.center.y - p.half.y, p.center.y + p.half.y];
}

/** How far a part reaches on the ground, along x and z. */
export function extent(p: Part): { min: { x: number; z: number }; max: { x: number; z: number } } {
  return isPost(p) ? { min: { x: p.x - p.r, z: p.z - p.r }, max: { x: p.x + p.r, z: p.z + p.r } } : bounds(p);
}

/** A box seen from above: its middle, half its width and depth, and its turn in radians. */
interface Flat {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
}

function flat(s: Solid): Flat {
  if (s.rx !== 0 || s.rz !== 0) {
    const b = bounds(s);
    return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, hx: (b.max.x - b.min.x) / 2, hz: (b.max.z - b.min.z) / 2, yaw: 0 };
  }
  return { x: s.center.x, z: s.center.z, hx: s.half.x, hz: s.half.z, yaw: s.ry ?? 0 };
}

/** Half the width of box `b` across the unit direction (`ux`, `uz`). */
function across(b: Flat, ux: number, uz: number): number {
  const c = Math.cos(b.yaw);
  const n = Math.sin(b.yaw);
  return b.hx * Math.abs(c * ux - n * uz) + b.hz * Math.abs(n * ux + c * uz);
}

/** How far apart two boxes are on the ground, by the axis that separates them best: below 0 as far as they overlap. */
function boxes(a: Flat, b: Flat): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let sep = -Infinity;
  for (const box of [a, b]) {
    const c = Math.cos(box.yaw);
    const n = Math.sin(box.yaw);
    // A box's own axes, as an object's turn places them (`placed`).
    for (const [ux, uz] of [
      [c, -n],
      [n, c],
    ] as const) {
      sep = Math.max(sep, Math.abs(dx * ux + dz * uz) - across(a, ux, uz) - across(b, ux, uz));
    }
  }
  return sep;
}

/** How far a post is from a box on the ground: below 0 as far as it is inside. */
function postBox(p: Post, b: Flat): number {
  const c = Math.cos(b.yaw);
  const n = Math.sin(b.yaw);
  const wx = p.x - b.x;
  const wz = p.z - b.z;
  const qx = Math.abs(wx * c - wz * n) - b.hx;
  const qz = Math.abs(wx * n + wz * c) - b.hz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - p.r;
}

/**
 * How far apart two parts are, on the ground: 0 touching, below 0 as far as they overlap, and
 * Infinity where their heights don't meet, as a roof over a head or the ground under feet.
 */
export function separation(a: Part, b: Part): number {
  const [a0, a1] = heights(a);
  const [b0, b1] = heights(b);
  if (a0 >= b1 - 0.01 || b0 >= a1 - 0.01) return Infinity;
  if (isPost(a) && isPost(b)) return Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
  if (isPost(a)) return postBox(a, flat(b as Solid));
  if (isPost(b)) return postBox(b, flat(a));
  return boxes(flat(a), flat(b));
}

/** How near a body of `parts` comes to `other`: the least separation of any of its parts. */
export function nearest(parts: readonly Part[], other: Part): number {
  let least = Infinity;
  for (const p of parts) least = Math.min(least, separation(p, other));
  return least;
}

/**
 * Whether a body moving from `now` to `next` would come within `gap` of something in `way`, nearer
 * than it already is. Moving away from something it touches, or along it, is never held up, so a
 * body that finds itself against something, as after a restore, can always move off.
 */
export function heldUp(now: readonly Part[], next: readonly Part[], way: readonly Part[], gap: number = BODY.gap): Part | null {
  for (const o of way) {
    const after = nearest(next, o);
    if (after < gap && after < nearest(now, o) - 1e-6) return o;
  }
  return null;
}

/**
 * What is in the way of a body with its feet at height `feet`, in `world` as play shows it: the
 * `bodies` given (Elli, other characters), the level's fixed figures, what can be carried wherever
 * it rests, and every solid shape and solid object, but the ground under it.
 */
export function inTheWay(module: LevelModule, world: WorldState, feet: number, bodies: readonly Part[]): Part[] {
  const solids = worldTerrain(module, world).solids.filter((s) => heights(s)[1] > feet + BODY.ground);
  return [...bodies, ...figureParts(module), ...restingParts(module, world), ...solids];
}
