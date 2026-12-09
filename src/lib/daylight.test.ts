import { describe, expect, it } from "vitest";
import { clockSun, placeOfZone, playerTimeOfDay, sunAround, timeOfDayAt, timeOfSun, timeOfSuns, type Place, type Sun } from "./daylight";
import { TIMES_OF_DAY } from "./timeOfDay";

const MINUTE = 60_000;
const utc = (iso: string) => Date.parse(`${iso}Z`);
const minutesApart = (a: number, b: number) => Math.abs(a - b) / MINUTE;
const TALLINN = placeOfZone("Europe/Tallinn")!;
const LONGYEARBYEN = placeOfZone("Arctic/Longyearbyen")!;

function sunOf(at: number, place: Place): Sun {
  const sun = sunAround(at, place);
  if (typeof sun !== "object") throw new Error(`the sun is ${sun} all day`);
  return sun;
}

describe("placeOfZone", () => {
  it("places a time zone at its reference location in the time zone database", () => {
    expect(TALLINN).toEqual({ lat: 59.42, lon: 24.75 });
    expect(placeOfZone("America/New_York")).toEqual({ lat: 40.71, lon: -74.01 });
  });

  it("places an older name a browser can report at its zone's location", () => {
    expect(placeOfZone("Asia/Calcutta")).toEqual(placeOfZone("Asia/Kolkata"));
    expect(placeOfZone("Europe/Kiev")).toEqual(placeOfZone("Europe/Kyiv"));
    expect(placeOfZone("Asia/Calcutta")).not.toBeNull();
  });

  it("places the older name Chrome reports at that place, not at the zone the database links it to", () => {
    // The database links Pacific/Truk to Port Moresby, which keeps the same clock, but Chrome in
    // Chuuk reports Pacific/Truk, so it stands at Chuuk.
    expect(placeOfZone("Pacific/Truk")).toEqual(placeOfZone("Pacific/Chuuk"));
    expect(placeOfZone("Pacific/Truk")).not.toEqual(placeOfZone("Pacific/Port_Moresby"));
    expect(placeOfZone("Pacific/Ponape")).toEqual(placeOfZone("Pacific/Pohnpei"));
    expect(placeOfZone("Africa/Asmera")).toEqual(placeOfZone("Africa/Asmara"));
  });

  it("has no place for a zone with no location, or one it doesn't know", () => {
    expect(placeOfZone("UTC")).toBeNull();
    expect(placeOfZone("Etc/GMT-3")).toBeNull();
    expect(placeOfZone("Mars/Olympus_Mons")).toBeNull();
    expect(placeOfZone("")).toBeNull();
    expect(placeOfZone(undefined)).toBeNull();
  });
});

describe("sunAround", () => {
  it("works out sunrise and sunset to within a few minutes of the almanac", () => {
    // London at midsummer: 04:43 and 21:21 by its summer time, UTC+1.
    const london = sunOf(utc("2026-06-21T12:00"), placeOfZone("Europe/London")!);
    expect(minutesApart(london.rise, utc("2026-06-21T03:43"))).toBeLessThan(5);
    expect(minutesApart(london.set, utc("2026-06-21T20:21"))).toBeLessThan(5);
    // Tallinn at midsummer, 04:02 and 22:43 by its summer time, UTC+3, and at midwinter, 09:18 and
    // 15:21 by its winter time, UTC+2.
    const summer = sunOf(utc("2026-06-21T10:00"), TALLINN);
    expect(minutesApart(summer.rise, utc("2026-06-21T01:02"))).toBeLessThan(5);
    expect(minutesApart(summer.set, utc("2026-06-21T19:43"))).toBeLessThan(5);
    const winter = sunOf(utc("2026-12-21T10:00"), TALLINN);
    expect(minutesApart(winter.rise, utc("2026-12-21T07:18"))).toBeLessThan(5);
    expect(minutesApart(winter.set, utc("2026-12-21T13:21"))).toBeLessThan(5);
  });

  it("takes the solar day whose noon is nearest, late at night too", () => {
    const noon = sunOf(utc("2026-12-09T10:00"), TALLINN);
    expect(sunOf(utc("2026-12-09T21:30"), TALLINN)).toEqual(noon);
    expect(sunOf(utc("2026-12-09T00:30"), TALLINN)).toEqual(noon);
    expect(sunOf(utc("2026-12-10T00:30"), TALLINN).rise).toBeGreaterThan(noon.set);
  });

  it("says when the sun doesn't set or doesn't rise all day", () => {
    expect(sunAround(utc("2026-06-21T12:00"), LONGYEARBYEN)).toBe("up");
    expect(sunAround(utc("2026-12-09T12:00"), LONGYEARBYEN)).toBe("down");
    expect(sunAround(utc("2026-06-21T12:00"), placeOfZone("Antarctica/McMurdo")!)).toBe("down");
    expect(sunAround(utc("2026-12-21T12:00"), placeOfZone("Antarctica/McMurdo")!)).toBe("up");
  });
});

