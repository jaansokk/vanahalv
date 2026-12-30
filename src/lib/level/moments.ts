// Short staged moments: companions and objects act for a set time while Elli stands still, and then
// what the moment was staged for takes effect, all of it at once. The clock here is the moment's own: only
// play that shows it moves it on, so a pause or a hidden page freezes it, and it lasts as long
// whatever motion the player asks for. Where it stands is never saved, so an interruption resumes
// before it or after it. Pure, so it can be tested. See ./README.md, Staged moments.

import type { Vec3 } from "../traversal/body";
import { BODY, type Part } from "./bodies";
import { COMPANIONS, companyGround, glideAt, companyParts, enterWalker, freeAt, gone, heightIn, type Company, type Walker } from "./companions";
import type { Area, AwayDef, BeatDef, Id, LevelModule, LevelState, MomentDef, SeatDef, Spot, TextKey, WorldState } from "./contract";
import { onHerLane, spotsAround } from "./ground";
import { hasToLeave } from "./leaving";
import { elliWater, type Water } from "./melting";
import { locationAt } from "./place";
import { SETS, basketAfter } from "./setDown";
import { seatAhead } from "./sitting";

/** The bounds of a moment, as trial values in seconds. */
export const MOMENTS = Object.freeze({
  /** The longest a moment may hold Elli. */
  longest: 20,
  /** How far from where it would come in one looks for room, where Elli or something else stands there. */
  nudge: 3,
  /** The most of one frame that counts, so on a device that shows fewer frames it lasts as long, and the longest step it is taken on by at once. */
  frame: 0.25,
  step: 1 / 20,
  /** How far the camera goes from Elli at most, in metres, for a beat's `camera`: she stays in the picture. */
  aside: 5,
});

/** How long a moment lasts, in seconds: the same for every player, but for what its beats wait (`waits`). */
export const lengthOf = (moment: MomentDef): number => moment.beats.reduce((sum, b) => sum + b.seconds, 0);

/** A moment as it plays: which beat, and how far into it. */
export interface Staging {
  moment: Id;
  beat: number;
  /** Seconds into the beat. */
  at: number;
  /** Seconds since the moment began. */
  ran: number;
}

/** What a moment does as its clock moves on: who acts, what is said, and whether it is over. */
export interface Played {
  staging: Staging;
  company: Company;
  say: TextKey[];
  over: boolean;
}

/** The companions with their leaps over, each on the ground it came down on. One that came down where it can't stand, as in a ditch, is gone from the level. */
function landed(module: LevelModule, state: LevelState, company: Company): Walker[] {
  const ground = companyGround(module, state);
  return company.walkers.map((w): Walker => {
    if (!w.leap) return w;
    const down = w.leap.from.y - (w.leap.by.fall ?? 0);
    const y = ground.foot(w.x, w.z, down);
    return { ...w, y: y ?? down, leap: undefined, vanish: w.vanish ?? (y === null ? { seconds: 0, at: 0 } : undefined) };
  });
}

/** Where one that comes in at `spot` does so: there, or on the nearest clear ground to it where Elli or something else stands there. Null where there is none. */
function wayIn(module: LevelModule, state: LevelState, id: Id, spot: Spot, taken: readonly Part[]): Vec3 | null {
  const ground = companyGround(module, state);
  const height = heightIn(module, id);
  const at = { x: spot.x, y: ground.foot(spot.x, spot.z, spot.y ?? 0) ?? spot.y ?? 0, z: spot.z };
  if (freeAt(ground, at, height, taken, BODY.gap)) return at;
  const home = locationAt(module.locations, spot) ?? module.locations[0]!.id;
  for (const s of spotsAround(ground, at, MOMENTS.nudge)) if (!onHerLane(module, s, home) && freeAt(ground, s, height, taken, BODY.gap)) return { x: s.x, y: s.y, z: s.z };
  return null;
}

/** A spot far out the way someone on `seat` faces, to turn to on the way there. */
function outFrom(seat: SeatDef): Spot {
  const ahead = seatAhead(seat);
  return { x: seat.x + ahead.x * 100, z: seat.z + ahead.z * 100 };
}

/** Whom the things that glide in beat `beat` of a moment take along, and how far. */
function ridesIn(module: LevelModule, world: WorldState, moment: Id, beat: number): Map<Id, Vec3> {
  const from = glidingIn(module, world, { moment, beat, at: 0, ran: 0 });
  const rides = new Map<Id, Vec3>();
  for (const [id, g] of Object.entries(module.moments?.find((m) => m.id === moment)?.beats[beat]?.glides ?? {})) {
    const at = from[id];
    if (at) for (const who of g.with ?? []) rides.set(who, { x: g.to.x - at.x, y: (g.to.y ?? at.y) - at.y, z: g.to.z - at.z });
  }
  return rides;
}

