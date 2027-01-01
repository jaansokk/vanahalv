// What Elli can reach, which of the targets in reach Interact means, where she can set a carried
// thing down and where a short step after a press may take her. Everything is read from the level's
// solid geometry as it stands now: its shapes, hidden and faded ones too, since hiding or fading a
// shape leaves it solid, and its objects' boxes in their current state, place and turn. Pure, so it
// can be tested. See ./README.md.

import { body, sized, type Flat, type Vec3 } from "../traversal/body";
import { groundBelow, inside, roomFor, segmentBlocked, terrainOf, waterAt, type Solid, type Terrain } from "../traversal/terrain";
import type { Id, LevelModule, ObjectBox, ObjectDef, Place, Restriction, Spot, WorldState } from "./contract";
import type { CarriedThing } from "./gesture";
import { DEFAULT_REACH, groundDistance, locationAt } from "./place";
import { bandOf, shotAt } from "./turns";

const DEG = Math.PI / 180;

/** The state `object` shows for `state`: that one, or for one its asset hasn't, the asset's first (./contract.ts `states`). */
function shownAs(object: ObjectDef, state: string): string {
  return object.states?.length && !object.states.includes(state) ? object.states[0]! : state;
}

/** The boxes `object` has in `state`: those there in every state, and those there in this one. */
export function boxesIn(object: ObjectDef, state: string): readonly ObjectBox[] {
  const shown = shownAs(object, state);
  return (object.boxes ?? []).filter((b) => !b.in || b.in.includes(shown));
}

/** Whether `object` blocks in `state`, as a shut door does: solid, and not hidden. It blocks as it is drawn. */
export function blocksIn(object: ObjectDef, state: string): boolean {
  if (object.hiddenIn?.includes(state)) return false;
  return object.solidIn?.includes(state) === true || object.solidIn?.includes(shownAs(object, state)) === true;
}

/**
 * The solid boxes of the level's objects as `world` has them: each box of an object whose state is
 * one of its `solidIn`, where the object stands and turned with it, as the physics has it. An object
 * carried, gone or hidden in its state has none. Each box's id is its object's id, `#` and its
 * index, as `wicket#0`: see `ownerOf`. With `shown`, every box that is drawn, solid or not, as for
 * what hides Elli from the camera (./occlusion.ts): not a made asset's, which are its body and not
 * what is drawn (../made/cover.ts).
 */
