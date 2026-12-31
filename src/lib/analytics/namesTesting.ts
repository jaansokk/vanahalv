// What each level has, by name, and what its shortest way does. ./names.test.ts writes it to
// backend/analytics/levels.json, where the service checks events against it and the report reads what
// is required, so a new level needs no change there.

import type { ArrivalDef, Id, LevelModule } from "../level/contract";
import { locationAt } from "../level/place";
import { stopsOn } from "../level/playTesting";
import { FELL } from "../level/state";

/** What a way through a level did. The rest of what the level has counts as optional. */
export interface Required {
  acts: Id[];
  arrivals: Id[];
  moments: Id[];
}

export interface LevelNames {
  revision: number;
  locations: Id[];
  /** Each checkpoint's location. */
  checkpoints: Record<Id, Id>;
  encounters: Id[];
  endings: Id[];
  /** The level's own interactions, and `read:OBJECT` for each book and `take:OBJECT` for what can be carried. */
  acts: Id[];
  /** Each arrival's location: who has been there has got there. */
  arrivals: Record<Id, Id>;
  moments: Id[];
  /** Everything else that can fail an attempt or be named in one. */
  others: Id[];
  objects: Id[];
  required: Required;
}

const sorted = (ids: Iterable<Id>): Id[] => [...new Set(ids)].sort();
const ids = (list: readonly { id: Id }[] | undefined): Id[] => sorted((list ?? []).map((d) => d.id));
const where = <T extends { id: Id }>(list: readonly T[] | undefined, of: (d: T) => Id): Record<Id, Id> => Object.fromEntries([...(list ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)).map((d) => [d.id, of(d)]));

/** The location an arrival's area lies in, by its middle, or the first location where that is in none. */
export function locationOf(level: LevelModule, { area }: Pick<ArrivalDef, "area">): Id {
  const middle = { x: (area.x[0] + area.x[1]) / 2, z: (area.z[0] + area.z[1]) / 2 };
  return locationAt(level.locations, middle) ?? level.locations[0]!.id;
}

/** What the way `through` a level does. A book on it counts only if something comes of reading it. */
export function requiredOn(level: LevelModule, through: (level: LevelModule) => unknown): Required {
  const acts = new Set<Id>();
  const arrivals = new Set<Id>();
  const noted = <T extends { id: Id; act: (ctx: never) => unknown }>(list: readonly T[] | undefined, into: Set<Id>) =>
    list?.map((d) => ({ ...d, act: (ctx: never) => (into.add(d.id), d.act(ctx)) }));
  const watched = { ...level, interactions: noted(level.interactions, acts), arrivals: noted(level.arrivals, arrivals) } as LevelModule;
  const stops = stopsOn(watched, through);
  const matters = new Set((level.books ?? []).filter((b) => b.read).map((b) => b.object));
  // Picking up and reading are the runtime's own, so they show only in the state they leave.
  for (const { state } of stops) {
    if (state.world.carrying !== null && state.world.pickedUp) acts.add(`take:${state.world.carrying}`);
    for (const book of state.world.read ?? []) if (matters.has(book)) acts.add(`read:${book}`);
  }
  return { acts: sorted(acts), arrivals: sorted(arrivals), moments: sorted(stops.flatMap((s) => (s.staged ? [s.staged.moment] : []))) };
}

export function namesOf(level: LevelModule, through: (level: LevelModule) => unknown): LevelNames {
  const carried = (level.objects ?? []).filter((o) => o.carry).map((o) => `take:${o.id}`);
  return {
    revision: level.revision,
    locations: ids(level.locations),
    checkpoints: where(level.checkpoints, (c) => c.location),
    encounters: ids(level.encounters),
    endings: ids(level.endings),
    acts: sorted([...ids(level.interactions), ...carried, ...(level.books ?? []).map((b) => `read:${b.object}`)]),
    arrivals: where(level.arrivals, (a) => locationOf(level, a)),
    moments: ids(level.moments),
    // A fall off the edge fails by a name that no level gives.
    others: sorted([FELL, ...[level.hazards, level.movers, level.sweeps, level.companions, level.actors].flatMap(ids)]),
    objects: ids(level.objects),
    required: requiredOn(level, through),
  };
}
