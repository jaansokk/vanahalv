// Catching a ledge or a branch: whether a jump has brought Elli's hands into reach of one, where she
// hangs, and where a pull-up leaves her. A catch needs a clear reach, room to hang and climb, and a
// safe place on top, so nothing is caught through a wall, into a ceiling or onto a hazard. Pure.
//
// The reaches here are the grown Elli's, `sized` where a rule runs for the figure in play
// (./body.ts): a child catches lower edges, and nearer ones.

import type { View } from "../controls";
import { body, paced, sized, type Flat, type Vec3 } from "./body";
import { groundBelow, onTop, roomFor, segmentBlocked, type Branch, type LedgeEdge, type Terrain } from "./terrain";

/** How high Elli's raised hands reach above her feet. */
export const HANDS = 2.0;
/** The lowest a caught edge can be above her feet. Lower, she would rather land on top. */
export const CATCH_LOW = 1.2;
/** The lowest from the water, where she can't jump high: a bank's edge at the surface. */
export const CATCH_LOW_IN_WATER = 0.4;
/** The highest a caught edge can be above her feet: her hands' reach and a little. */
export const CATCH_HIGH = 2.1;
/** How far her hands reach out beyond her body to an edge. */
export const CATCH_REACH = 0.45;
/** How far she can be from a branch's axis, across it, to catch it. */
export const BRANCH_REACH = 0.6;
/** She catches only once rising slower than this, near the top of a jump or falling. */
export const CATCH_RISE = 1.5;
/** How far from either end of an edge she can catch it. */
const END_MARGIN = 0.15;
/** How squarely she must face an edge's face to catch it: the cosine of the widest angle. */
const FACING = 0.4;
/** How far from the face she hangs, beyond her capsule. */
const HANG_GAP = 0.04;
/** How far onto the top a pull-up takes her, beyond her capsule. */
const CLIMB_IN = 0.22;

/** A catch: what she holds, where her feet hang, and where they stand once she pulls up. */
export interface Catch {
  /** The shape she holds. */
  shape: string;
  kind: "ledge" | "branch";
  hang: Vec3;
  /** The height her hands hold. */
  grip: number;
  top: Vec3;
  /** The way she faces while hanging. */
  facing: Flat;
}

/** What a catch reads of Elli: her feet, the way she faces or moves, and how fast she rises. */
export interface Reacher {
  feet: Vec3;
  /** The way she moves or faces, a unit direction on the ground, or zero. */
  toward: Flat;
  rising: number;
  /** Whether her feet are in water, where lower edges can be caught. */
  wet?: boolean;
}

/** Whether a spot is safe to pull up onto, such as out of every hazard. */
export type SafeSpot = (feet: Vec3) => boolean;

const dot = (a: Flat, b: Flat) => a.x * b.x + a.z * b.z;
const sign = (v: number) => (v < 0 ? -1 : 1);

/**
 * The catch a jump has brought into reach, the nearest if several, or null. In the side view only
 * the edges facing along the lane count, and Elli stays on it. `except` names a shape not to catch,
 * as the one she has just dropped from.
 */
export function findCatch(t: Terrain, who: Reacher, view: View, safe: SafeSpot, except: string | null = null): Catch | null {
  if (who.rising > paced(CATCH_RISE)) return null;
  let best: Catch | null = null;
  let bestDistance = Infinity;
  for (const g of t.grips) {
    if (g.shape === except) continue;
    const found = g.kind === "ledge" ? ledge(t, g, who, view) : branch(t, g, who, view);
    if (!found || !clear(t, found.c, who.feet, safe)) continue;
    if (found.distance < bestDistance) {
      best = found.c;
      bestDistance = found.distance;
    }
  }
  return best;
}

/** Where her feet hang below a grip at `grip`: arms raised, or standing where the ground is that high. */
function hangHeight(t: Terrain, at: Flat, grip: number): number {
  return Math.max(grip - sized(HANDS), groundBelow(t, at.x, at.z, grip - sized(0.3)) + 0.03);
}

