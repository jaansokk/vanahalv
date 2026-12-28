// How a level's time of day turns into another: slowly, as an evening comes, whatever the level's
// events are. While it does the light is of several times of day at once, each with its share, and
// everything that follows the time of day is mixed by those shares: the sky, the painted plates, the
// fog and the mist, where the sun or the moon stands, and the windows. A second change that comes
// while the first goes on starts from the shares there are, so nothing ever jumps. A shade, a place's
// own air and the weather are no part of it and keep their own quicker pace. Pure, so it can be
// tested. See ./README.md, Light.

import type { TimeOfDay } from "../timeOfDay";

/** How long the light takes to turn into another time of day's, in seconds: unless the level says (`LightDef.over`), and at the least and the most. */
export const TURN = Object.freeze({ seconds: 20, least: 10, most: 120 });

/** The share of each time of day in the light, together 1. */
export type Shares = Readonly<Partial<Record<TimeOfDay, number>>>;

/** The light's time of day now, and the change it is in, if any. */
export interface Daylight {
  /** The time of day it is, or is turning into. */
  readonly to: TimeOfDay;
  readonly shares: Shares;
  /** The shares the change began with, how long it takes and how far into it it is, in seconds. */
  readonly from: Shares;
  readonly seconds: number;
  readonly at: number;
}

/** The light of one time of day, and nothing changing. */
export const daylightOf = (time: TimeOfDay): Daylight => ({ to: time, shares: { [time]: 1 }, from: {}, seconds: 0, at: 0 });

/** Whether the light is on its way to another time of day's. */
export const turning = (d: Daylight): boolean => d.at < d.seconds;

/** The light once `time` is to come, over `seconds`, from as it is now. The same if it is there or on its way. */
export function turnTo(d: Daylight, time: TimeOfDay, seconds: number = TURN.seconds): Daylight {
  if (d.to === time) return d;
  return { to: time, shares: d.shares, from: d.shares, seconds: Math.min(TURN.most, Math.max(TURN.least, seconds)), at: 0 };
}

/** Very slow at both ends: the eye takes the last of a fading light for a sudden dark otherwise. */
const smooth = (u: number): number => u * u * u * (u * (6 * u - 15) + 10);

/** The light `dt` seconds on. It sets off slowly and comes to rest slowly. */
export function stepDaylight(d: Daylight, dt: number): Daylight {
  if (!turning(d)) return d;
  const at = Math.min(d.seconds, d.at + Math.max(0, dt));
  if (at >= d.seconds) return daylightOf(d.to);
  const u = smooth(at / d.seconds);
  const shares: Partial<Record<TimeOfDay, number>> = {};
  for (const [time, share] of Object.entries(d.from) as [TimeOfDay, number][]) shares[time] = share * (1 - u);
  shares[d.to] = (shares[d.to] ?? 0) + u;
  return { ...d, shares, at };
}

/** `of` at each time of day, mixed by the shares of `light`: a time of day by itself is all of it. */
export function mixed(light: TimeOfDay | Shares, of: (time: TimeOfDay) => number): number {
  if (typeof light === "string") return of(light);
  let sum = 0;
  for (const [time, share] of Object.entries(light) as [TimeOfDay, number][]) sum += of(time) * share;
  return sum;
}
