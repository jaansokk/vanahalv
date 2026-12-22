// What Elli can reach, which of the targets in reach Interact means, where she can set a carried
// thing down and where a short step after a press may take her. Everything is read from the level's
// solid geometry as it stands now: its shapes, hidden and faded ones too, since hiding or fading a
// shape leaves it solid, and its objects' boxes in their current state, place and turn. Pure, so it
// can be tested. See ./README.md.

import { body, sized, type Flat, type Vec3 } from "../traversal/body";
import { groundBelow, inside, roomFor, segmentBlocked, terrainOf, waterAt, type Solid, type Terrain } from "../traversal/terrain";
import type { LevelModule, ObjectDef, Place, Restriction, Spot, WorldState } from "./contract";
import { groundDistance, locationAt } from "./place";

const DEG = Math.PI / 180;

/**
 * The solid boxes of the level's objects as `world` has them: each box of an object whose state is
 * one of its `solidIn`, where the object stands and turned with it, as the physics has it. An object
 * carried, gone or hidden in its state has none. Each box's id is its object's id, `#` and its
 * index, as `wicket#0`: see `ownerOf`. With `shown`, every box on show, solid or not, as for what
 * hides Elli from the camera (./occlusion.ts).
 */
export function objectSolids(module: LevelModule, world: WorldState, shown = false): Solid[] {
  const solids: Solid[] = [];
  for (const o of module.objects ?? []) {
    const s = world.objects[o.id];
    if (!s || typeof s.place !== "object" || !o.boxes || (!shown && !o.solidIn?.includes(s.state)) || o.hiddenIn?.includes(s.state)) continue;
    const place = s.place;
    const yaw = s.yaw * DEG;
    const c = Math.cos(yaw);
    const n = Math.sin(yaw);
    for (const [i, b] of o.boxes.entries()) {
      const [bx, by, bz] = b.at;
      solids.push({
        id: `${o.id}#${i}`,
        center: { x: place.x + bx * c + bz * n, y: (place.y ?? 0) + by, z: place.z - bx * n + bz * c },
        half: { x: b.size[0] / 2, y: b.size[1] / 2, z: b.size[2] / 2 },
        rx: 0,
        rz: 0,
        ry: yaw,
      });
    }
  }
  return solids;
}

/** The shape or object a solid belongs to: a shape's own id, or the object whose box it is. */
export function ownerOf(id: string): string {
  const mark = id.indexOf("#");
  return mark < 0 ? id : id.slice(0, mark);
}

/** The solids a line to `point` passes freely: those `owners` own, and each box the point lies in. */
function passable(terrain: Terrain, point: Vec3, owners: ReadonlySet<string>): Set<string> {
  const skip = new Set<string>();
  for (const s of terrain.solids) if (owners.has(ownerOf(s.id)) || inside(s, point)) skip.add(s.id);
  return skip;
}

const worlds = new WeakMap<WorldState, Terrain>();

/**
 * The level's terrain with its objects' solid boxes as `world` has them: one geometry for what Elli
 * can reach, where she may step and where a thing may be set down. Read once per world, which a
 * playthrough replaces whenever it changes. A catch or a climb can ask it the same questions.
 */
export function worldTerrain(module: LevelModule, world: WorldState): Terrain {
  let t = worlds.get(world);
  if (!t) {
    const base = terrainOf(module);
    const objects = objectSolids(module, world);
    t = objects.length === 0 ? base : { ...base, solids: [...base.solids, ...objects] };
    worlds.set(world, t);
  }
  return t;
}

// Her shoulders, her arm and how high and low she reaches are the grown Elli's here, `sized` where a
// rule runs for the figure in play (../traversal/body.ts). A target's own measures stay.

/** How high above her feet her reach starts: her shoulders. */
export const SHOULDERS = 1.3;
/** How far above a target's spot she reaches for it: the target's own, whoever reaches. */
export const REACH_LIFT = 0.3;
/** The highest and the lowest she reaches, above and below her feet. */
export const REACH_HIGH = 2.2;
export const REACH_LOW = -1.0;
/** How far from her a target can be, on the ground, for her hands to reach it without a step. */
export const ARM = 0.7;

/** The point she reaches for at `place`. */
export function reachPoint(place: Spot): Vec3 {
  return { x: place.x, y: (place.y ?? 0) + REACH_LIFT, z: place.z };
}

/**
 * How far from a target the figure in play may stand for an interaction whose `reach` is written for
 * the grown Elli, as every level's is. Her arm's part of it, `ARM` at most, is hers and goes with her
 * size. What lies beyond her arm is the target's own, as the water between a jetty and a ferryman,
 * and stays. So a child stands nearer by what her arm is shorter, and no more.
 */
export function reachOf(reach: number): number {
  const arm = Math.min(reach, ARM);
  return reach - (arm - sized(arm));
}

/**
 * Whether Elli, her feet at `feet`, can reach `point`: it is within her reach above and below, and
 * nothing solid stands between her shoulders and it. The solids of the shapes and objects named in
 * `except`, as the target's own boxes, and any one box the point lies in, as the post a hook is on,
 * don't count. Another box of the same object still does.
 */