/** The companions as beat `b` begins, `at` seconds ago: those it brings in, clear of `taken` and of one another, and what it gives each to do. `rides` is how far each is taken along. */
function begin(module: LevelModule, state: LevelState, company: Company, b: BeatDef, at: number, taken: readonly Part[], rides: ReadonlyMap<Id, Vec3>): Company {
  let walkers = landed(module, state, company);
  for (const [id, spot] of Object.entries(b.enter ?? {})) {
    // One already in the level, and not vanished, stays where it is.
    if (walkers.some((w) => w.id === id && !gone(w))) continue;
    walkers = walkers.filter((w) => w.id !== id);
    const from = wayIn(module, state, id, spot, [...taken, ...companyParts(module, { ...company, walkers })]);
    // With no room anywhere near, it comes in once the moment is over, as anyone who comes back does.
    if (from) walkers.push(enterWalker(id, from, b.walk?.[id] ?? b.face?.[id] ?? company.trail[company.trail.length - 1] ?? spot));
  }
  walkers = walkers.map((w): Walker => {
    // A walk goes on into the next beats until something else is asked of it. A turn lasts its beat.
    const goes = b.walk?.[w.id] || b.leap?.[w.id];
    const sit = b.sit?.[w.id] ?? (goes ? undefined : w.sit);
    const does = b.does?.[w.id] ?? (goes || b.sit?.[w.id] ? undefined : w.does);
    const next: Walker = { ...w, sit, does, face: sit ? outFrom(sit) : b.face?.[w.id] };
    if (b.clear?.includes(w.id) && !w.clear && !w.melt) next.clear = { seconds: b.seconds, at };
    if (b.melt?.[w.id] && !w.melt) next.melt = { seconds: b.seconds, at, to: b.melt[w.id]!, clears: next.clear === undefined };
    // Ice goes nowhere.
    if (goes || next.clear || next.melt) {
      next.walk = undefined;
      next.path = [];
      next.stuck = 0;
    }
    next.leap = b.leap?.[w.id] ? { from: { x: w.x, y: w.y, z: w.z }, by: b.leap[w.id]!, seconds: b.seconds, at } : undefined;
    if (b.walk?.[w.id]) next.walk = { to: b.walk[w.id]!, run: b.run === true, waited: b.waits !== undefined };
    if (b.vanish?.includes(w.id) && !w.vanish) next.vanish = { seconds: b.seconds, at };
    const by = rides.get(w.id);
    next.ride = by && { from: { x: w.x, y: w.y, z: w.z }, by, seconds: b.seconds, at, sit: next.sit, face: next.face };
    return next;
  });
  return { ...company, walkers };
}

/**
 * What a frame `seconds` long counts for in a moment, as steps to take it on by. `afresh` is the
 * first frame after a pause or a hidden page, which can bring all the time that lasted: no more of
 * it counts than of a short one.
 */
export function countedOf(seconds: number, afresh: boolean): number[] {
  const counts = Math.min(seconds, afresh ? MOMENTS.step : MOMENTS.frame);
  const n = Math.max(1, Math.ceil(counts / MOMENTS.step - 1e-9));
  return Array.from({ length: n }, () => counts / n);
}

/** The moment `id` as it begins, or null where the level has none. `taken` is where Elli and the movers stand, whom nobody comes in on. */
export function stage(module: LevelModule, state: LevelState, company: Company, id: Id, taken: readonly Part[] = []): Played | null {
  const def = module.moments?.find((m) => m.id === id);
  const first = def?.beats[0];
  if (!def || !first) return null;
  const staging: Staging = { moment: id, beat: 0, at: 0, ran: 0 };
  return { staging, company: begin(module, stagedState(module, state, staging), company, first, 0, taken, ridesIn(module, state.world, id, 0)), say: first.say === undefined ? [] : [first.say], over: false };
}

/**
 * The moment `dt` seconds on. The caller steps the company itself (./companions.ts `stepCompany`,
 * `staged`), by no more than `COMPANIONS.step` at once, so each beat starts from where the last left
 * them. However long a walk takes, the moment is over when its beats are. `taken` as for `stage`, and
 * where Elli is by it a beat that `waits` for her to step off some ground goes on.
 * `sets` is whether Elli is still at her basket, for which the beat waits.
 */
