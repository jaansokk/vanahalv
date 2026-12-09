// The time of day moves on through a walk like a day passing, instead of jumping from scene to scene.
// Decided by Jaan on 8 December 2026: a random two to five scenes play in the same time of day, then
// the next time of day follows, round the day, and so on. The walk starts at the player's own time of
// day (./daylight), and after that moves on in blocks whatever the real clock says. The block lengths
// and each block's weather, fog or rain, are drawn from the session's seed, which the service
// returns, so the same seed and starting time give the same walk, and the service's log, which keeps
// both, can replay it. A scene's time of day follows from its index alone, so it never changes within
// a scene: the game changes it during the move between scenes, under the veil. `?time` and `?weather`
// pin it for the whole walk instead, for screenshots and checks. Pure, so it can be tested.

import { mulberry32 } from "./random";
import { hash } from "./stages";
import { nextTime, type Moment, type Pin, type TimeOfDay, type Weather } from "./timeOfDay";

/** The fewest and the most scenes a time of day lasts. */
export const BLOCK_MIN = 2;
export const BLOCK_MAX = 5;

/** The chance that a block's weather is rain rather than fog. *Claude's choice, to revisit.* */
export const RAIN_CHANCE = 1 / 3;

/** A run of scenes in one time of day and weather: `scenes` scenes from the scene `first`. */
export interface Block {
  moment: Moment;
  first: number;
  scenes: number;
}

/**
 * The block of the scene `index` in a walk of the session `seed` that started at `start`. The
 * blocks follow one another round the day from `start`, each two to five scenes long, each with its
 * own weather. The draws use a stream of their own, so the backdrops drawn from the same seed don't
 * shape them.
 */
export function blockAt(seed: number, start: TimeOfDay, index: number): Block {
  const random = mulberry32(hash(`${seed}:time of day`));
  const at = Math.max(0, Math.floor(index));
  let first = 0;
  let time = start;
  for (;;) {
    const scenes = BLOCK_MIN + Math.floor(random() * (BLOCK_MAX - BLOCK_MIN + 1));
    const weather: Weather = random() < RAIN_CHANCE ? "rain" : "fog";
    if (at < first + scenes) return { moment: { time, weather }, first, scenes };
    first += scenes;
    time = nextTime(time);
  }
}

/** The light the walk starts in before its first scene, as the dream loads its plates: the start, in fog, unless pinned. */
export function startMoment(start: TimeOfDay, pin: Pin | null): Moment {
  return { time: pin?.time ?? start, weather: pin?.weather ?? "fog" };
}

/**
 * The time of day and weather of the scene `index`, from its block, or, when the address pins either,
 * the pinned moment for the whole walk: the pinned time of day or the walk's start, in the pinned
 * weather or fog.
 */
export function momentOf(seed: number, start: TimeOfDay, index: number, pin: Pin | null): Moment {
  return pin ? startMoment(start, pin) : blockAt(seed, start, index).moment;
}

/**
 * The time of day whose backdrops load ahead during the scene `index`: the next block's, from the
 * start of each block, so that its plates are ready when the time moves on under the veil. None while
 * a pin holds the light.
 */
export function aheadOf(seed: number, start: TimeOfDay, index: number, pin: Pin | null): TimeOfDay | null {
  return pin ? null : nextTime(blockAt(seed, start, index).moment.time);
}
