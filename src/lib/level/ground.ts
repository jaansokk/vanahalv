// Where a character that walks by itself can stand and walk, as a companion does: on ground it can
// step onto, dry, out of every hazard, clear of everything that stands still, and in a side view off
// Elli's lane. Also ways round what is in between, found on a grid of small steps. Pure, so it can be
// tested. See ./README.md, Companions.

import { body, type Vec3 } from "../traversal/body";
import { bounds, bySquares, groundBelow, slopeAt, topAt, waterAt, type Terrain } from "../traversal/terrain";
import { BODY, extent, figureParts, heights, nearest, restingParts, type Part, type Post } from "./bodies";
import type { Id, LevelModule, LevelState, Spot } from "./contract";
import { groundDistance, inArea, locationAt } from "./place";
import { worldTerrain } from "./reach";
import { hazardsNow } from "./state";
import { bandOf, shotAt } from "./turns";

/** How a companion walks over the ground, as trial values in metres. */
export const WALKS = Object.freeze({
  /** The highest step it takes up, and the deepest down. */
  rise: 0.3,
  drop: 0.4,
  /** The deepest water it wades in, unless it says otherwise (./contract.ts `CompanionDef.wades`). */
  wade: 0.25,
  /** How far from its middle there must be ground under it, so it never stands half over an edge. */
  sole: 0.2,
  /** How far from Elli's lane it walks in a side view. */
  lane: 0.75,
  /** How near walls and other things that stand still it comes: half the gap it keeps from other bodies, so it finds and walks a passage as wide as itself and a hand's breadth. */
  wall: 0.05,
  /** The steps of the grid a way round something is looked for on, and the most of them looked at. */
  grid: 0.3,
  most: 2600,
});

/** How near Elli's lane a companion's middle may come in a side view, and still leave her room to pass. */
export const laneRoom = (): number => body.radius + BODY.figure + BODY.gap;

/** A companion's body with its feet at `at`: a post as a figure's, `height` tall. */
export function figurePost(id: Id, at: Vec3, height: number): Post {
  return { id, x: at.x, z: at.z, r: BODY.figure, y0: at.y, y1: at.y + height };
}

/** The z of Elli's lane where `p` is, and how far to its sides she may stand, or null where she goes freely. */
export function laneAt(module: LevelModule, p: Spot, current: Id): { center: number; half: number } | null {
  return bandOf(shotAt(module, locationAt(module.locations, p) ?? current, p));
}

/** Whether a companion standing at `p` would be on Elli's lane, or too near it for her to pass. */
export function onHerLane(module: LevelModule, p: Spot, current: Id): boolean {
  const lane = laneAt(module, p, current);
  return lane !== null && lane.half < laneRoom() && Math.abs(p.z - lane.center) < laneRoom() - 1e-6;
}

/** The ground of a level in one state of its playthrough, for a body `height` tall. */
export interface Ground {
  terrain: Terrain;
  /** The height of the ground a companion can step onto at (x, z) from ground at height `from`, or null where it can't stand. */
  foot(x: number, z: number, from: number): number | null;
  /** What stands still and is in the way of feet at height `feet`: solids, fixed figures and things put down. A slope isn't, for it is ground: `foot` says where it is too high. With `slopes` it counts by the box around it, as for one in the air. */
  way(feet: number, slopes?: boolean): readonly Part[];
  /** Those of `way(feet)` that could leave no room at (x, z), and a few a little further off. */
  near(feet: number, x: number, z: number): readonly Part[];
  /** The ground at (x, z) where a companion fits, clear of what stands still, or null. */
  room(x: number, z: number, from: number): number | null;
  /** How far a body standing at (x, z), its feet at `y`, is from the nearest thing in its way: less than 0 where it would be in it. */
  gap(x: number, z: number, y: number): number;
}

const grounds = new WeakMap<LevelState, Map<string, Ground>>();

