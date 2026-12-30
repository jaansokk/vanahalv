// Where a level's button changes what it does within one step: two things on offer so near each other that
// a player who means one may press for the other. ./tellings.offers.test.ts prints them for every level made
// from a telling, for a person to read. Two offers side by side are often meant.

import type { Id, LevelModule, LevelState, Place } from "./contract";
import { groundDistance } from "./place";
import { after, comes, groundAbout, stopsOn, sweepsWhen, together, type Stop } from "./playTesting";
import { choose, reachOf } from "./reach";
import { inReachAt, interact, offers, type Offer } from "./state";
import { bandOf, shotAt } from "./turns";

/** One small step of Elli's, in metres, as she comes to stand somewhere or turns round. */
export const STEP = 0.35;
const EIGHT = Array.from({ length: 8 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 4), z: Math.cos((i * Math.PI) / 4) }));

/** Two offers, and where one step makes one of the other. */
export interface Change {
  /** Their ids, in the order of the alphabet. */
  between: readonly [string, string];
  /** Those of them that cost an attempt, as a mistake that puts her back. */
  costs: readonly string[];
  /** From how many spots, 0.2 m apart, and one that lies in the middle of them. */
  spots: number;
  at: Place;
  /** The step of the way through after which it is so first, or null before the first. */
  after: string | null;
}

/** What Interact would mean at a spot, whichever way she faces, and where she can go from there. */
interface Spotted {
  at: Place;
  near: readonly (Offer & { place: Place })[];
}

/** Everywhere on the way `through` a level, and round what is on offer there, that one step changes the offer from one thing to another. Two of the same, as berries on two shrubs, are no change to whoever presses. */
export function changesIn(level: LevelModule, through: (level: LevelModule) => unknown): Change[] {
  const found = new Map<string, Change>();
  const seen = new Set<string>();
  for (const stop of stopsOn(level, through)) {
    const { state, at } = stop;
    if (state.world.ending !== null) continue;
    // For each state once, but on both sides of a long walk.
    const key = JSON.stringify([state.world, Math.round(at.x / 8), Math.round(at.z / 8)]);
    if (seen.has(key)) continue;
    seen.add(key);
    const sweeps = stop.sweeps ?? (level.sweeps?.length ? sweepsWhen(level, state, () => true) : undefined);
    const all = offers(level, state, sweeps, together(state, at)).filter((o): o is Offer & { place: Place } => o.place !== null);
    const close = all.filter((o) => groundDistance(o.place, at) < 8 && all.some((p) => p !== o && groundDistance(o.place, p.place) < reachOf(o.reach) + reachOf(p.reach) + STEP));
    if (close.length < 2) continue;
    const spots = groundAbout(level, state.world, at, [at, ...close.map((o) => o.place)], Math.max(...close.map((o) => reachOf(o.reach))) + STEP);
    const spotted = new Map(spots.map((p): [string, Spotted] => [name(p), { at: p, near: inReachAt(level, state, p, { sweeps, stands: together(state, p) }) }]));
    const here = new Map<string, Place[]>();
    for (const from of spotted.values()) for (const pair of changesFrom(level, from, spotted)) here.set(pair, [...(here.get(pair) ?? []), from.at]);
    for (const [pair, places] of here) {
      const known = found.get(pair);
      if (known) {
        if (places.length > known.spots) Object.assign(known, { spots: places.length, at: middleOf(places) });
        continue;
      }
      const between = pair.split("|") as [string, string];
      found.set(pair, { between, costs: between.filter((id) => costsAttempt(level, stop, id, places)), spots: places.length, at: middleOf(places), after: stop.after ?? null });
    }
  }
  return [...found.values()].sort((a, b) => b.costs.length - a.costs.length || b.spots - a.spots);
}

const name = (p: Place): string => `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`;

/** The pairs of which one is offered at `from`, however she has come there, and the other after one step. */
function changesFrom(level: LevelModule, { at, near }: Spotted, spotted: ReadonlyMap<string, Spotted>): Set<string> {
  const pairs = new Set<string>();
  if (near.length === 0) return pairs;
  // On the grid, along her lane alone where she keeps to one.
  const lane = bandOf(shotAt(level, at.location, { x: at.x, y: at.y ?? 0, z: at.z }))?.half === 0;
  const now = new Set(EIGHT.map((facing) => choose(near, at, facing)?.id));
  for (const way of lane ? EIGHT.filter((w) => Math.abs(w.z) < 0.1) : EIGHT) {
    const to = spotted.get(name({ ...at, x: at.x + Math.round((way.x * STEP) / 0.2) * 0.2, z: at.z + Math.round((way.z * STEP) / 0.2) * 0.2 }));
    if (!to || to.near.length === 0) continue;
    const prompts = new Map([...near, ...to.near].map((o) => [o.id, `${o.prompt} ${o.name ?? ""}`]));
    for (const was of now) {
      if (was === undefined) continue;
      const next = choose(to.near, to.at, way, was)?.id;
      if (next === undefined || next === was || prompts.get(next) === prompts.get(was)) continue;
      pairs.add([was, next].sort().join("|"));
    }
  }
  return pairs;
}

/** That one of `places` with the most of the others about it. */
const middleOf = (places: readonly Place[]): Place => {
  const about = (p: Place) => places.reduce((sum, q) => sum + Math.min(1, groundDistance(p, q)), 0);
  return places.reduce((a, b) => (about(b) < about(a) ? b : a));
};

/** Whether doing `id` there fails the attempt, at once or by what comes of it while she stands there. */
function costsAttempt(level: LevelModule, { state, sweeps }: Stop, id: Id, places: readonly Place[]): boolean {
  if (!level.interactions?.some((i) => i.id === id)) return false;
  const tried = (s: LevelState) => Object.values(s.kept.attempts).reduce((sum, n) => sum + n, 0);
  return places.some((at) => {
    if (!inReachAt(level, state, at, { sweeps, stands: together(state, at) }).some((o) => o.id === id)) return false;
    try {
      const then = after(level, interact(level, state, id, at, undefined, together(state, at), sweeps));
      return tried(comes(level, then, at, { stays: 60 }).state) > tried(state);
    } catch {
      return false;
    }
  });
}

/** A change in one line, for a person. */
export const described = ({ between, costs, spots, at, after }: Change): string =>
  `${between.map((id) => (costs.includes(id) ? `${id} (costs an attempt)` : id)).join(" or ")}: ${spots} ${spots === 1 ? "spot" : "spots"} round ${at.x.toFixed(1)}, ${at.z.toFixed(1)} in ${at.location}, ${after ? `first after "${after}"` : "from the start"}`;
