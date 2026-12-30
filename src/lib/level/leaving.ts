// Elli stepping back in a staged moment (./contract.ts `BeatDef.elli` `leaves`), off ground that something
// is about to need, as where a door swings open: which clear ground she goes to, the way there, and
// how she goes, backing off with her face to what she watches, or turning to walk where the way leads
// aside. She only ever walks, so whatever is solid stops her, and then she stays where she has got to.
// Pure, so it can be tested. See ./README.md, Staged moments.

import { SPEED } from "../locomotion";
import { body, paced, type Flat, type Vec3 } from "../traversal/body";
import { waterAt } from "../traversal/terrain";
import { BODY, type Part, type Post } from "./bodies";
import type { Area, LevelModule, LevelState, Spot } from "./contract";
import { groundOf, laneAt, spotsAround, wayRound } from "./ground";
import { groundDistance, inArea, locationAt } from "./place";

/** Trial values, in metres and seconds. */
export const LEAVES = Object.freeze({
  /** How far off the ground's edge she comes to stand, beyond touching it, and how far she looks for such a place. */
  clear: 0.1,
  within: 4,
  /** How much longer a way counts that leads across what she watches than one straight back from it. One towards it counts twice that. */
  aside: 0.6,
  /** How many of the best places she tries to find a way to. */
  tries: 12,
  /** How fast she backs off, as a share of her walk, and how far aside of straight back the way may lead, in degrees: she turns and walks where it is more. */
  back: 0.75,
  turned: 50,
  /** How near a corner of her way, or its end, she has come to it. */
  there: 0.05,
  /** For how long something keeps her from coming any nearer before she stays where she is. */
  gives: 1.2,
});

const DEG = Math.PI / 180;

/** Whether somebody `radius` wide at `p` is off `ground`, and `by` metres clear of it. */
export const isOff = (ground: Area, p: Spot, by = 0, radius = body.radius): boolean => !inArea(ground, p, radius + by - 1e-6);

/** Whether Elli, one of the `bodies` a moment is told of, has still to step off `ground`. */
export function hasToLeave(ground: Area | undefined, bodies: readonly Part[]): boolean {
  const her = ground && bodies.find((b): b is Post => b.id === "@elli");
  return her !== undefined && !isOff(ground!, her, 0, her.r);
}

/** How much `p` is straight back for someone at `feet` who watches `watch`: 1 straight back, 0 to a side, -1 towards it. */
function backness(feet: Spot, p: Spot, watch: Spot | null): number {
  const [d, far] = [groundDistance(feet, p), watch ? groundDistance(feet, watch) : 0];
  return watch && d > 1e-3 && far > 1e-3 ? ((p.x - feet.x) * (feet.x - watch.x) + (p.z - feet.z) * (feet.z - watch.z)) / (d * far) : 0;
}

/**
 * The corners of Elli's way off `ground` from `feet`, the last of them where she comes to stand: the
 * nearest place clear of it and of `others`, on level, dry, safe ground with room for a figure, and
 * rather back from `watch` than aside. In a side view, along her lane. None where she is off it
 * already, or where there is no way to go.
 */
export function wayOff(module: LevelModule, state: LevelState, feet: Vec3, ground: Area, watch: Spot | null, others: readonly Post[]): readonly Flat[] {
  if (isOff(ground, feet)) return [];
  const under = groundOf(module, state, body.height);
  const free = (p: Vec3) => !others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + body.radius + BODY.gap) && waterAt(under.terrain, { ...p, y: p.y + 0.02 }) === null;
  const cost = (p: Spot, far: number) => far * (1 + LEAVES.aside * (1 - backness(feet, p, watch)));
  if (laneAt(module, feet, locationAt(module.locations, feet) ?? module.locations[0]!.id)) {
    const along = [1, -1].flatMap((side) => {
      let y: number | null = feet.y;
      for (let d = 0.1; d <= LEAVES.within; d += 0.1) {
        const [x, z] = [feet.x + side * d, feet.z];
        // Her first steps may still be nearer a wall than a figure fits.
        y = under.room(x, z, y) ?? (d < 0.35 && under.gap(x, z, y) > -0.1 ? under.foot(x, z, y) : null);
        if (y === null || !free({ x, y, z })) return [];
        if (isOff(ground, { x, z }, LEAVES.clear)) return [{ x, z, cost: cost({ x, z }, d) }];
      }
      return [];
    });
    return along.sort((a, b) => a.cost - b.cost).slice(0, 1).map(({ x, z }) => ({ x, z }));
  }
  const places: (Vec3 & { cost: number })[] = [];
  let least = Infinity;
  for (const p of spotsAround(under, feet, LEAVES.within)) {
    // Nearest first on foot, and none counts less than it is far.
    if (p.far > least + 1) break;
    if (!isOff(ground, p, LEAVES.clear) || !free(p)) continue;
    places.push({ ...p, cost: cost(p, p.far) });
    least = Math.min(least, places.at(-1)!.cost);
  }
  for (const p of places.sort((a, b) => a.cost - b.cost).slice(0, LEAVES.tries)) {
    const way = wayRound(under, feet, p, free, 0.01);
    if (way) return way.length > 0 ? way : [{ x: p.x, z: p.z }];
  }
  return [];
}

/** Elli on her way off some ground. */
export interface Leaving {
  /** The corners still before her. */
  way: readonly Flat[];
  /** Whether she backs off to the next of them, for how long she has gone, how near it she has come and for how long no nearer. */
  backs: boolean;
  t: number;
  least: number;
  late: number;
}

/** Elli as she sets off from `feet` by `way`, watching `watch`, or null with no way to go. */
export const setOff = (way: readonly Flat[], feet: Spot, watch: Spot | null, t = 0): Leaving | null =>
  way.length === 0 ? null : { way, backs: watch !== null && backness(feet, way[0]!, watch) > Math.cos(LEAVES.turned * DEG), t, least: Infinity, late: 0 };

/**
 * One frame of stepping off, with her feet at `feet` and facing `yaw`, in radians: how she goes, which
 * way she faces, and whether that is backwards. She turns before she goes, and stops gently.
 */
export function stepLeaving(now: Leaving | null, feet: Spot, yaw: number, watch: Spot | null, dt: number): { next: Leaving | null; velocity: Flat | null; face: Flat | null; backs: boolean } {
  if (now && groundDistance(feet, now.way[0]!) < LEAVES.there) now = setOff(now.way.slice(1), feet, watch, now.t);
  if (!now) return { next: null, velocity: null, face: null, backs: false };
  const to = now.way[0]!;
  const left = groundDistance(feet, to);
  const nearer = left < now.least - 0.02;
  const late = nearer ? 0 : now.late + dt;
  if (late > LEAVES.gives) return { next: null, velocity: null, face: null, backs: false };
  const way = { x: (to.x - feet.x) / left, z: (to.z - feet.z) / left };
  const face = now.backs ? { x: -way.x, z: -way.z } : way;
  const turned = Math.max(0, face.x * Math.sin(yaw) + face.z * Math.cos(yaw)) ** 2;
  const most = paced(SPEED.walk) * (now.backs ? LEAVES.back : 1);
  // Up to her pace within a third of a second, and down again over the last hand's breadth or two.
  const speed = Math.min(most, 0.2 + 3 * now.t, now.way.length === 1 ? 0.25 + 4 * left : Infinity, left / Math.max(dt, 1e-3)) * turned;
  return { next: { ...now, t: now.t + dt * turned, least: nearer ? left : now.least, late }, velocity: { x: way.x * speed, z: way.z * speed }, face, backs: now.backs };
}
