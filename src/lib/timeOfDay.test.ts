import { describe, expect, it } from "vitest";
import { TIMES_OF_DAY, nextTime, readPin, type TimeOfDay } from "./timeOfDay";

describe("readPin", () => {
  it("pins nothing without ?time or ?weather, so the time of day moves on", () => {
    expect(readPin("")).toBeNull();
    expect(readPin("?fixtures&view=side")).toBeNull();
  });

  it("pins the time of day, its weather or both from the address", () => {
    expect(readPin("?time=night&weather=rain")).toEqual({ time: "night", weather: "rain" });
    expect(readPin("?fixtures&time=early-morning")).toEqual({ time: "early-morning", weather: null });
    expect(readPin("?weather=rain")).toEqual({ time: null, weather: "rain" });
  });

  it("pins nothing with a value it doesn't know, never a clear sky", () => {
    expect(readPin("?time=noon&weather=clear")).toBeNull();
    expect(readPin("?weather=snow")).toBeNull();
    expect(readPin("?time=Night")).toBeNull();
    expect(readPin("?time=noon&weather=rain")).toEqual({ time: null, weather: "rain" });
  });

  it("reads none of the parameters the site sends on to the text prototype", () => {
    expect(readPin("?session=abc&seed=4&cohort=team&start=mjp00001.1")).toBeNull();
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
