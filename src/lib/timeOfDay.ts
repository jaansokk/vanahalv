// The time of day and its weather, which pick a scene's light (`./atmosphere`). Six times of day
// follow one another round the day, and none stands under a clear sky: each brings its own fog, mist
// or haze, and daytime comes only with fog or rain. Snow waits for the time of year. Until the game
// moves the time of day on by itself, `?time` and `?weather` in the address pin it, for development
// and screenshots, and with `?dev` the top bar and T change it. Pure, so it can be tested.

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

/**
 * The light a scene stands in until the game moves the time of day on by itself: the dusk the
 * clearing was first lit for.
 */
export const DEFAULT_MOMENT: Moment = { time: "sunset", weather: "fog" };

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return (TIMES_OF_DAY as readonly unknown[]).includes(value);
}

export function isWeather(value: unknown): value is Weather {
  return (WEATHERS as readonly unknown[]).includes(value);
}

/**
 * The moment the page's address pins, `?time=night&weather=rain`, with the default for either that
 * is missing or unknown.
 */
export function readMoment(search: string, fallback: Moment = DEFAULT_MOMENT): Moment {
  const params = new URLSearchParams(search);
  const time = params.get("time");
  const weather = params.get("weather");
  return {
    time: isTimeOfDay(time) ? time : fallback.time,
    weather: isWeather(weather) ? weather : fallback.weather,
  };
}

/** The time of day `step` after `time`, round the day: T in developer mode, Shift+T back. */
export function nextTime(time: TimeOfDay, step = 1): TimeOfDay {
  const n = TIMES_OF_DAY.length;
  const i = TIMES_OF_DAY.indexOf(time);
  return TIMES_OF_DAY[(((i + step) % n) + n) % n]!;
}
