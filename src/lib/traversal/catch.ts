// Catching a ledge or a branch: whether a jump has brought Elli's hands into reach of one, where she
// hangs, and where a pull-up would leave her. A catch needs a clear reach and room to hang, so nothing
// is caught through a wall. Whether she can pull up there is asked apart (`climbable`), as she asks to:
// it needs room to rise and to stand, and a safe place on top, so she can hang under a roof or below a
// hazard, and never climbs into one. Moving along what she holds is in ./shuffle.ts. Pure.
//
// The reaches here are the grown Elli's, `sized` where a rule runs for Elli (./body.ts): a child,
// she catches lower edges, and nearer ones.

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
export const END_MARGIN = 0.15;
/** How squarely she must face an edge's face to catch it: the cosine of the widest angle. */
const FACING = 0.4;
/** How far from the face she hangs, beyond her capsule. */
export const HANG_GAP = 0.04;
/** How far onto the top a pull-up takes her, beyond her capsule. */
export const CLIMB_IN = 0.22;

/** A catch: what she holds, where her feet hang, and where they stand once she pulls up. */
export interface Catch {
  /** The shape she holds. */
  shape: string;
  kind: "ledge" | "branch";
  hang: Vec3;
  /** The height her hands hold: a ledge's edge, or the top of a bough. */
  grip: number;
  top: Vec3;
  /** The way she faces while hanging. */
  facing: Flat;
  /**
   * How far ahead of her middle the edge she holds is, where it isn't against the face as she hangs
   * from a ledge: in a side view she stays on her lane and reaches across to an edge beside it. The
   * rules have her under a bough's middle, so the edge of its top on her side is behind her: below zero.
   */
  out?: number;
  /** How far across a bough's top is, from the edge she holds to the other. A ledge's goes on further than her hands reach. */
  deep?: number;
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
 * The catch a jump has brought into reach, the nearest if several, or null. In the side view Elli
 * stays on the lane: the edges facing along it count, and those beside it that face the camera.
 * `safe` says whether where she would hang is out of every hazard. `except` names a shape not to
 * catch, as the one she has just dropped from.
 */
export function findCatch(t: Terrain, who: Reacher, view: View, safe: SafeSpot, except: string | null = null): Catch | null {
  if (who.rising > paced(CATCH_RISE)) return null;
  let best: Catch | null = null;
  let bestDistance = Infinity;
  for (const g of t.grips) {
    if (g.shape === except) continue;
    const found = g.kind === "ledge" ? ledge(t, g, who, view) : branch(t, g, who, view);
    if (!found || !reached(t, found.c, who.feet) || !safe(found.c.hang)) continue;
    if (found.distance < bestDistance) {
      best = found.c;
      bestDistance = found.distance;
    }
  }
  return best;
}

/** Where her feet hang below a grip at `grip`: arms raised, or standing where the ground is that high. */
export function hangHeight(t: Terrain, at: Flat, grip: number): number {
  return Math.max(grip - sized(HANDS), groundBelow(t, at.x, at.z, grip - sized(0.3)) + 0.03);
}

const lowest = (who: Reacher) => sized(who.wet ? CATCH_LOW_IN_WATER : CATCH_LOW);

function ledge(t: Terrain, e: LedgeEdge, who: Reacher, view: View): { c: Catch; distance: number } | null {
  const h = e.y - who.feet.y;
  if (h < lowest(who) || h > sized(CATCH_HIGH)) return null;
  // In a side view, an edge that runs along the lane is beside her as she jumps, not ahead: she turns
  // to it. Only one that faces the camera, so the block it tops never stands between them.
  const beside = view === "side" && e.normal.z !== 0;
  if (beside && e.normal.z < 0) return null;
  const len = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
  const u = { x: (e.b.x - e.a.x) / len, z: (e.b.z - e.a.z) / len };
  const rel = { x: who.feet.x - e.a.x, z: who.feet.z - e.a.z };
  const out = dot(rel, e.normal);
  const r = body.radius;
  if (out < r - sized(0.12) || out > r + sized(CATCH_REACH)) return null;
  const along = dot(rel, u);
  const end = sized(END_MARGIN);
  if (along < end || along > len - end) return null;
  if (!beside && dot(who.toward, e.normal) > -FACING) return null;
  const grab = { x: e.a.x + u.x * along, z: e.a.z + u.z * along };
  const top = { x: grab.x - e.normal.x * (r + sized(CLIMB_IN)), y: e.y, z: grab.z - e.normal.z * (r + sized(CLIMB_IN)) };
  // Against the face; beside a lane, where she is on it, her hands reaching across.
  const off = beside ? out : r + HANG_GAP;
  const at = { x: grab.x + e.normal.x * off, z: grab.z + e.normal.z * off };
  const c: Catch = {
    shape: e.shape,
    kind: "ledge",
    hang: { x: at.x, y: hangHeight(t, at, e.y), z: at.z },
    grip: e.y,
    top,
    facing: { x: -e.normal.x, z: -e.normal.z },
    ...(beside && { out }),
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
  // Across the branch, the way she was going. In the side view, away from the camera where it runs
  // along the lane, as she faces a ledge there.
  const alongX = Math.abs(u.x) >= Math.abs(u.z);
  const facing = alongX ? { x: 0, z: view === "side" ? -1 : sign(who.toward.z) } : { x: sign(who.toward.x), z: 0 };
  // The edge of its top on the side she comes from, which her hands go over.
  const middle = alongX ? { x: at.x, z: b.a.z } : { x: b.a.x, z: at.z };
  const out = dot({ x: middle.x - at.x, z: middle.z - at.z }, facing) - b.across;
  const c: Catch = { shape: b.shape, kind: "branch", hang: { x: at.x, y: hangHeight(t, at, b.top), z: at.z }, grip: b.top, top: { x: at.x, y: b.top, z: at.z }, facing, out, deep: 2 * b.across };
  return { c, distance: distance + Math.abs(h - sized(HANDS)) };
}

/** How far over the edge of what she holds her hands lie, and how much room they need above it. */
const HANDS_OVER = { in: 0.12, high: 0.12 } as const;

/**
 * Whether she has room to hang from `c` where it has her: her body and her raised arms, up to what
 * she holds, and her hands over its edge, so nothing lies flat on top of it there. From a bough she
 * needs both the room under it, for her body, and the room at its side, where she is drawn with her
 * arms up to its top.
 */
export function hangsFree(t: Terrain, c: Catch): boolean {
  const own = new Set([c.shape]);
  const r = body.radius;
  const at = handsOn(c);
  const column = (p: Flat, up: number) => roomFor(t, { x: p.x - r, y: c.hang.y + 0.02, z: p.z - r }, { x: p.x + r, y: up, z: p.z + r }, own);
  if (c.kind === "branch") {
    const beside = { x: at.x - c.facing.x * (r + HANG_GAP), z: at.z - c.facing.z * (r + HANG_GAP) };
    if (!column(c.hang, c.hang.y + body.height) || !column(beside, c.grip - 0.02)) return false;
  } else if (!column(c.hang, c.grip - 0.02)) return false;
  const over = { x: at.x + c.facing.x * sized(HANDS_OVER.in), z: at.z + c.facing.z * sized(HANDS_OVER.in) };
  return roomFor(
    t,
    { x: Math.min(at.x, over.x) - 0.03, y: c.grip + 0.02, z: Math.min(at.z, over.z) - 0.03 },
    { x: Math.max(at.x, over.x) + 0.03, y: c.grip + sized(HANDS_OVER.high), z: Math.max(at.z, over.z) + 0.03 },
    own,
  );
}

/** Whether a catch is in her reach from `feet`: nothing solid between her and it, and room to hang there. */
function reached(t: Terrain, c: Catch, feet: Vec3): boolean {
  const own = new Set([c.shape]);
  // From her shoulders to her hands on the grip.
  const shoulders = { x: feet.x, y: feet.y + sized(1.4), z: feet.z };
  const hands = { x: c.hang.x, y: c.grip, z: c.hang.z };
  if (segmentBlocked(t, shoulders, hands, own)) return false;
  // Across to an edge beside her lane, over the gap between.
  if (c.out !== undefined && segmentBlocked(t, hands, handsOn(c), own)) return false;
  return hangsFree(t, c);
}

/**
 * Whether she can pull up from where she hangs: room to rise past the grip and to move in over it,
 * room to stand on top, a top that reaches under her, and one that is safe. Never in a side view from
 * an edge beside her lane: its top is off the lane.
 */
export function climbable(t: Terrain, c: Catch, safe: SafeSpot): boolean {
  if (c.kind === "ledge" && c.out !== undefined) return false;
  const own = new Set([c.shape]);
  const r = body.radius;
  const tall = body.height;
  // The block must reach under her once she is up.
  const shape = t.solids.find((s) => s.id === c.shape);
  if (c.kind === "ledge" && !(shape && onTop(shape, c.top.x, c.top.z, -r * 0.5))) return false;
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
 * Where her hands hold a catch: at the edge of its top on her side, a ledge's or a bough's, which they
 * lie over the way she faces. The figure's arms go there (../../world/Elli.tsx), so her hands are on
 * top of what she hangs from.
 */
export function handsOn(c: Catch): Vec3 {
  const out = c.out ?? body.radius + HANG_GAP;
  return { x: c.hang.x + c.facing.x * out, y: c.grip, z: c.hang.z + c.facing.z * out };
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
      if (found && reached(t, found.c, who.feet) && climbable(t, found.c, safe)) return true;
    }
  }
  return false;
}