export function play(module: LevelModule, state: LevelState, company: Company, staging: Staging, dt: number, taken: readonly Part[] = [], sets = false): Played {
  const def = module.moments!.find((m) => m.id === staging.moment)!;
  let { beat, at } = staging;
  let c = company;
  const say: TextKey[] = [];
  at += dt;
  // A beat's last instant is the next one's first.
  while (beat < def.beats.length && at >= def.beats[beat]!.seconds - 1e-9) {
    if (sets && beat === staging.beat && at < def.beats[beat]!.seconds + SETS.waits) break;
    const { seconds, waits = 0, walk = {}, elli } = def.beats[beat]!;
    if (at < seconds + waits - 1e-9 && (hasToLeave(elli?.leaves, taken) || c.walkers.some((w) => w.walk && walk[w.id] && Math.hypot(w.x - w.walk.to.x, w.z - w.walk.to.z) > COMPANIONS.there))) break;
    // However long it waited, the next one begins now.
    at = Math.min(dt, Math.max(0, at - seconds));
    beat += 1;
    const next = def.beats[beat];
    if (!next) break;
    c = begin(module, stagedState(module, state, { ...staging, beat, at }), c, next, at, taken, ridesIn(module, state.world, staging.moment, beat));
    if (next.say !== undefined) say.push(next.say);
  }
  return { staging: { moment: staging.moment, beat, at, ran: staging.ran + dt }, company: c, say, over: beat >= def.beats.length };
}

/** The beats of `staging`'s moment from its first to the one it is in. */
const begun = (module: LevelModule, staging: Staging): readonly BeatDef[] => module.moments?.find((m) => m.id === staging.moment)?.beats.slice(0, staging.beat + 1) ?? [];

/**
 * `world` as it is shown in the moment: each object in the state the last beat to name it gave it, where
 * the last to say so put it, and all else as it is. The world itself doesn't change, so an interruption finds it as it was.
 */
export function shownIn(module: LevelModule, world: WorldState, staging: Staging): WorldState {
  const objects = { ...world.objects };
  let changed = false;
  const basket = module.basket?.object;
  begun(module, staging).forEach((b, i) => {
    // What she does with her basket in a beat is done as that is over.
    if (b.basket && basket !== undefined && i < staging.beat) {
      objects[basket] = basketAfter(module, objects[basket]!, b.basket.down);
      changed = true;
    }
    for (const [id, { state, at }] of Object.entries(b.objects ?? {})) {
      const was = objects[id];
      if (!was) continue;
      objects[id] = { ...was, state, ...(at && typeof was.place === "object" ? { place: { ...was.place, ...at } } : {}) };
      changed = true;
    }
  });
  return changed ? { ...world, objects } : world;
}

/** `state` as whoever walks in the moment finds it: a door that has opened in it lets them through, and one that has shut doesn't. */
export function stagedState(module: LevelModule, state: LevelState, staging: Staging | null): LevelState {
  if (!staging) return state;
  const kept = stagedStates.get(state);
  if (kept && kept.moment === staging.moment && kept.beat === staging.beat) return kept.state;
  const world = shownIn(module, state.world, staging);
  const now = world === state.world ? state : { ...state, world };
  stagedStates.set(state, { moment: staging.moment, beat: staging.beat, state: now });
  return now;
}
/** The last of them for each state, the same through a beat: the ground in a state is worked out once. */
const stagedStates = new WeakMap<LevelState, { moment: Id; beat: number; state: LevelState }>();

/** Where the things that have glided in the moment are now, by id: each from where `world` has it, beat after beat. */
export function glidingIn(module: LevelModule, world: WorldState, staging: Staging): Record<Id, Vec3> {
  const at: Record<Id, Vec3> = {};
  const put: Record<Id, Spot> = {};
  begun(module, staging).forEach((b, i) => {
    const u = i < staging.beat ? 1 : glideAt(staging.at / b.seconds);
    for (const [id, o] of Object.entries(b.objects ?? {})) {
      if (!o.at) continue;
      put[id] = o.at;
      // It has glided before, and is there no longer.
      if (at[id]) at[id] = { ...at[id]!, ...o.at };
    }
    for (const [id, { to }] of Object.entries(b.glides ?? {})) {
      const stood = world.objects[id]?.place;
      const place = typeof stood === "object" ? { ...stood, ...put[id] } : stood;
      const from = at[id] ?? (typeof place === "object" ? { x: place.x, y: place.y ?? 0, z: place.z } : null);
      if (from) at[id] = { x: from.x + (to.x - from.x) * u, y: from.y + ((to.y ?? from.y) - from.y) * u, z: from.z + (to.z - from.z) * u };
    }
  });
  return at;
}

