import { Color } from "three";
import { describe, expect, it } from "vitest";
import { COLOR_KEYS, NUMBER_KEYS, createLive, presetFor, stepLiveMixed, type LiveAtmosphere } from "../atmosphere";
import type { TimeOfDay } from "../timeOfDay";
import { TURN, daylightOf, mixed, stepDaylight, turnTo, turning, type Daylight } from "./daylight";
import { shade } from "./light";

const DT = 1 / 60;
const total = (d: Daylight) => Object.values(d.shares).reduce((a, b) => a + b, 0);
/** The whole light at `d`, as numbers. */
const lightOf = (live: LiveAtmosphere) => [...COLOR_KEYS.flatMap((k) => (live[k] as Color).toArray()), ...NUMBER_KEYS.map((k) => live[k]), ...live.keyPosition.toArray().map((v) => v / 40)];
const parts = (d: Daylight, dim = 0) => (Object.entries(d.shares) as [TimeOfDay, number][]).map(([time, share]) => [presetFor({ time, weather: "fog" }, shade(dim)), share] as const);
const furthest = (a: readonly number[], b: readonly number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

describe("a change of the time of day", () => {
  it("takes twenty seconds, or as long as a level says, and never under ten", () => {
    const takes = (seconds?: number) => {
      let d = turnTo(daylightOf("evening"), "sunset", seconds);
      let t = 0;
      while (turning(d)) t += (d = stepDaylight(d, DT)) && DT;
      return t;
    };
    expect(takes()).toBeCloseTo(20, 1);
    expect(takes(35)).toBeCloseTo(35, 1);
    expect(takes(1)).toBeCloseTo(TURN.least, 1);
    expect(TURN.least).toBe(10);
  });

  it("goes slowly and evenly, setting off and coming to rest without a jerk", () => {
    let d = turnTo(daylightOf("sunset"), "night");
    let last = 0;
    let pace = 0;
    while (turning(d)) {
      d = stepDaylight(d, DT);
      const u = d.shares.night!;
      expect(total(d)).toBeCloseTo(1);
      expect(u).toBeGreaterThanOrEqual(last);
      // Less than twice as fast as at an even pace, and never suddenly faster or slower.
      expect((u - last) / DT).toBeLessThan(1.88 / 20);
      expect(Math.abs((u - last) / DT - pace)).toBeLessThan(2e-3);
      pace = (u - last) / DT;
      last = u;
    }
    expect(d).toEqual(daylightOf("night"));
  });

  it("goes on from as it is when a second change begins during the first, or it turns back", () => {
    for (const next of ["night", "evening"] as const) {
      for (const after of [0.01, 5, 10, 19.9]) {
        let d = turnTo(daylightOf("evening"), "sunset");
        for (let t = 0; t < after; t += DT) d = stepDaylight(d, DT);
        const was = d.shares;
        d = stepDaylight(turnTo(d, next), DT);
        for (const time of ["evening", "sunset", "night"] as const) expect(d.shares[time] ?? 0).toBeCloseTo(was[time] ?? 0, 4);
        expect(total(d)).toBeCloseTo(1);
        while (turning(d)) d = stepDaylight(d, DT);
        expect(d).toEqual(daylightOf(next));
      }
    }
  });

  it("doesn't begin again while it is on its way there", () => {
    const d = stepDaylight(turnTo(daylightOf("evening"), "night"), 3);
    expect(turnTo(d, "night")).toBe(d);
  });

  it("mixes what follows the time of day by its shares", () => {
    const of = (t: TimeOfDay) => ({ evening: 0.2, night: 0 })[t as "evening"] ?? 1;
    expect(mixed("evening", of)).toBe(0.2);
    expect(mixed({ evening: 0.5, night: 0.5 }, of)).toBeCloseTo(0.1);
  });
});

describe("the light as it is seen through a change", () => {
  /** The light stepped as play steps it, and the most any part of it moved in a frame. */
  const play = (seconds: number, change: (t: number, d: Daylight) => { day: Daylight; dim?: number }) => {
    let day = daylightOf("evening");
    let dim = 0;
    const live = createLive(presetFor({ time: "evening", weather: "fog" }));
    const seen: { t: number; light: number[]; moved: number }[] = [];
    for (let t = 0; t < seconds; t += DT) {
      ({ day, dim = dim } = change(t, day));
      day = stepDaylight(day, DT);
      const was = lightOf(live);
      stepLiveMixed(live, parts(day, dim), 1 - Math.exp(-1.4 * DT));
      seen.push({ t, light: lightOf(live), moved: furthest(lightOf(live), was) });
    }
    return seen;
  };

  it("never jumps: not as it begins, when another begins, nor as it ends", () => {
    const seen = play(50, (t, d) => ({ day: t < 1 ? d : t < 9 ? turnTo(d, "sunset") : turnTo(d, "night") }));
    // The whole way from one light to the next at this pace would take more than five seconds.
    for (const s of seen) expect(s.moved).toBeLessThan(2.8 / 5 * DT);
    expect(furthest(seen[seen.length - 1]!.light, lightOf(createLive(presetFor({ time: "night", weather: "fog" }))))).toBeLessThan(0.01);
  });

  it("never moves a shadow: the light goes out where it stands before the next comes up elsewhere", () => {
    const from = { sunset: "evening", evening: "night", night: "sunset" } as const;
    for (const [time, next] of Object.entries(from) as [TimeOfDay, TimeOfDay][]) {
      const live = createLive(presetFor({ time, weather: "fog" }));
      const [was, is] = [time, next].map((t) => presetFor({ time: t, weather: "fog" }));
      let day = daylightOf(time);
      let dark = 0;
      for (let t = 0; t < 40; t += DT) {
        day = stepDaylight(turnTo(day, next, 25), DT);
        const [stood, shone] = [live.shadesFrom.clone(), live.keyIntensity];
        stepLiveMixed(live, parts(day), 1 - Math.exp(-1.4 * DT));
        if (!live.shadesFrom.equals(stood)) {
          expect(shone).toBeLessThan(0.02);
          dark++;
        }
      }
      expect(dark).toBe(1);
      expect(was!.keyPosition).not.toEqual(is!.keyPosition);
      expect(live.shadesFrom.toArray()).toEqual(is!.keyPosition);
      expect(live.keyIntensity).toBeCloseTo(is!.keyIntensity, 1);
    }
  });

  it("lets a shade fall at its own quicker pace meanwhile", () => {
    const with_ = play(8, (t, d) => ({ day: turnTo(d, "night"), dim: t > 3 ? 0.5 : 0 }));
    const without = play(8, (_, d) => ({ day: turnTo(d, "night") }));
    const at = (t: number) => Math.round(t / DT);
    expect(with_[at(2.9)]!.light).toEqual(without[at(2.9)]!.light);
    const key = COLOR_KEYS.length * 3 + NUMBER_KEYS.indexOf("keyIntensity");
    expect(with_[at(6)]!.light[key]! / without[at(6)]!.light[key]!).toBeCloseTo(0.5, 1);
  });
});
