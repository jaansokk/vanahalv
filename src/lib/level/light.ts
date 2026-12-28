// A level's light: the playthrough's time of day and weather, changed at story events and
// landmarks by the level's `lights`. It is worked out from the world and where Elli stands, never
// saved, so a restore and a resume bring back the light designed for that moment. Pure, so it can
// be tested. See ./README.md.

import type { Adjustment } from "../atmosphere";
import { TIMES_OF_DAY, isTimeOfDay, isWeather, type Moment, type TimeOfDay } from "../timeOfDay";
import type { Id, LevelContext, LevelModule, LevelState, LightDef, Place } from "./contract";
import { TURN } from "./daylight";
import { inArea } from "./place";

/** What a light's check reads: the world and Elli's feet. As state.ts gives behaviour, kept here so state.ts can use this file. */
export function contextAt(state: LevelState, at: Place | null): LevelContext {
  const solved = new Set(state.world.solved);
  return Object.freeze({ world: state.world, kept: state.kept, variation: state.variation, at, solved: (id: Id) => solved.has(id), sweep: () => null, companion: () => null });
}

/** The light at a moment of play: the time of day and weather, how much darker, how long its time of day takes to come, in seconds, and the lights that made it. */
export interface Lighting extends Moment {
  dim: number;
  over: number;
  by: Id[];
}

/** The darkest a light may make it. */
export const MAX_DIM = 0.8;

/** `steps` times of day after `time`, never past night. */
export function laterTime(time: TimeOfDay, steps: number): TimeOfDay {
  const i = TIMES_OF_DAY.indexOf(time);
  return TIMES_OF_DAY[Math.min(TIMES_OF_DAY.length - 1, Math.max(0, i + Math.round(steps)))]!;
}

/** The playthrough's own light, from its variations: daytime in fog unless they choose otherwise. */
export function playthroughMoment(state: LevelState): Moment {
  const { time, weather } = state.variation;
  return { time: isTimeOfDay(time) ? time : "daytime", weather: isWeather(weather) ? weather : "fog" };
}

/** Whether light `l` holds for `state` with Elli's feet at `feet`, or null when where she is isn't known. */
function holds(l: LightDef, state: LevelState, feet: Place | null): boolean {
  if (l.area && !(feet && inArea(l.area, feet))) return false;
  if (!l.active) return true;
  try {
    return l.active(contextAt(state, feet)) === true;
  } catch {
    return false;
  }
}

/**
 * The light for `state` with Elli's feet at `feet`: the playthrough's time and weather, then each of
 * the level's lights that holds, in order. A later light's time of day wins, `later` counting from
 * the playthrough's own, and the darkest dim holds. The weather is never changed.
 */
export function lightAt(module: LevelModule, state: LevelState, feet: Place | null): Lighting {
  const own = playthroughMoment(state);
  let time = own.time;
  let over: number = TURN.seconds;
  let dim = 0;
  const by: Id[] = [];
  for (const l of module.lights ?? []) {
    if (!holds(l, state, feet)) continue;
    if (l.time !== undefined && isTimeOfDay(l.time)) time = l.time;
    else if (l.later !== undefined) time = laterTime(own.time, l.later);
    if (l.time !== undefined || l.later !== undefined) over = l.over ?? TURN.seconds;
    dim = Math.max(dim, Math.min(MAX_DIM, Math.max(0, l.dim ?? 0)));
    by.push(l.id);
  }
  return { time, weather: own.weather, dim, over, by };
}

/** The same light, as a key that changes only when the light does. */
export const lightingKey = (l: Lighting): string => `${l.time}/${l.weather}/${l.dim}`;

/**
 * How a dim darkens the light, for the atmosphere: less sun and sky light, as in shade. The
 * atmosphere still keeps the sky from clearing (../atmosphere.ts `presetFor`).
 */
export function shade(dim: number): Adjustment | null {
  if (dim <= 0) return null;
  const d = Math.min(MAX_DIM, dim);
  return { scale: { keyIntensity: 1 - d, hemiIntensity: 1 - d * 0.6, bloom: 1 - d * 0.5 } };
}