export function clearReach(terrain: Terrain, feet: Vec3, point: Vec3, except: ReadonlySet<string> = new Set()): boolean {
  const rise = point.y - feet.y;
  if (rise > sized(REACH_HIGH) || rise < sized(REACH_LOW)) return false;
  return !segmentBlocked(terrain, { x: feet.x, y: feet.y + sized(SHOULDERS), z: feet.z }, point, passable(terrain, point, except));
}

/**
 * How much nearer a target in front of Elli counts than one behind her, in metres: enough that,
 * between two in reach, turning to one chooses it.
 */
export const FACING_WEIGHT = 1;
/**
 * How much nearer another target must count before the one offered gives way, in metres: enough to
 * hold still between two, not so much that turning to the other doesn't choose it.
 */
export const KEEP_MARGIN = 0.1;
/** How squarely she must face a consequential target for it to be offered, in degrees. */
export const FACE_CONE = 50;

/** A target in reach, for `choose`. */
export interface Candidate {
  id: string;
  place: Spot;
  consequential?: boolean;
}

/** The cosine of the angle between the way Elli faces and the way to `to`: 1 dead ahead, or when she faces no way. */
function facingCos(at: Spot, to: Spot, facing: Flat | null): number {
  const d = groundDistance(at, to);
  if (!facing || d < 0.05) return 1;
  return (facing.x * (to.x - at.x) + facing.z * (to.z - at.z)) / d;
}

/**
 * The target Interact means, of `candidates`, all in reach: the nearest, one in front of Elli
 * counting nearer than one behind her, by up to `FACING_WEIGHT`. The one offered now, `current`,
 * stays until another is nearer by `KEEP_MARGIN`, so two targets side by side don't flicker. A
 * consequential target, which gives away or spends what she carries or leaves the level, is offered
 * only while she faces it, within `FACE_CONE`, so the player turns to it on purpose: beside another
 * target, or beside putting down what she carries, it never wins by being a step nearer.
 */
export function choose<T extends Candidate>(candidates: readonly T[], at: Spot, facing: Flat | null, current: string | null = null): T | null {
  const cone = Math.cos(FACE_CONE * DEG);
  const open = candidates.filter((c) => !c.consequential || facingCos(at, c.place, facing) >= cone);
  const score = (c: T) => groundDistance(at, c.place) + (FACING_WEIGHT * (1 - facingCos(at, c.place, facing))) / 2;
  let best: T | null = null;
  let bestScore = Infinity;
  for (const c of open) {
    const s = score(c);
    if (s < bestScore) {
      best = c;
      bestScore = s;
    }
  }
  const kept = current === null ? undefined : open.find((c) => c.id === current);
  return kept && score(kept) <= bestScore + KEEP_MARGIN ? kept : best;
}

/**
 * How far ahead of her feet Elli sets a thing down, which is her arms' and `sized`, and how far apart
 * from another she sets it, which is the things' own and stays.
 */
export const PUT_AHEAD = 0.6;
export const PUT_APART = 0.5;
/** How far above or below her feet the ground may be where she sets a thing down: `sized`, as she bends and reaches. */
export const PUT_STEP = 0.35;

/** How far an object reaches from its spot on the ground, and how tall it is. */
export function footprint(o: ObjectDef): { radius: number; height: number } {
  if (!o.boxes) {
    const size = o.size ?? 0.4;
    return { radius: size / 2, height: size };
  }
  let radius = 0;
  let height = 0;
  for (const b of o.boxes) {
    radius = Math.max(radius, Math.hypot(Math.abs(b.at[0]) + b.size[0] / 2, Math.abs(b.at[2]) + b.size[2] / 2));
    height = Math.max(height, b.at[1] + b.size[1] / 2);
  }
  return { radius, height };
}

/** Whether a spot is safe to stand on or set something on, such as out of every active hazard. */
export type Safe = (feet: Vec3) => boolean;

/**
 * Where Elli, her feet at `feet`, would set `object` down: a little ahead of her if she faces a way
 * and there is room, or else where she stands. Never in water, on a hazard, over an edge or onto a
 * step, inside something solid, outside every location, out of her reach, or on top of another
 * carryable thing, so whatever she puts down she can pick up again. A thing that is solid as it is
 * goes only where it clears her body. Null where there is no such spot, as while she swims: she keeps
 * it in hand.
 */
