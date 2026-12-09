// The player's own time of day, which a walk starts in. Decided by Jaan on 8 December 2026: unless
// the state of play directs otherwise, a walk starts at the player's actual time of day, judged from
// the real sunrise and sunset. To keep it private and free of permission prompts, the game reads only
// the browser's clock and time zone, places the player at the zone's reference location from the time
// zone database (./zones), and works out sunrise and sunset here. There is no geolocation prompt, and
// no location is sent anywhere: only the resulting time of day. A time zone spans a few hundred
// kilometres, so sunrise can be off by some minutes, which doesn't matter here. Where the sun doesn't
// rise or set that day, as in a polar winter or summer, or the zone has no location, as UTC, fixed
// clock hours stand in. Pure, apart from `playerTimeOfDay`, which reads the browser's clock.

import type { TimeOfDay } from "./timeOfDay";
import { ZONE_PLACES } from "./zones";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Where the sun is worked out for: latitude and longitude in degrees, north and east positive. */
export interface Place {
  lat: number;
  lon: number;
}

/** Sunrise and sunset, in ms since 1970 like `Date.now()`. */
export interface Sun {
  rise: number;
  set: number;
}

/** The sun's day: when it rises and sets, or "up" all day, as in a polar summer, or "down", as in a polar winter. */
export type SunDay = Sun | "up" | "down";

/** The reference location of a time zone, such as `Europe/Tallinn`, or null for one with none, such as `UTC`. */
export function placeOfZone(zone: string | null | undefined): Place | null {
  const at = zone ? ZONE_PLACES[zone] : undefined;
  return at ? { lat: at[0], lon: at[1] } : null;
}

const rad = Math.PI / 180;
const J1970 = 2440587.5;
const J2000 = 2451545;

/**
 * Sunrise and sunset of the solar day whose noon is nearest `at`, at `place`, by the sunrise
 * equation, to within a minute or two away from the poles. Sunrise and sunset are when the top of
 * the sun meets the horizon, allowing for refraction.
 */
export function sunAround(at: number, place: Place): SunDay {
  const julian = at / DAY + J1970;
  // The days since 2000 of the solar noon nearest `at`, and its mean solar time.
  const n = Math.round(julian - J2000 + place.lon / 360);
  const mean = n - place.lon / 360;
  const anomaly = (357.5291 + 0.98560028 * mean) % 360;
  const centre = 1.9148 * Math.sin(anomaly * rad) + 0.02 * Math.sin(2 * anomaly * rad) + 0.0003 * Math.sin(3 * anomaly * rad);
  const ecliptic = (anomaly + centre + 180 + 102.9372) % 360;
  const noon = J2000 + mean + 0.0053 * Math.sin(anomaly * rad) - 0.0069 * Math.sin(2 * ecliptic * rad);
  const declination = Math.asin(Math.sin(ecliptic * rad) * Math.sin(23.4397 * rad));
  const cosHour = (Math.sin(-0.833 * rad) - Math.sin(place.lat * rad) * Math.sin(declination)) / (Math.cos(place.lat * rad) * Math.cos(declination));
  if (cosHour > 1) return "down";
  if (cosHour < -1) return "up";
  const half = Math.acos(cosHour) / rad / 360;
  return { rise: (noon - half - J1970) * DAY, set: (noon + half - J1970) * DAY };
}

/** Minutes before sunrise that early morning begins. */
export const EARLY_MORNING_MINUTES = 90;
/** Sunrise and sunset each last this many minutes either side of the moment itself. */
export const TWILIGHT_MINUTES = 30;
/** Minutes that evening lasts, after sunset. */
export const EVENING_MINUTES = 120;

/**
 * The time of day at `at`, against the day's sunrise and sunset: early morning from 90 minutes
 * before sunrise, sunrise for 30 minutes either side of it, then daytime, sunset for 30 minutes
 * either side of it, evening for two hours after that, and night for the rest. *Claude's proposal,
 * adopted on 9 December 2026.*
 */
export function timeOfSun(at: number, sun: Sun): TimeOfDay {
  const fromRise = (at - sun.rise) / MINUTE;
  const fromSet = (at - sun.set) / MINUTE;
  if (fromRise < -EARLY_MORNING_MINUTES) return "night";
  if (fromRise < -TWILIGHT_MINUTES) return "early-morning";
  if (fromRise < TWILIGHT_MINUTES) return "sunrise";
  if (fromSet < -TWILIGHT_MINUTES) return "daytime";
  if (fromSet < TWILIGHT_MINUTES) return "sunset";
  if (fromSet < TWILIGHT_MINUTES + EVENING_MINUTES) return "evening";
  return "night";
}

/** The clock hours that stand in for sunrise and sunset where the sun doesn't rise or set, or the place is unknown. */
export const CLOCK_SUNRISE_HOUR = 6;
export const CLOCK_SUNSET_HOUR = 18;

/** Sunrise and sunset at fixed clock hours, on the clock's day at `at`, for a clock `offset` minutes ahead of UTC. */
export function clockSun(at: number, offset: number): Sun {
  const local = at + offset * MINUTE;
  const midnight = Math.floor(local / DAY) * DAY - offset * MINUTE;
  return { rise: midnight + CLOCK_SUNRISE_HOUR * HOUR, set: midnight + CLOCK_SUNSET_HOUR * HOUR };
}

/**
 * The time of day at `at` against the sunrises and sunsets of the days around it. Near solar midnight
 * the evening after one day's sunset, or the early morning before the next day's sunrise, can still
 * hold, so each day is asked, and night holds only where none has its own time of day. Where two
 * days' times overlap, as on a short summer night far north, the one whose sunrise or sunset is
 * nearest wins.
 */
export function timeOfSuns(at: number, suns: readonly Sun[]): TimeOfDay {
  let best: { time: TimeOfDay; distance: number } | null = null;
  for (const sun of suns) {
    const time = timeOfSun(at, sun);
    if (time === "night") continue;
    const distance = Math.min(Math.abs(at - sun.rise), Math.abs(at - sun.set));
    if (!best || distance < best.distance) best = { time, distance };
  }
  return best?.time ?? "night";
}

/**
 * The time of day at `at` for a player at `place`, whose clock is `offset` minutes ahead of UTC,
 * against the sun of the day and of the days either side of it. Where the sun doesn't rise or set
 * that day, or the place is unknown, fixed clock hours stand in: sunrise at 06:00 and sunset at 18:00
 * by the player's clock.
 */
export function timeOfDayAt(at: number, place: Place | null, offset: number): TimeOfDay {
  const today = place ? sunAround(at, place) : null;
  if (typeof today !== "object" || today === null) return timeOfSun(at, clockSun(at, offset));
  const around = [sunAround(at - DAY, place!), today, sunAround(at + DAY, place!)];
  return timeOfSuns(at, around.filter((sun): sun is Sun => typeof sun === "object"));
}

/** The browser's time zone, such as `Europe/Tallinn`, or null if it doesn't say. */
function browserZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/** The player's time of day now, from the browser's clock and time zone. Nothing leaves the browser. */
export function playerTimeOfDay(now: Date = new Date()): TimeOfDay {
  return timeOfDayAt(now.getTime(), placeOfZone(browserZone()), -now.getTimezoneOffset());
}