const lowest = (who: Reacher) => sized(who.wet ? CATCH_LOW_IN_WATER : CATCH_LOW);

function ledge(t: Terrain, e: LedgeEdge, who: Reacher, view: View): { c: Catch; distance: number } | null {
  const h = e.y - who.feet.y;
  if (h < lowest(who) || h > sized(CATCH_HIGH)) return null;
  if (view === "side" && e.normal.z !== 0) return null;
  const len = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
  const u = { x: (e.b.x - e.a.x) / len, z: (e.b.z - e.a.z) / len };
  const rel = { x: who.feet.x - e.a.x, z: who.feet.z - e.a.z };
  const out = dot(rel, e.normal);
  const r = body.radius;
  if (out < r - sized(0.12) || out > r + sized(CATCH_REACH)) return null;
  const along = dot(rel, u);
  const end = sized(END_MARGIN);
  if (along < end || along > len - end) return null;
  if (dot(who.toward, e.normal) > -FACING) return null;
  const grab = { x: e.a.x + u.x * along, z: e.a.z + u.z * along };
  const shape = t.solids.find((s) => s.id === e.shape)!;
  const top = { x: grab.x - e.normal.x * (r + sized(CLIMB_IN)), y: e.y, z: grab.z - e.normal.z * (r + sized(CLIMB_IN)) };
  // Room to stand on top: the block must reach under her once she is up.
  if (!onTop(shape, top.x, top.z, -r * 0.5)) return null;
  const at = { x: grab.x + e.normal.x * (r + HANG_GAP), z: grab.z + e.normal.z * (r + HANG_GAP) };
  const c: Catch = {
    shape: e.shape,
    kind: "ledge",
    hang: { x: at.x, y: hangHeight(t, at, e.y), z: at.z },
    grip: e.y,
    top,
    facing: { x: -e.normal.x, z: -e.normal.z },
  };
  return { c, distance: Math.abs(out - r) + Math.abs(h - sized(HANDS)) };
}

function branch(t: Terrain, b: Branch, who: Reacher, view: View): { c: Catch; distance: number } | null {
  const h = b.y - who.feet.y;
  if (h < lowest(who) || h > sized(CATCH_HIGH)) return null;
  const len = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z);
  const end = sized(END_MARGIN);
  if (len < 2 * end) return null;
  const u = { x: (b.b.x - b.a.x) / len, z: (b.b.z - b.a.z) / len };
  const rel = { x: who.feet.x - b.a.x, z: who.feet.z - b.a.z };
  const along = Math.min(len - end, Math.max(end, dot(rel, u)));
  let at = { x: b.a.x + u.x * along, z: b.a.z + u.z * along };
  if (view === "side") {
    // She stays on the lane, so the branch must cross it.
    if (Math.abs(at.z - who.feet.z) > b.across) return null;
    at = { x: at.x, z: who.feet.z };
  }
  const distance = Math.hypot(who.feet.x - at.x, who.feet.z - at.z);
  if (distance > sized(BRANCH_REACH)) return null;
  // Across the branch, the way she was going; along the lane in the side view.
  const alongX = Math.abs(u.x) >= Math.abs(u.z);
  const facing = view === "side" ? { x: sign(who.toward.x), z: 0 } : alongX ? { x: 0, z: sign(who.toward.z) } : { x: sign(who.toward.x), z: 0 };
  const c: Catch = { shape: b.shape, kind: "branch", hang: { x: at.x, y: hangHeight(t, at, b.y), z: at.z }, grip: b.y, top: { x: at.x, y: b.top, z: at.z }, facing };
  return { c, distance: distance + Math.abs(h - sized(HANDS)) };
}

/**
 * Whether a catch is clear: her reach doesn't pass through another solid, she has room to hang, to
 * rise past the grip and to move in over it, there is room to stand on top, and the top is safe.
 */
