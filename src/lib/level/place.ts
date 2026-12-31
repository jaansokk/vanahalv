// Where Elli is in a level: which location holds her, which checkpoint areas and hazards she stands
// in, and which interaction is in her reach. Pure, so it can be tested.

import type { Area, Id, LevelModule, LocationDef, Place, Spot, TurnDef } from "./contract";

/**
 * How far past a boundary Elli walks before the location changes, either way, so she can pause or
 * turn on a sill or a view's edge without the camera switching back and forth.
 */
export const LOCATION_MARGIN = 0.5;

/** The reach of an interaction that doesn't name its own, in metres. */
export const DEFAULT_REACH = 1.2;

/** Whether `p` lies in `area`, grown by `margin` on every side, or shrunk where it is negative. */
export function inArea(area: Area, p: Spot, margin = 0): boolean {
  return p.x >= area.x[0] - margin && p.x <= area.x[1] + margin && p.z >= area.z[0] - margin && p.z <= area.z[1] + margin;
}

const extent = (a: Area) => (a.x[1] - a.x[0]) * (a.z[1] - a.z[0]);

/** The smallest location holding `p`, as a room within a yard, or null outside them all. */
export function locationAt(locations: readonly LocationDef[], p: Spot): Id | null {
  let best: LocationDef | null = null;
  for (const l of locations) if (inArea(l.area, p) && (!best || extent(l.area) < extent(best.area))) best = l;
  return best?.id ?? null;
}

/**
 * The location that holds `p` for the camera, given that Elli was in `current`. The smallest
 * location holding her wins, as a room within a yard. Near `current`, she moves into a smaller
 * location once she is `LOCATION_MARGIN` inside it, and into a larger one once she is
 * `LOCATION_MARGIN` beyond `current`. Outside every location she stays where she was.
 *
 * The margin is for the sill she stands on. A room that is entered by one of `turns` has a wall beside
 * it, so once she is off the sill and in the room, as close along that wall, she is in the room.
 */
export function locate(locations: readonly LocationDef[], p: Spot, current: Id, turns: readonly TurnDef[] = []): Id {
  const id = locationAt(locations, p);
  const here = locations.find((l) => l.id === id);
  if (!here || here.id === current) return current;
  const was = locations.find((l) => l.id === current);
  const sills = here.kind === "interior" ? turns.filter((t) => (t.from === current && t.to === here.id) || (t.to === current && t.from === here.id)) : [];
  if (sills.length > 0 && !sills.some((t) => inArea(t.area, p))) return here.id;
  if (was && inArea(was.area, p, LOCATION_MARGIN)) {
    return extent(here.area) < extent(was.area) && inArea(here.area, p, -LOCATION_MARGIN) ? here.id : current;
  }
  return here.id;
}

/** The checkpoints whose reach holds `p`. */
export function checkpointsAt(module: LevelModule, p: Spot): Id[] {
  return module.checkpoints.filter((c) => c.reach && inArea(c.reach, p)).map((c) => c.id);
}

/** Distance on the ground. */
export function groundDistance(a: Spot, b: Spot): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Something on offer, with where its target stands, or null where it needs no target. */
export interface Placed {
  id: string;
  place: Place | null;
  reach: number;
}

/**
 * The offer for Interact at `at`: the nearest whose target stands in Elli's location within its
 * reach, or else one that needs no target, such as putting down what she carries. `at.location` is
 * where she stands (`locationAt`), not the camera's location, which lags behind at a boundary.
 */
export function nearestOffer<T extends Placed>(offers: readonly T[], at: Place): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const o of offers) {
    if (!o.place || o.place.location !== at.location) continue;
    const d = groundDistance(o.place, at);
    if (d <= o.reach && d < bestDistance) {
      best = o;
      bestDistance = d;
    }
  }
  return best ?? offers.find((o) => o.place === null) ?? null;
}
