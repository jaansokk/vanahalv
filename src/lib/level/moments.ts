// Short staged moments: companions act for a set time while Elli stands still, and then what the
// moment was staged for takes effect, all of it at once. The clock here is the moment's own: only
// play that shows it moves it on, so a pause or a hidden page freezes it, and it lasts as long
// whatever motion the player asks for. Where it stands is never saved, so an interruption resumes
// before it or after it. Pure, so it can be tested. See ./README.md, Staged moments.

import { companyGround, enterWalker, type Company, type Walker } from "./companions";
import type { BeatDef, Id, LevelModule, LevelState, MomentDef, TextKey } from "./contract";

/** The bounds of a moment, as trial values in seconds. */
export const MOMENTS = Object.freeze({
  /** The longest a moment may hold Elli. */
  longest: 20,
});

/** How long a moment lasts, in seconds: the same for every player. */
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
    const y = ground.foot(w.x, w.z, w.leap.from.y);
    return { ...w, y: y ?? w.leap.from.y, leap: undefined, vanish: w.vanish ?? (y === null ? { seconds: 0, at: 0 } : undefined) };
  });
}

/** The companions as beat `b` begins, `at` seconds ago: what it gives each to do, and those it brings in. */
function begin(module: LevelModule, state: LevelState, company: Company, b: BeatDef, at: number): Company {
  const walkers: Walker[] = landed(module, state, company).map((w) => {
    // A walk goes on into the next beats until something else is asked of it. A turn lasts its beat.
    const next: Walker = { ...w, face: b.face?.[w.id] };
    if (b.walk?.[w.id] || b.leap?.[w.id]) {
      next.walk = undefined;
      next.path = [];
      next.stuck = 0;
    }
    next.leap = b.leap?.[w.id] ? { from: { x: w.x, y: w.y, z: w.z }, by: b.leap[w.id]!, seconds: b.seconds, at } : undefined;
    if (b.walk?.[w.id]) next.walk = { to: b.walk[w.id]!, run: b.run === true };
    if (b.vanish?.includes(w.id) && !w.vanish) next.vanish = { seconds: b.seconds, at };
    return next;
  });
  for (const [id, spot] of Object.entries(b.enter ?? {})) {
    const i = walkers.findIndex((w) => w.id === id);
    // One already in the level, and not vanished, stays where it is.
    if (i >= 0 && !(walkers[i]!.vanish && walkers[i]!.vanish!.at >= walkers[i]!.vanish!.seconds)) continue;
    const y = companyGround(module, state).foot(spot.x, spot.z, spot.y ?? 0) ?? spot.y ?? 0;
    const w = enterWalker(id, { x: spot.x, y, z: spot.z }, b.walk?.[id] ?? b.face?.[id] ?? company.trail[company.trail.length - 1] ?? spot);
    w.face = b.face?.[id];
    if (b.walk?.[id]) w.walk = { to: b.walk[id]!, run: b.run === true };
    if (i >= 0) walkers[i] = w;
    else walkers.push(w);
  }
  return { ...company, walkers };
}

/** The moment `id` as it begins, or null where the level has none. */
export function stage(module: LevelModule, state: LevelState, company: Company, id: Id): Played | null {
  const def = module.moments?.find((m) => m.id === id);
  const first = def?.beats[0];
  if (!def || !first) return null;
  return { staging: { moment: id, beat: 0, at: 0, ran: 0 }, company: begin(module, state, company, first, 0), say: first.say === undefined ? [] : [first.say], over: false };
}

/**
 * The moment `dt` seconds on. The caller steps the company itself (./companions.ts `stepCompany`,
 * `staged`), by no more than `COMPANIONS.step` at once, so each beat starts from where the last left
 * them. However long a walk takes, the moment is over when its beats are.
 */
export function play(module: LevelModule, state: LevelState, company: Company, staging: Staging, dt: number): Played {
  const def = module.moments!.find((m) => m.id === staging.moment)!;
  let { beat, at } = staging;
  let c = company;
  const say: TextKey[] = [];
  at += dt;
  // A beat's last instant is the next one's first.
  while (beat < def.beats.length && at >= def.beats[beat]!.seconds - 1e-9) {
    at = Math.max(0, at - def.beats[beat]!.seconds);
    beat += 1;
    const next = def.beats[beat];
    if (!next) break;
    c = begin(module, state, c, next, at);
    if (next.say !== undefined) say.push(next.say);
  }
  return { staging: { moment: staging.moment, beat, at, ran: staging.ran + dt }, company: c, say, over: beat >= def.beats.length };
}

/** The company as a moment ends: nobody acts any more, and those who vanished are out of the level. */
export function settle(module: LevelModule, state: LevelState, company: Company): Company {
  const walkers = landed(module, state, company).filter((w) => !w.vanish).map((w): Walker => ({ ...w, walk: undefined, leap: undefined, face: undefined, path: [], stuck: 0, trod: -Infinity }));
  return { ...company, walkers, file: company.file.filter((id) => walkers.some((w) => w.id === id)) };
}