function clear(t: Terrain, c: Catch, feet: Vec3, safe: SafeSpot): boolean {
  const own = new Set([c.shape]);
  // From her shoulders to her hands on the grip.
  const shoulders = { x: feet.x, y: feet.y + sized(1.4), z: feet.z };
  const hands = { x: c.hang.x, y: c.grip, z: c.hang.z };
  if (segmentBlocked(t, shoulders, hands, own)) return false;
  const r = body.radius;
  const tall = body.height;
  const column = roomFor(t, { x: c.hang.x - r, y: c.hang.y + 0.02, z: c.hang.z - r }, { x: c.hang.x + r, y: c.top.y + tall, z: c.hang.z + r }, own);
  const standing = roomFor(t, { x: c.top.x - r, y: c.top.y + 0.02, z: c.top.z - r }, { x: c.top.x + r, y: c.top.y + tall, z: c.top.z + r }, own);
  // The way in over the edge, from above where she hangs to where she stands.
  const over = roomFor(
    t,
    { x: Math.min(c.hang.x, c.top.x) - r, y: c.top.y + 0.02, z: Math.min(c.hang.z, c.top.z) - r },
    { x: Math.max(c.hang.x, c.top.x) + r, y: c.top.y + tall, z: Math.max(c.hang.z, c.top.z) + r },
    own,
  );
  return column && standing && over && safe(c.top);
}

/**
 * Where her hands hold a catch: on a ledge's edge, at its top, where her fingers go `over` it the way
 * she faces, or round a bough from underneath, where `over` is null. The figure's arms go there
 * (../../world/Elli.tsx), so her hands sit on what she hangs from and not under it.
 */
export function handsOn(c: Catch): { at: Vec3; over: Flat | null } {
  if (c.kind === "branch") return { at: { x: c.hang.x, y: 2 * c.grip - c.top.y, z: c.hang.z }, over: null };
  const out = body.radius + HANG_GAP;
  return { at: { x: c.hang.x + c.facing.x * out, y: c.grip, z: c.hang.z + c.facing.z * out }, over: c.facing };
}

/** How near a bank she swims, beyond where a hop catches its edge, for it to count as a way out: about a stroke. `sized`. */
export const BANK_NEAR = 1;

/**
 * Whether a hop from where she swims, her feet at `feet`, would bring an edge or a bough into her
 * hands, here or a stroke nearer it: the same catch a jump makes (`findCatch`), asked at the grip,
 * from where she floats up to `rise` metres higher, as a hop lifts her. For the controls' hint, which
 * says how to climb out only where she can.
 */
export function climbsOut(t: Terrain, feet: Vec3, rise: number, view: View, safe: SafeSpot): boolean {
  const r = body.radius;
  const near = sized(BANK_NEAR);
  for (const g of t.grips) {
    let at: Flat;
    let toward: Flat;
    if (g.kind === "ledge") {
      const out = dot({ x: feet.x - g.a.x, z: feet.z - g.a.z }, g.normal);
      const reach = r + sized(CATCH_REACH);
      if (out < 0 || out > reach + near) continue;
      // Up against it, if she isn't yet: the stroke that brings her there.
      const back = Math.max(0, out - (reach - 0.01));
      at = { x: feet.x - g.normal.x * back, z: feet.z - g.normal.z * back };
      toward = { x: -g.normal.x, z: -g.normal.z };
    } else {
      const len = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z);
      const u = { x: (g.b.x - g.a.x) / len, z: (g.b.z - g.a.z) / len };
      const along = Math.min(len, Math.max(0, dot({ x: feet.x - g.a.x, z: feet.z - g.a.z }, u)));
      const on = { x: g.a.x + u.x * along, z: g.a.z + u.z * along };
      if (Math.hypot(feet.x - on.x, feet.z - on.z) > sized(BRANCH_REACH) + near) continue;
      at = view === "side" ? { x: on.x, z: feet.z } : on;
      toward = { x: 1, z: 0 };
    }
    for (const lift of [0, rise / 2, rise]) {
      const who: Reacher = { feet: { x: at.x, y: feet.y + lift, z: at.z }, toward, rising: 0, wet: true };
      const found = g.kind === "ledge" ? ledge(t, g, who, view) : branch(t, g, who, view);
      if (found && clear(t, found.c, who.feet, safe)) return true;
    }
  }
  return false;
}