/** The ground in `state`, as play shows it, for companions up to `height` tall that go into water no deeper than `wades`. Worked out once per state. */
export function groundOf(module: LevelModule, state: LevelState, height: number, wades: number = WALKS.wade): Ground {
  let byBody = grounds.get(state);
  if (!byBody) grounds.set(state, (byBody = new Map()));
  const key = `${height}|${wades}`;
  const known = byBody.get(key);
  if (known) return known;
  const terrain = worldTerrain(module, state.world);
  const hazards = hazardsNow(module, state);
  const things = [...figureParts(module), ...restingParts(module, state.world)];
  const ways = new Map<string, Part[]>();
  const banks = terrain.slopes.map(({ solid }) => ({ solid, box: bounds(solid), deep: (2 * solid.half.y) / Math.cos(solid.rx + solid.rz) }));
  const banksBy = bySquares(banks, (b) => b.box, BODY.figure);
  const rooms = new Map<number, number | null>();

  const foot = (x: number, z: number, from: number): number | null => {
    const y = groundBelow(terrain, x, z, from + WALKS.rise);
    if (from - y > WALKS.drop) return null;
    for (const [dx, dz] of [
      [WALKS.sole, 0],
      [-WALKS.sole, 0],
      [0, WALKS.sole],
      [0, -WALKS.sole],
    ] as const) {
      if (y - groundBelow(terrain, x + dx, z + dz, y + WALKS.rise) > WALKS.drop) return null;
    }
    const water = waterAt(terrain, { x, y: y + 0.02, z });
    if (water && water.depth > wades) return null;
    if (terrain.slopes.length > 0 && slopeAt(terrain, { x, y, z })?.slippery) return null;
    if (hazards.some((h) => (h.below === undefined || y < h.below) && inArea(h.area, { x, z }, WALKS.sole))) return null;
    if (banksBy(x, z).some((b) => bars(b, x, z, y))) return null;
    return y;
  };
  /** Whether a slope stands in the way of a body with its feet at (x, y, z), as its side or its high end does: somewhere round the body it is higher than a step. */
  const bars = ({ solid, box, deep }: (typeof banks)[number], x: number, z: number, y: number): boolean => {
    const r = BODY.figure;
    if (x < box.min.x - r || x > box.max.x + r || z < box.min.z - r || z > box.max.z + r || y > box.max.y || y + height < box.min.y) return false;
    return EIGHT.some(([dx, dz]) => {
      const share = r / Math.hypot(dx, dz);
      const top = topAt(solid, x + dx * share, z + dz * share);
      return top !== null && top > y + WALKS.rise + BODY.ground && top - deep < y + height;
    });
  };
  const way = (feet: number, slopes = false): readonly Part[] => {
    // To the nearest 5 cm, so a slope doesn't list its solids anew at every step.
    const from = Math.round(feet * 20) / 20;
    const key = `${from}${slopes}`;
    let parts = ways.get(key);
    if (!parts) {
      // A solid it can step onto is ground, not in its way. Nobody steps onto a figure or a thing put down, however low.
      parts = [...things.filter((s) => heights(s)[1] > from + BODY.ground), ...terrain.solids.filter((s) => (slopes || (s.rx === 0 && s.rz === 0)) && heights(s)[1] > from + WALKS.rise + BODY.ground)];
      ways.set(key, parts);
    }
    return parts;
  };
  const nears = new Map<readonly Part[], (x: number, z: number) => readonly Part[]>();
  const near = (feet: number, x: number, z: number): readonly Part[] => {
    const parts = way(feet);
    let find = nears.get(parts);
    if (!find) nears.set(parts, (find = bySquares(parts, extent, BODY.figure + WALKS.wall)));
    return find(x, z);
  };
  const gap = (x: number, z: number, y: number): number => {
    const post = [figurePost("@", { x, y, z }, height)];
    return Math.min(Infinity, ...way(y).map((o) => nearest(post, o)));
  };
  const room = (x: number, z: number, from: number): number | null => {
    // To the centimetre along the ground and the decimetre up, as one number: this is asked thousands of times in a search.
    const key = ((Math.round(x * 100) + 0x20000) * 0x40000 + Math.round(z * 100) + 0x20000) * 0x400 + Math.round(from * 10) + 0x200;
    let y = rooms.get(key);
    if (y === undefined) {
      y = foot(x, z, from);
      if (y !== null) {
        const post = [figurePost("@", { x, y, z }, height)];
        if (near(y, x, z).some((o) => nearest(post, o) < WALKS.wall)) y = null;
      }
      // Kept for the spots about, not for everywhere they ever walked.
      if (rooms.size > 20_000) rooms.clear();
      rooms.set(key, y);
    }
    return y;
  };
  const ground = { terrain, foot, way, near, room, gap };
  byBody.set(key, ground);
  return ground;
}

const EIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** A spot on the grid, with the ground's height there and how far it is on foot. */
export interface Reached extends Vec3 {
  far: number;
}

const snap = (v: number) => Math.round(v / WALKS.grid) * WALKS.grid;
// Small enough for a whole number of 31 bits, which a Map looks up faster.
const keyOf = (x: number, z: number) => (Math.round(x / WALKS.grid) + 0x2000) * 0x4000 + Math.round(z / WALKS.grid) + 0x2000;

/**
 * The spots a companion could walk to from `from`, nearest first on foot, as far as `within` metres
 * from it, until `enough` says so. Elli's lane may be crossed, so the caller asks of each whether it
 * is on it. `from` itself need not have room, as where Elli stands.
 */
export function* spotsAround(ground: Ground, from: Vec3, within: number): Generator<Reached> {
  const start: Reached = { x: snap(from.x), y: from.y, z: snap(from.z), far: 0 };
  const seen = new Set([keyOf(start.x, start.z)]);
  // Breadth first over eight neighbours: near enough to nearest first.
  let ring: Reached[] = [start];
  let looked = 0;
  while (ring.length > 0) {
    const next: Reached[] = [];
    for (const at of ring) {
      for (const [dx, dz] of EIGHT) {
        const x = at.x + dx * WALKS.grid;
        const z = at.z + dz * WALKS.grid;
        const key = keyOf(x, z);
        if (seen.has(key)) continue;
        if (groundDistance(from, { x, z }) > within) continue;
        // Where she stands may be nearer something than a companion fits, so its first steps off it are given where she fits.
        const y = ground.room(x, z, at.y) ?? (at.far < 2 * WALKS.grid ? stepOff(ground, x, z, at.y, body.radius - BODY.figure) : null);
        if (y === null) continue;
        seen.add(key);
        if (++looked > 2 * WALKS.most) return;
        const spot = { x, y, z, far: at.far + Math.hypot(dx, dz) * WALKS.grid };
        next.push(spot);
        if (ground.room(x, z, at.y) !== null) yield spot;
      }
    }
    ring = next;
  }
}

/** The ground at (x, z) for a first step off somewhere without room, no nearer than `least` to what is in the way. */
function stepOff(ground: Ground, x: number, z: number, from: number, least: number): number | null {
  const y = ground.foot(x, z, from);
  return y !== null && ground.gap(x, z, y) >= least ? y : null;
}

/** Whether a companion can walk straight from `a` to `b`, `passable` saying where else it may not go. */
function straight(ground: Ground, a: Vec3, b: Spot, passable: (p: Vec3) => boolean): boolean {
  const d = groundDistance(a, b);
  const n = Math.ceil(d / 0.15);
  let y = a.y;
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    const at = ground.room(x, z, y);
    if (at === null || !passable({ x, y: at, z })) return false;
    y = at;
  }
  return true;
}