describe("timeOfSun", () => {
  const sun: Sun = { rise: utc("2026-12-09T07:00"), set: utc("2026-12-09T13:00") };
  const at = (base: number, minutes: number) => timeOfSun(base + minutes * MINUTE, sun);

  it("runs from night to early morning 90 minutes before sunrise, and to sunrise 30 minutes before it", () => {
    expect(at(sun.rise, -91)).toBe("night");
    expect(at(sun.rise, -90)).toBe("early-morning");
    expect(at(sun.rise, -31)).toBe("early-morning");
    expect(at(sun.rise, -30)).toBe("sunrise");
  });

  it("keeps sunrise and sunset for 30 minutes either side, with daytime between", () => {
    expect(at(sun.rise, 29)).toBe("sunrise");
    expect(at(sun.rise, 30)).toBe("daytime");
    expect(at(sun.set, -31)).toBe("daytime");
    expect(at(sun.set, -30)).toBe("sunset");
    expect(at(sun.set, 29)).toBe("sunset");
  });

  it("keeps evening for two hours after sunset's half hour, then night", () => {
    expect(at(sun.set, 30)).toBe("evening");
    expect(at(sun.set, 149)).toBe("evening");
    expect(at(sun.set, 150)).toBe("night");
  });

  it("goes from sunrise straight to sunset on a day shorter than an hour", () => {
    const short: Sun = { rise: utc("2026-12-09T10:00"), set: utc("2026-12-09T10:40") };
    const times = [-40, 0, 25, 35, 60, 80].map((m) => timeOfSun(short.rise + m * MINUTE, short));
    expect(times).toEqual(["early-morning", "sunrise", "sunrise", "sunset", "sunset", "evening"]);
  });
});

