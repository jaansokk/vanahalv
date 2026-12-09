import { describe, expect, it } from "vitest";
import { DEFAULT_MOMENT, TIMES_OF_DAY, nextTime, readMoment, type TimeOfDay } from "./timeOfDay";

describe("readMoment", () => {
  it("lights a scene at the default time of day without ?time or ?weather", () => {
    expect(readMoment("")).toEqual(DEFAULT_MOMENT);
    expect(readMoment("?fixtures&view=side")).toEqual(DEFAULT_MOMENT);
  });

  it("pins the time of day and its weather from the address", () => {
    expect(readMoment("?time=night&weather=rain")).toEqual({ time: "night", weather: "rain" });
    expect(readMoment("?fixtures&time=early-morning")).toEqual({ time: "early-morning", weather: "fog" });
    expect(readMoment("?weather=rain")).toEqual({ time: DEFAULT_MOMENT.time, weather: "rain" });
  });

  it("keeps the default for a value it doesn't know, never a clear sky", () => {
    expect(readMoment("?time=noon&weather=clear")).toEqual(DEFAULT_MOMENT);
    expect(readMoment("?weather=snow")).toEqual(DEFAULT_MOMENT);
    expect(readMoment("?time=Night")).toEqual(DEFAULT_MOMENT);
  });

  it("reads none of the parameters the site sends on to the text prototype", () => {
    expect(readMoment("?session=abc&seed=4&cohort=team&start=mjp00001.1")).toEqual(DEFAULT_MOMENT);
  });
});

describe("nextTime", () => {
  it("goes round the day in order, and back with a negative step", () => {
    expect(nextTime("early-morning")).toBe("sunrise");
    expect(nextTime("night")).toBe("early-morning");
    expect(nextTime("early-morning", -1)).toBe("night");
    expect(nextTime("sunset", -1)).toBe("daytime");
  });

  it("visits each of the six times of day once on the way round", () => {
    const seen: string[] = [];
    let t: TimeOfDay = TIMES_OF_DAY[0];
    for (let i = 0; i < TIMES_OF_DAY.length; i++) {
      seen.push(t);
      t = nextTime(t);
    }
    expect(seen).toEqual([...TIMES_OF_DAY]);
    expect(t).toBe(TIMES_OF_DAY[0]);
  });
});