/** How far what glides has taken Elli in the moment, or null where nothing has. */
export function carriedIn(module: LevelModule, world: WorldState, staging: Staging): Vec3 | null {
  let by: Vec3 | null = null;
  begun(module, staging).forEach((b, i) => {
    for (const [id, g] of Object.entries(b.glides ?? {})) {
      if (!g.elli) continue;
      const from = glidingIn(module, world, { ...staging, beat: i, at: 0 })[id];
      const to = glidingIn(module, world, i < staging.beat ? { ...staging, beat: i, at: b.seconds } : staging)[id];
      if (from && to) by = { x: (by?.x ?? 0) + to.x - from.x, y: (by?.y ?? 0) + to.y - from.y, z: (by?.z ?? 0) + to.z - from.z };
    }
  });
  return by;
}

/** The objects that glide in any of the level's moments. */
export const glidersOf = (module: LevelModule): ReadonlySet<Id> => new Set((module.moments ?? []).flatMap((m) => m.beats.flatMap((b) => Object.keys(b.glides ?? {}))));

/**
 * What Elli has in her hands: what `world` has her carry, unless the moment being staged, as `shown`
 * (`shownIn`), has it in a state it is hidden in, as a nail once it is struck home.
 */
export function heldIn(module: LevelModule, { carrying }: WorldState, shown: WorldState | null): Id | null {
  if (carrying === null || !shown) return carrying;
  const state = shown.objects[carrying]?.state;
  return state !== undefined && module.objects?.find((o) => o.id === carrying)?.hiddenIn?.includes(state) ? null : carrying;
}

/** The spot Elli watches in the moment, or null until a beat gives her one. */
export function watched(module: LevelModule, staging: Staging): Spot | null {
  return begun(module, staging).reduce<Spot | null>((at, b) => b.elli?.face ?? at, null);
}

/** The ground Elli steps off in the moment, or null until a beat has her. */
export function leavesIn(module: LevelModule, staging: Staging): Area | null {
  return begun(module, staging).reduce<Area | null>((now, b) => b.elli?.leaves ?? now, null);
}

/** How hard the place shakes as the beat the moment is in begins, from 0 to 1. */
export const shakeIn = (module: LevelModule, staging: Staging): number => begun(module, staging).at(-1)?.shake ?? 0;

/** The seat Elli sits on in the moment, or null until a beat gives her one. */
export function seatIn(module: LevelModule, staging: Staging): SeatDef | null {
  return begun(module, staging).reduce<SeatDef | null>((at, b) => b.elli?.sit ?? at, null);
}

/** How far Elli has turned to water in the moment, or null where no beat has her turn. */
export const waterIn = (module: LevelModule, staging: Staging): Water | null => elliWater(begun(module, staging), staging.at);

/** The passage the moment has spoken last, by id, or null. */
export const quoteIn = (module: LevelModule, staging: Staging): Id | null => begun(module, staging).reduce<Id | null>((now, b) => b.quote ?? now, null);

/** Whether the moment has the picture dark now. */
export const darkIn = (module: LevelModule, staging: Staging): boolean => begun(module, staging).at(-1)?.dark === true;

/** What the picture has left Elli for in the moment, or null while it is with her. */
export const awayIn = (module: LevelModule, staging: Staging | null): AwayDef | null =>
  staging && begun(module, staging).reduce<AwayDef | null>((now, b) => (b.away === undefined ? now : b.away), null);

/** How far along x and z the camera has gone from Elli at `her` for what the moment shows, once it is there: halfway, and none where no beat has said yet. */
export function asideFor(module: LevelModule, staging: Staging | null, her: { x: number; z: number }): { x: number; z: number } {
  const spot = staging && begun(module, staging).reduce<Spot | null>((at, b) => b.camera ?? at, null);
  if (!spot) return { x: 0, z: 0 };
  const [x, z] = [(spot.x - her.x) / 2, (spot.z - her.z) / 2];
  const share = Math.min(1, MOMENTS.aside / Math.max(Math.hypot(x, z), 1e-6));
  return { x: x * share, z: z * share };
}

/** The company as a moment ends: nobody walks any more, those who vanished or ran away as water are out of the level, and the rest stay as they are, sitting or clear as ice, until play goes on. */
export function settle(module: LevelModule, state: LevelState, company: Company): Company {
  const walkers = landed(module, state, company).filter((w) => !w.vanish && !w.melt).map((w): Walker => ({ ...w, walk: undefined, leap: undefined, ride: undefined, face: undefined, path: [], stuck: 0, trod: -Infinity }));
  return { ...company, walkers, file: company.file.filter((id) => walkers.some((w) => w.id === id)) };
}