export function spotFor(module: LevelModule, world: WorldState, feet: Vec3, facing: Flat | null, object: ObjectDef, safe: Safe): Place | null {
  const terrain = worldTerrain(module, world);
  const { radius, height } = footprint(object);
  const state = world.objects[object.id]?.state;
  const solid = state !== undefined && object.boxes !== undefined && object.solidIn?.includes(state) === true && object.hiddenIn?.includes(state) !== true;
  const ahead = sized(PUT_AHEAD);
  const spots = facing ? [{ x: feet.x + facing.x * ahead, z: feet.z + facing.z * ahead }, feet] : [feet];
  for (const p of spots) {
    const location = locationAt(module.locations, p);
    if (location === null) continue;
    if (solid && Math.hypot(p.x - feet.x, p.z - feet.z) < radius + body.radius + 0.05) continue;
    const ground = groundBelow(terrain, p.x, p.z, feet.y + 0.5);
    if (!Number.isFinite(ground) || Math.abs(ground - feet.y) > sized(PUT_STEP)) continue;
    const base = { x: p.x, y: ground, z: p.z };
    if (waterAt(terrain, { ...base, y: ground + 0.02 }) || !safe(base)) continue;
    if (!roomFor(terrain, { x: p.x - radius, y: ground + 0.02, z: p.z - radius }, { x: p.x + radius, y: ground + Math.max(height, 0.1), z: p.z + radius })) continue;
    const crowded = (module.objects ?? []).some((o) => {
      const at = world.objects[o.id]?.place;
      return o.carry && o.id !== object.id && typeof at === "object" && groundDistance(at, p) < PUT_APART;
    });
    if (crowded) continue;
    if (p !== feet && !clearReach(terrain, feet, reachPoint(base))) continue;
    return Math.abs(ground) < 0.005 ? { location, x: p.x, z: p.z } : { location, x: p.x, z: p.z, y: ground };
  }
  return null;
}

/**
 * The longest step Elli takes towards a target after a press. It covers what a reach leaves beyond
 * her arm, which is the target's and not hers (`reachOf`), so it stays whatever her size.
 */
export const STEP_MAX = 0.6;
/** How far above or below her feet the ground along a step may be: `sized`, as her stride is. */
const STEP_RISE = 0.2;
/** How finely a step is checked along its way. */
const STEP_SAMPLE = 0.02;

/**
 * Where a short step after a press takes Elli towards `target`, her feet at `feet`, or null if she
 * reaches it from where she stands or the step isn't safe: never through anything solid, into water
 * she isn't already in, onto a hazard, over an edge or a step, or out of every location. In a side
 * view she steps along the lane only (`alongX`). The physics still keeps her out of anything solid.
 */
export function stepToward(module: LevelModule, terrain: Terrain, feet: Vec3, target: Spot, safe: Safe, alongX = false): Flat | null {
  const dx = target.x - feet.x;
  const dz = alongX ? 0 : target.z - feet.z;
  const d = Math.hypot(dx, dz);
  const arm = sized(ARM);
  if (d <= arm) return null;
  const travel = Math.min(STEP_MAX, d - arm + 0.05);
  const dir = { x: dx / d, z: dz / d };
  const wet = waterAt(terrain, feet) !== null;
  const rise = sized(STEP_RISE);
  const r = body.radius;
  // Every 2 cm of the way, and where it ends, as her feet will pass each.
  const samples = Math.ceil(travel / STEP_SAMPLE);
  for (let i = 1; i <= samples; i++) {
    const k = (travel * i) / samples;
    const p = { x: feet.x + dir.x * k, z: feet.z + dir.z * k };
    if (locationAt(module.locations, p) === null) return null;
    const ground = groundBelow(terrain, p.x, p.z, feet.y + rise);
    if (!Number.isFinite(ground) || Math.abs(ground - feet.y) > rise) return null;
    const base = { x: p.x, y: ground, z: p.z };
    if ((!wet && waterAt(terrain, { ...base, y: ground + 0.02 })) || !safe(base)) return null;
    if (!roomFor(terrain, { x: p.x - r, y: ground + 0.05, z: p.z - r }, { x: p.x + r, y: ground + body.height, z: p.z + r })) return null;
  }
  return { x: feet.x + dir.x * travel, z: feet.z + dir.z * travel };
}

/** How high above her feet she looks from: the grown Elli's eyes, `sized` where she looks. */
export const EYES = 1.55;

/**
 * Whether Elli, her feet at `feet`, sees `point`, with nothing solid between her eyes and it but the
 * solids in `except` or one the point lies in: a glance at something out of reach goes only to what
 * she can see.
 */
export function inSight(terrain: Terrain, feet: Vec3, point: Vec3, except: ReadonlySet<string> = new Set()): boolean {
  return !segmentBlocked(terrain, { x: feet.x, y: feet.y + sized(EYES), z: feet.z }, point, passable(terrain, point, except));
}

const NOTHING: ReadonlySet<Restriction> = new Set();
const ruledOut = new WeakMap<WorldState, ReadonlySet<Restriction>>();

/** What the object Elli carries in `world` rules out, such as a dive for a lamp: nothing with empty hands. */
export function preventsOf(module: LevelModule, world: WorldState): ReadonlySet<Restriction> {
  if (world.carrying === null) return NOTHING;
  let set = ruledOut.get(world);
  if (!set) {
    const prevents = module.objects?.find((o) => o.id === world.carrying)?.prevents ?? [];
    set = prevents.length ? new Set(prevents) : NOTHING;
    ruledOut.set(world, set);
  }
  return set;
}
