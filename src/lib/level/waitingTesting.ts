// Finds the places in a level where a scene that somebody waits for never begins. They have come to their
// place, Elli stands outside a box that nobody can see, and both wait for ever. ./tellings.waiting.test.ts
// runs it over every level made from a telling.

import { elliParts, nearest } from "./bodies";
import { companyParts, gather } from "./companions";
import type { ArrivalDef, Id, LevelModule, LevelState, Place, Spot } from "./contract";
import { groundDistance, inArea } from "./place";
import { after, groundAbout, stopsOn, together, type Stop } from "./playTesting";
import { arrivalAt, arrive, type Stands } from "./state";

/** How far apart the places are that she is put in, in metres. */
const APART = 1;
/** So far off that no scene takes somebody there for near. */
const FAR = 1e4;
/** How many arrivals may follow straight on one another where she comes. */
const CHAIN = 5;

/** A scene that somebody waits for, and where Elli can stand for ever without its beginning. */
export interface Waiting {
  /** The arrivals that can happen then, one or another by where she is, joined by "or". */
  scene: string;
  /** Who waits for it. */
  who: readonly Id[];
  /** From how many places it was tried, and those from where none of them happens: in the state where that is most of them. */
  tried: number;
  never: readonly Place[];
  /** The last step the way has named by then. */
  after: string;
}

/** Whether `a` could happen with Elli at `at`, however long it waits. */
export const due = (level: LevelModule, state: LevelState, a: ArrivalDef, at: Place, stands: Stands): boolean =>
  arrivalAt({ ...level, arrivals: [{ ...a, after: undefined }] }, state, at, true, null, stands) !== null;

/** The states between two stops too: one arrival brings on the next, and the way goes by both at once. */
export function* between(level: LevelModule, stops: readonly Stop[]): Generator<Stop> {
  for (const [i, stop] of stops.entries()) {
    yield stop;
    const at = stops[i + 1]?.at;
    for (let [state, n] = [stop.state, 0]; at && n < CHAIN; n++) {
      const next = arrivalAt(level, state, at, true, null, together(state, at));
      if (!next) break;
      const step = arrive(level, state, next.id, at, together(state, at));
      if (step.events.some((e) => e.kind === "failed" || e.kind === "error")) break;
      const staged = step.events.find((e) => e.kind === "staged")?.staged;
      if (staged) yield { ...stop, state: step.state, at, staged };
      state = after(level, step);
      yield { ...stop, state, at };
    }
  }
}

/** Every place, about a metre apart, that Elli can walk to from `at` over the whole of the level: kept for as long as nothing in the world has moved. */
function groundOf(level: LevelModule): (state: LevelState, at: Place) => readonly Place[] {
  const corners: Spot[] = level.locations.flatMap(({ area: { x, z } }) => [{ x: x[0], z: z[0] }, { x: x[1], z: z[1] }]);
  const known = new Map<string, (readonly Place[])[]>();
  return (state, at) => {
    const key = JSON.stringify(state.world.objects);
    const grounds = known.get(key) ?? [];
    known.set(key, grounds);
    const had = grounds.find((g) => g.some((p) => groundDistance(p, at) < APART));
    if (had) return had;
    const kept = new Map<string, Place>();
    for (const p of [at, ...groundAbout(level, state.world, at, corners, 0)]) {
      const square = `${Math.round(p.x / APART)},${Math.round(p.z / APART)}`;
      if (!kept.has(square)) kept.set(square, p);
    }
    grounds.push([...kept.values()]);
    return grounds.at(-1)!;
  };
}

/** Every scene on the way `through` a level that somebody waits for, with the places in their location where it never begins. What she brings about herself, by going somewhere or with whoever follows her, isn't one. */
export function waitingScenes(level: LevelModule, through: (level: LevelModule) => unknown): Waiting[] {
  const found = new Map<string, Waiting>();
  const seen = new Set<string>();
  const ground = groundOf(level);
  for (const { state, at, after, staged } of between(level, stopsOn(level, through))) {
    const { world } = state;
    const waits = Object.entries(world.companions ?? {}).flatMap(([id, c]) => (c.doing === "waiting" && c.place ? [{ id, place: c.place }] : []));
    const key = JSON.stringify(world);
    if (staged || world.ending !== null || waits.length === 0 || seen.has(key)) continue;
    seen.add(key);
    const posts = companyParts(level, gather(level, state, at, state.checkpoint)).filter((p) => waits.some((w) => w.id === p.id));
    const places = ground(state, at).filter((p) => posts.every((o) => nearest(elliParts({ x: p.x, y: p.y ?? 0, z: p.z }), o) >= 0));
    // Somebody waits for it if it wouldn't begin without them.
    const scene = (level.arrivals ?? []).flatMap((a) => {
      const from = a.hangs === undefined ? places.find((p) => inArea(a.area, p) && due(level, state, a, p, together(state, p))) : undefined;
      if (!from) return [];
      const without = (gone: typeof waits) => due(level, state, a, from, { ...together(state, from), ...Object.fromEntries(gone.map(({ id }) => [id, { ...from, x: FAR }])) });
      const each = waits.filter((w) => !without([w]));
      // Any of several may do.
      const who = each.length > 0 || without(waits) ? each : waits;
      return who.length > 0 ? [{ a, who }] : [];
    });
    if (scene.length === 0) continue;
    const where = new Set(scene.flatMap(({ who }) => who.map((w) => w.place.location)));
    const there = places.filter((p) => where.has(p.location));
    const never = there.filter((p) => !scene.some(({ a }) => due(level, state, a, p, together(state, p))));
    const name = scene.map(({ a }) => a.id).join(" or ");
    const known = found.get(name);
    if (!known || never.length * known.tried > known.never.length * there.length) found.set(name, { scene: name, who: [...new Set(scene.flatMap(({ who }) => who.map((w) => w.id)))], tried: there.length, never, after: after ?? "the start" });
  }
  return [...found.values()];
}