export function objectSolids(module: LevelModule, world: WorldState, shown = false): Solid[] {
  const solids: Solid[] = [];
  for (const o of module.objects ?? []) {
    const s = world.objects[o.id];
    if (!s || typeof s.place !== "object" || !o.boxes || (shown ? o.asset !== undefined || o.undrawn : !blocksIn(o, s.state)) || o.hiddenIn?.includes(s.state)) continue;
    const place = s.place;
    const yaw = s.yaw * DEG;
    const c = Math.cos(yaw);
    const n = Math.sin(yaw);
    const state = shownAs(o, s.state);
    for (const [i, b] of o.boxes.entries()) {
      if (b.in && !b.in.includes(state)) continue;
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
// rule runs for Elli (../traversal/body.ts). A target's own measures stay.

/** How high above her feet her reach starts: her shoulders. */
export const SHOULDERS = 1.3;
/** How far above a target's spot she reaches for it: the target's own, whoever reaches. */
export const REACH_LIFT = 0.3;
/** The highest and the lowest she reaches, above and below her feet. */
export const REACH_HIGH = 2.2;
export const REACH_LOW = -1.0;
/** How far from her a target can be, on the ground, for her hands to reach it without a step. */
export const ARM = 0.7;

/**
 * How Elli, smaller than the grown Elli, makes an effort for what is a little above her reach: she
 * rises on her toes and stretches. Trial values, the grown Elli's lengths, `sized` for her: `heels`
 * is how far her heels, and so her body, rise, and `stretch` what a full stretch of her shoulder
 * and side adds. For her that is 0.07 m and 0.05 m, 0.12 m in all: a foot 0.18 m long lifts
 * her ankle about 0.07 m on the ball of it, and her shoulder gives the rest. So she reaches 1.65 m
 * above her feet on her toes, for 1.52 m flat-footed. `least` is the least share of the way up she
 * is drawn once she needs her toes at all, so that it shows; her reach doesn't follow it. A body the
 * grown Elli's size gets nothing from its toes: levels are fitted to Elli's reach (./README.md).
 */
export const TIPTOE = { heels: 0.1, stretch: 0.075, least: 0.6 } as const;

/** How much higher she reaches on her toes than flat-footed: nothing for a body the grown Elli's size. */
export function tiptoeGain(): number {
  return body.scale < 1 ? sized(TIPTOE.heels + TIPTOE.stretch) : 0;
}

/** The point she reaches for at `place`. */
export function reachPoint(place: Spot): Vec3 {
  return { x: place.x, y: (place.y ?? 0) + REACH_LIFT, z: place.z };
}

/**
 * How far from a target she may stand for an interaction whose `reach` is written for the grown
 * Elli, as every level's is. Her arm's part of it, `ARM` at most, is hers and goes with her
 * size. What lies beyond her arm is the target's own, as the water between a jetty and a ferryman,
 * and stays. So Elli stands nearer by what her arm is shorter, and no more.
 */
export function reachOf(reach: number): number {
  const arm = Math.min(reach, ARM);
  return reach - (arm - sized(arm));
}

/**
 * Whether Elli, her feet at `feet`, can reach `point`: it is within her reach above and below, and
 * nothing solid stands between her shoulders and it. The solids of the shapes and objects named in
 * `except`, as the target's own boxes, and any one box the point lies in, as the post a hook is on,
 * don't count. Another box of the same object still does. With `toes`, as while she stands on the
 * ground, she may rise on her toes for it (`TIPTOE`), and her shoulders rise with her heels.
 */
export function clearReach(terrain: Terrain, feet: Vec3, point: Vec3, except: ReadonlySet<string> = new Set(), toes = false): boolean {
  const rise = point.y - feet.y;
  const flat = sized(REACH_HIGH);
  const gain = toes ? tiptoeGain() : 0;
  if (rise > flat + gain || rise < sized(REACH_LOW)) return false;
  // On her toes only for what is above her flat-footed reach.
  const lifted = rise > flat ? Math.min(sized(TIPTOE.heels), rise - flat) : 0;
  return !segmentBlocked(terrain, { x: feet.x, y: feet.y + sized(SHOULDERS) + lifted, z: feet.z }, point, passable(terrain, point, except));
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
/** How far from her body a thing that is solid as it is must come to rest, beyond her own radius and its reach. */
export const PUT_CLEAR = 0.05;
/** How much further than that she sets it, so that it is clear by more than a rounding. */
const PUT_SPARE = 0.01;
/** How far above or below her feet the ground may be where she sets a thing down: `sized`, as she bends and reaches. */
export const PUT_STEP = 0.35;
/**
 * How high above her feet Elli, smaller than the grown Elli, sets a thing down, lifting it there: up
 * to her chest, the grown Elli's 1.15 m, `sized`, so 0.8 m for her. A trial value. A body the grown
 * Elli's size is still held to `PUT_STEP`, as the rules' tests in her numbers were written for.
 */
export const PUT_CHEST = 1.15;

/** The highest above her feet she sets a thing down. */
export function putHigh(): number {
  return body.scale < 1 ? sized(PUT_CHEST) : sized(PUT_STEP);
}

/**
 * The boxes an object has in `state`, so that a coat is as big as it is folded and not as it hangs.
 * All of them where the state isn't named, or has none of its own.
 */
function boxesAs(o: ObjectDef, state: string | undefined): readonly ObjectBox[] {
  const all = o.boxes ?? [];
  const own = state === undefined ? all : boxesIn(o, state);
  return own.length > 0 ? own : all;
}

/**
 * What her hold reads of an object she carries, as it is in `state` (./gesture.ts `holdOf`): how tall
 * it is, and how far it reaches ahead of its middle and to each side. A model is taken as its `size`
 * every way, which is its largest.
 */
export function carriedOf(o: ObjectDef, state?: string): CarriedThing {
  if (!o.boxes) {
    const size = o.size ?? 0.4;
    return { height: size, depth: size / 2, width: size / 2, ...(o.haft ? { haft: o.haft } : {}) };
  }
  let height = 0;
  let depth = 0;
  let width = 0;
  for (const b of boxesAs(o, state)) {
    height = Math.max(height, b.at[1] + b.size[1] / 2);
    depth = Math.max(depth, Math.abs(b.at[2]) + b.size[2] / 2);
    width = Math.max(width, Math.abs(b.at[0]) + b.size[0] / 2);
  }
  return { height, depth, width, ...(o.hands ? { hands: o.hands } : {}), ...(o.haft ? { haft: o.haft } : {}) };
}

/** Whether `object` is solid, and seen, in `state`: a thing she can't stand in. */
function solidAs(object: ObjectDef, state: string | undefined): boolean {
  return state !== undefined && object.boxes !== undefined && blocksIn(object, state);
}

/** How far from her middle a solid `object`'s middle must be for it to clear her body. */
function clearanceOf(object: ObjectDef, state: string | undefined): number {
  return footprint(object, state).radius + body.radius + PUT_CLEAR;
}

/**
 * Whether she can pick `object` up as it is in `state`: whatever she could put down
 * again and take from there. A thing that is solid goes down clear of her body, however far ahead
 * that is, so one so wide that its middle would then lie beyond her reach is not hers to take. For
 * Elli that is a thing reaching 0.72 m from its middle, and for a body the grown Elli's size 0.85 m.
 */
export function liftable(object: ObjectDef, state: string | undefined): boolean {
  return !solidAs(object, state) || clearanceOf(object, state) + PUT_SPARE <= reachOf(DEFAULT_REACH);
}

/** How far an object reaches from its spot on the ground as it is in `state`, and how tall it is. */
export function footprint(o: ObjectDef, state?: string): { radius: number; height: number } {
  if (!o.boxes) {
    const size = o.size ?? 0.4;
    return { radius: size / 2, height: size };
  }
  let radius = 0;
  let height = 0;
  for (const b of boxesAs(o, state)) {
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
 * step higher than she lifts it (`putHigh`), inside something solid, outside every location, out of
 * her reach, or on top of another carryable thing or a book, so whatever she puts down she can pick up
 * again, and read what lies beside it. By a book that leaves no such room, she sets it down on her
 * other side, since she needs her hands for the book and must be able to free them there.
 * A thing that is solid as it is goes only where it clears her body, as far ahead as that takes,
 * whatever her size, so she can put down any solid thing she can pick up. Null where there is no
 * such spot, as while she wades: she keeps it in hand.
 */
export function spotFor(module: LevelModule, world: WorldState, feet: Vec3, facing: Flat | null, object: ObjectDef, safe: Safe): Place | null {
  const terrain = worldTerrain(module, world);
  const state = world.objects[object.id]?.state;
  const { radius, height } = footprint(object, state);
  const solid = solidAs(object, state);
  // A solid thing goes down where it clears her body. Its size is its own while her arms are hers, so
  // for a small figure that is further ahead than she sets other things: as far as it needs, her
  // hands on its near side, which is then a hand's breadth from her and always within her arm.
  const clearance = clearanceOf(object, state);
  const ahead = solid ? Math.max(sized(PUT_AHEAD), clearance + PUT_SPARE) : sized(PUT_AHEAD);
  const spots: Flat[] = facing ? [{ x: feet.x + facing.x * ahead, z: feet.z + facing.z * ahead }, feet] : [feet];
  const books = booksSeen(module, world);
  const here = locationAt(module.locations, feet);
  const lane = here !== null && bandOf(shotAt(module, here, feet)) !== null;
  spots.push(...besideBook(books, feet, Math.max(ahead, PUT_APART + PUT_SPARE), lane));
  for (const p of spots) {
    const location = locationAt(module.locations, p);
    if (location === null) continue;
    if (solid && Math.hypot(p.x - feet.x, p.z - feet.z) < clearance) continue;
    const high = putHigh();
    const ground = groundBelow(terrain, p.x, p.z, feet.y + Math.max(0.5, high + 0.05));
    if (!Number.isFinite(ground) || ground - feet.y > high || feet.y - ground > sized(PUT_STEP)) continue;
    const base = { x: p.x, y: ground, z: p.z };
    if (waterAt(terrain, { ...base, y: ground + 0.02 }) || !safe(base)) continue;
    if (!roomFor(terrain, { x: p.x - radius, y: ground + 0.02, z: p.z - radius }, { x: p.x + radius, y: ground + Math.max(height, 0.1), z: p.z + radius })) continue;
    const crowded = (module.objects ?? []).some((o) => {
      const at = world.objects[o.id]?.place;
      return o.carry && o.id !== object.id && typeof at === "object" && groundDistance(at, p) < PUT_APART;
    });
    if (crowded || books.some((b) => groundDistance(b.place, p) < PUT_APART)) continue;
    if (p !== feet && !clearReach(terrain, feet, reachPoint(base))) continue;
    return Math.abs(ground) < 0.005 ? { location, x: p.x, z: p.z } : { location, x: p.x, z: p.z, y: ground };
  }
  return null;
}

/** The level's books that lie somewhere she can see them, and where. */
export function booksSeen(module: LevelModule, world: WorldState): { object: Id; place: Place }[] {
  return (module.books ?? []).flatMap(({ object }) => {
    const at = world.objects[object];
    const hidden = module.objects?.find((o) => o.id === object)?.hiddenIn;
    return at && typeof at.place === "object" && !hidden?.includes(at.state) ? [{ object, place: at.place }] : [];
  });
}

/** Spots `ahead` of her feet away from the nearest of `books` in her reach, straight away from it first, then to each side, or along her lane where she keeps to one. None where there is none. */
function besideBook(books: readonly { place: Place }[], feet: Vec3, ahead: number, lane: boolean): Flat[] {
  const near = books
    .map((b) => b.place)
    .filter((p) => groundDistance(p, feet) <= DEFAULT_REACH)
    .sort((a, b) => groundDistance(a, feet) - groundDistance(b, feet))[0];
  if (!near) return [];
  if (lane) return (feet.x < near.x ? [-1, 1] : [1, -1]).map((side) => ({ x: feet.x + side * ahead, z: feet.z }));
  const away = Math.atan2(feet.x - near.x, feet.z - near.z);
  return [0, 1, -1].map((side) => ({ x: feet.x + Math.sin(away + (side * Math.PI) / 3) * ahead, z: feet.z + Math.cos(away + (side * Math.PI) / 3) * ahead }));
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
 * She steps to `arm` from it, her arm's length unless what she does there takes her nearer, and no
 * further than `most`. `slips` is how much of her side a corner may brush, which she slides past.
 */
export function stepToward(module: LevelModule, terrain: Terrain, feet: Vec3, target: Spot, safe: Safe, alongX = false, arm = sized(ARM), most = STEP_MAX, slips = 0): Flat | null {
  const dx = target.x - feet.x;
  const dz = alongX ? 0 : target.z - feet.z;
  const d = Math.hypot(dx, dz);
  if (d <= arm) return null;
  const travel = Math.min(most, d - arm + 0.05);
  const dir = { x: dx / d, z: dz / d };
  const wet = waterAt(terrain, feet) !== null;
  const rise = sized(STEP_RISE);
  const r = body.radius - slips;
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

/** How far round a target she looks for a clear way up to it, on either side, in degrees. */
const ROUND = [15, 30, 45, 60, 75, 90];
/** How much of her side may brush a corner on a walk up to something, in metres. */
const SLIPS = 0.03;

/**
 * Where walking all the way up to `target` takes Elli, for an interaction that `walksUp`: straight
 * there, or, where a corner is in that way, to the nearest place round it that is as near the target
 * and that she can walk straight to. Null if none is.
 */
export function walkToward(module: LevelModule, terrain: Terrain, feet: Vec3, target: Spot, safe: Safe, alongX = false): Flat | null {
  const straight = stepToward(module, terrain, feet, target, safe, alongX, undefined, Infinity, SLIPS);
  if (straight || alongX) return straight;
  const keeps = sized(ARM) - 0.05;
  if (Math.hypot(target.x - feet.x, target.z - feet.z) <= sized(ARM)) return null;
  const from = Math.atan2(feet.z - target.z, feet.x - target.x);
  for (const off of ROUND.flatMap((d) => [d, -d])) {
    const angle = from + (off * Math.PI) / 180;
    const end = { x: target.x + Math.cos(angle) * keeps, z: target.z + Math.sin(angle) * keeps };
    const to = stepToward(module, terrain, feet, end, safe, false, 0.05, Infinity, SLIPS);
    if (to) return to;
  }
  return null;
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

/** What the object Elli carries in `world` rules out, such as a climb for a full bucket: nothing with empty hands. */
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