describe("timeOfDayAt", () => {
  // Tallinn's clock in December is UTC+2: on 9 December the sun rises about 09:05 and sets about 15:22.
  const tallinn = (clock: string) => timeOfDayAt(utc(`2026-12-09T${clock}`) - 2 * 60 * MINUTE, TALLINN, 120);

  it("follows the player's clock across sunrise and sunset where they are", () => {
    expect(tallinn("06:30")).toBe("night");
    expect(tallinn("08:15")).toBe("early-morning");
    expect(tallinn("09:10")).toBe("sunrise");
    expect(tallinn("12:00")).toBe("daytime");
    expect(tallinn("15:20")).toBe("sunset");
    expect(tallinn("16:45")).toBe("evening");
    expect(tallinn("20:00")).toBe("night");
    expect(tallinn("23:59")).toBe("night");
  });

  it("follows the sun in the southern summer, where midsummer is in December", () => {
    // Auckland's clock in December is UTC+13: the sun rises about 05:58 and sets about 20:39.
    const auckland = (clock: string) => timeOfDayAt(utc(`2026-12-21T${clock}`) - 13 * 60 * MINUTE, placeOfZone("Pacific/Auckland")!, 780);
    expect(auckland("05:00")).toBe("early-morning");
    expect(auckland("14:00")).toBe("daytime");
    expect(auckland("21:30")).toBe("evening");
    expect(auckland("23:30")).toBe("night");
  });

  it("keeps the evening after sunset past solar midnight on a short summer night", () => {
    // The Faroes' clock in June is UTC+1: the sun sets about 23:21 and rises about 03:36, and solar
    // midnight falls about 01:28, before the evening's two hours are up at 01:51.
    const faroe = (clock: string) => timeOfDayAt(utc(`2026-06-22T${clock}`) - 60 * MINUTE, placeOfZone("Atlantic/Faroe")!, 60);
    expect(faroe("01:20")).toBe("evening");
    expect(faroe("01:33")).toBe("evening");
    expect(faroe("01:50")).toBe("evening");
    expect(faroe("01:58")).toBe("night");
    expect(faroe("02:10")).toBe("early-morning");
    expect(faroe("03:40")).toBe("sunrise");
  });

  it("stands in fixed clock hours where the sun doesn't set, as in a polar summer", () => {
    // Longyearbyen's clock in June is UTC+2. The sun stays up, so sunrise is taken at 06:00 and sunset at 18:00.
    const polar = (clock: string) => timeOfDayAt(utc(`2026-06-21T${clock}`) - 2 * 60 * MINUTE, LONGYEARBYEN, 120);
    expect(sunAround(utc("2026-06-21T10:00"), LONGYEARBYEN)).toBe("up");
    expect(polar("03:00")).toBe("night");
    expect(polar("05:00")).toBe("early-morning");
    expect(polar("06:00")).toBe("sunrise");
    expect(polar("12:00")).toBe("daytime");
    expect(polar("18:00")).toBe("sunset");
    expect(polar("19:30")).toBe("evening");
    expect(polar("23:00")).toBe("night");
  });

  it("stands in fixed clock hours where the sun doesn't rise, as in a polar winter", () => {
    const polar = (clock: string) => timeOfDayAt(utc(`2026-12-09T${clock}`) - 60 * MINUTE, LONGYEARBYEN, 60);
    expect(polar("12:00")).toBe("daytime");
    expect(polar("18:10")).toBe("sunset");
    expect(polar("22:00")).toBe("night");
  });

  it("stands in fixed clock hours, by the player's clock, for a time zone with no location", () => {
    expect(timeOfDayAt(utc("2026-12-09T12:00"), null, 0)).toBe("daytime");
    expect(timeOfDayAt(utc("2026-12-09T12:00"), null, 9 * 60)).toBe("night");
    expect(timeOfDayAt(utc("2026-12-09T12:00"), null, -6 * 60)).toBe("sunrise");
  });
});

describe("timeOfSuns", () => {
  it("takes the time of day of whichever day has one, and night where none has", () => {
    const yesterday: Sun = { rise: utc("2026-06-21T02:00"), set: utc("2026-06-21T23:00") };
    const today: Sun = { rise: utc("2026-06-22T02:30"), set: utc("2026-06-22T23:00") };
    expect(timeOfSuns(utc("2026-06-22T00:40"), [yesterday, today])).toBe("evening");
    expect(timeOfSuns(utc("2026-06-22T01:15"), [yesterday, today])).toBe("early-morning");
    expect(timeOfSuns(utc("2026-06-22T12:00"), [yesterday, today])).toBe("daytime");
    expect(timeOfSuns(utc("2026-06-22T12:00"), [])).toBe("night");
  });

  it("lets the nearer sunrise or sunset win where two days' times overlap", () => {
    // Sunset at 23:50 and sunrise at 00:50: the evening and the next early morning overlap.
    const yesterday: Sun = { rise: utc("2026-06-21T00:40"), set: utc("2026-06-21T23:50") };
    const today: Sun = { rise: utc("2026-06-22T00:50"), set: utc("2026-06-22T23:50") };
    expect(timeOfSuns(utc("2026-06-22T00:05"), [yesterday, today])).toBe("sunset");
    expect(timeOfSuns(utc("2026-06-22T00:25"), [yesterday, today])).toBe("sunrise");
  });
});

describe("clockSun", () => {
  it("puts sunrise at 06:00 and sunset at 18:00 on the clock's own day", () => {
    // 23:30 UTC on 8 December is 01:30 on 9 December by a clock two hours ahead.
    expect(clockSun(utc("2026-12-08T23:30"), 120)).toEqual({ rise: utc("2026-12-09T04:00"), set: utc("2026-12-09T16:00") });
    expect(clockSun(utc("2026-12-09T23:30"), -300)).toEqual({ rise: utc("2026-12-09T11:00"), set: utc("2026-12-09T23:00") });
  });
});

describe("playerTimeOfDay", () => {
  it("reads the browser's clock and time zone", () => {
    expect(TIMES_OF_DAY).toContain(playerTimeOfDay(new Date(utc("2026-12-09T12:00"))));
  });
});