/** Whether a companion at `a` could walk straight to about `b`, where Elli stands: no nearer than it would come to her. */
export function walksStraight(ground: Ground, a: Vec3, b: Vec3): boolean {
  const d = groundDistance(a, b);
  const short = Math.max(0, d - 2 * BODY.figure) / (d || 1);
  return straight(ground, a, { x: a.x + (b.x - a.x) * short, z: a.z + (b.z - a.z) * short }, () => true);
}

/**
 * A way on foot from `from` to within `near` metres of `to`, round everything that stands still and
 * where `passable` allows, as the corners to walk through, or null where there is none near enough
 * to find.
 */
export function wayRound(ground: Ground, from: Vec3, to: Spot, passable: (p: Vec3) => boolean, near = 0.35): Vec3[] | null {
  interface Node extends Vec3 {
    far: number;
    sum: number;
    by: Node | null;
  }
  const guess = (p: Spot) => groundDistance(p, to);
  const start: Node = { x: snap(from.x), y: from.y, z: snap(from.z), far: 0, sum: guess(from), by: null };
  const best = new Map([[keyOf(start.x, start.z), 0]]);
  const open: Node[] = [start];
  let looked = 0;
  while (open.length > 0 && looked++ < WALKS.most) {
    const at = takeLeast(open);
    if (at.far > (best.get(keyOf(at.x, at.z)) ?? Infinity)) continue;
    if (guess(at) <= near) {
      const points: Vec3[] = [];
      for (let n: Node | null = at; n?.by; n = n.by) points.unshift({ x: n.x, y: n.y, z: n.z });
      return corners(ground, from, points, passable);
    }
    for (const [dx, dz] of EIGHT) {
      const x = at.x + dx * WALKS.grid;
      const z = at.z + dz * WALKS.grid;
      const far = at.far + (dx !== 0 && dz !== 0 ? Math.SQRT2 : 1) * WALKS.grid;
      const key = keyOf(x, z);
      if (far >= (best.get(key) ?? Infinity) - 1e-9) continue;
      // A body already against something may walk off it, or along it, but not into it.
      const y = ground.room(x, z, at.y) ?? (at.by === null ? stepOff(ground, x, z, at.y, 0) : null);
      if (y === null || !passable({ x, y, z })) continue;
      best.set(key, far);
      put(open, { x, y, z, far, sum: far + guess({ x, z }), by: at });
    }
  }
  return null;
}

/** Adds `item` to `heap`, whose first is always the one with the least `sum`. */
function put<T extends { sum: number }>(heap: T[], item: T): void {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const over = (i - 1) >> 1;
    if (heap[over]!.sum <= item.sum) break;
    heap[i] = heap[over]!;
    i = over;
  }
  heap[i] = item;
}

/** Takes the one with the least `sum` out of `heap`, which holds at least one. */
function takeLeast<T extends { sum: number }>(heap: T[]): T {
  const least = heap[0]!;
  const last = heap.pop()!;
  if (heap.length === 0) return least;
  let i = 0;
  for (;;) {
    let under = 2 * i + 1;
    if (under >= heap.length) break;
    if (under + 1 < heap.length && heap[under + 1]!.sum < heap[under]!.sum) under++;
    if (heap[under]!.sum >= last.sum) break;
    heap[i] = heap[under]!;
    i = under;
  }
  heap[i] = last;
  return least;
}

/** `points` without those a companion can walk straight past. */
function corners(ground: Ground, from: Vec3, points: readonly Vec3[], passable: (p: Vec3) => boolean): Vec3[] {
  const kept: Vec3[] = [];
  let at: Vec3 = from;
  let i = 0;
  while (i < points.length) {
    let to = i;
    for (let j = points.length - 1; j > i; j--) {
      if (!straight(ground, at, points[j]!, passable)) continue;
      to = j;
      break;
    }
    at = points[to]!;
    kept.push(at);
    i = to + 1;
  }
  return kept;
}
