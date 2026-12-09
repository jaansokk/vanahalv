// The time of day and its weather, which pick a scene's light (`./atmosphere`). Six times of day
// follow one another round the day, and none stands under a clear sky: each brings its own fog, mist
// or haze, and daytime comes only with fog or rain. Snow waits for the time of year. A walk starts at
// the player's own time of day (`./daylight`) and moves on in blocks of scenes (`./blocks`).
// `?time` and `?weather` in the address pin it for the whole walk, for development and screenshots,
// and with `?dev` the top bar and T change it until the next scene. Pure, so it can be tested.

/** The times of day, in the order they follow one another. Night is followed by early morning. */
export const TIMES_OF_DAY = ["early-morning", "sunrise", "daytime", "sunset", "evening", "night"] as const;

export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export const TIME_LABELS: Record<TimeOfDay, string> = {
  "early-morning": "Early morning",
  sunrise: "Sunrise",
  daytime: "Daytime",
  sunset: "Sunset",
  evening: "Evening",
  night: "Night",
};

/**
 * The weather a time of day comes with. Fog is the time of day's own air, its fog, mist or haze;
 * rain falls through it. Snow waits for the time of year.
 */
export const WEATHERS = ["fog", "rain"] as const;

export type Weather = (typeof WEATHERS)[number];

export const WEATHER_LABELS: Record<Weather, string> = {
  fog: "Fog",
  rain: "Rain",
};

/** A time of day with its weather: what picks a scene's light. */
export interface Moment {
  time: TimeOfDay;
  weather: Weather;
}

/** The light developer mode's gallery shows a model in: the dusk the clearing was first lit for. */
export const DEFAULT_MOMENT: Moment = { time: "sunset", weather: "fog" };

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return (TIMES_OF_DAY as readonly unknown[]).includes(value);
}

export function isWeather(value: unknown): value is Weather {
  return (WEATHERS as readonly unknown[]).includes(value);
}

/** What the page's address pins: a time of day, a weather, or both. */
export interface Pin {
  time: TimeOfDay | null;
  weather: Weather | null;
}

/**
 * The time of day and weather the page's address pins, `?time=night&weather=rain`, either or both,
 * or null when it pins neither. A value it doesn't know pins nothing. A pin holds the light for the
 * whole walk, so the time of day doesn't move on.
 */
export function readPin(search: string): Pin | null {
  const params = new URLSearchParams(search);
  const time = params.get("time");
  const weather = params.get("weather");
  const pin = { time: isTimeOfDay(time) ? time : null, weather: isWeather(weather) ? weather : null };
  return pin.time || pin.weather ? pin : null;
}

/** The time of day `step` after `time`, round the day: T in developer mode, Shift+T back. */
export function nextTime(time: TimeOfDay, step = 1): TimeOfDay {
  const n = TIMES_OF_DAY.length;
  const i = TIMES_OF_DAY.indexOf(time);
  return TIMES_OF_DAY[(((i + step) % n) + n) % n]!;
}
