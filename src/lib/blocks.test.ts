import { describe, expect, it } from "vitest";
import { BLOCK_MAX, BLOCK_MIN, aheadOf, blockAt, momentOf, startMoment } from "./blocks";
import { fixtureDriver } from "./driver";
import { TIMES_OF_DAY, nextTime, type Moment, type TimeOfDay } from "./timeOfDay";

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 13);

/** The moments of the first `count` scenes of a walk. */
function walk(seed: number, start: TimeOfDay, count = 40): Moment[] {
  return Array.from({ length: count }, (_, i) => momentOf(seed, start, i, null));
}

/** The walk's moments in runs of the same moment, each with its length. */
function runs(moments: Moment[]): { moment: Moment; scenes: number }[] {
  const out: { moment: Moment; scenes: number }[] = [];
  for (const m of moments) {
    const last = out[out.length - 1];
    if (last && last.moment.time === m.time && last.moment.weather === m.weather) last.scenes += 1;
    else out.push({ moment: m, scenes: 1 });
  }
  return out;
}

describe("blockAt", () => {
  it("plays two to five scenes in one time of day, then moves to the next in order", () => {
    const lengths = new Set<number>();
    for (const seed of SEEDS) {
      const blocks = runs(walk(seed, "night"));
      // The last run may be cut short by the end of the walk.
      for (const b of blocks.slice(0, -1)) {
        expect(b.scenes).toBeGreaterThanOrEqual(BLOCK_MIN);
        expect(b.scenes).toBeLessThanOrEqual(BLOCK_MAX);
        lengths.add(b.scenes);
      }
      for (let i = 1; i < blocks.length; i++) expect(blocks[i]!.moment.time).toBe(nextTime(blocks[i - 1]!.moment.time));
    }
    expect([...lengths].sort()).toEqual([2, 3, 4, 5]);
  });

  it("goes round the day: night, early morning, sunrise, daytime, sunset, evening, then night again", () => {
    const times = runs(walk(SEEDS[0]!, "night", 60)).map((b) => b.moment.time);
    expect(times.slice(0, 7)).toEqual(["night", "early-morning", "sunrise", "daytime", "sunset", "evening", "night"]);
  });

  it("starts the walk at its starting time of day, whatever the seed", () => {
    for (const seed of SEEDS) for (const start of TIMES_OF_DAY) expect(blockAt(seed, start, 0).moment.time).toBe(start);
  });

  it("gives the same walk for the same seed and starting time", () => {
    for (const seed of SEEDS) expect(walk(seed, "sunrise")).toEqual(walk(seed, "sunrise"));
    // And another seed plays another walk, in the block lengths or the weather.
    const distinct = new Set(SEEDS.map((seed) => JSON.stringify(walk(seed, "sunrise", 12))));
    expect(distinct.size).toBeGreaterThan(SEEDS.length / 2);
  });

  it("draws the weather once per block, fog or rain, for every time of day", () => {
    let rain = 0;
    let blocks = 0;
    const rainy = new Set<TimeOfDay>();
    for (const seed of SEEDS) {
      for (const b of runs(walk(seed, "daytime", 30)).slice(0, -1)) {
        blocks += 1;
        expect(["fog", "rain"]).toContain(b.moment.weather);
        if (b.moment.weather === "rain") {
          rain += 1;
          rainy.add(b.moment.time);
        }
      }
    }
    expect([...rainy].sort()).toEqual([...TIMES_OF_DAY].sort());
    expect(rain / blocks).toBeGreaterThan(0.25);
    expect(rain / blocks).toBeLessThan(0.42);
  });

  it("keeps a block's weather throughout it", () => {
    for (const seed of SEEDS) {
      for (let i = 0; i < 30; i++) {
        const b = blockAt(seed, "evening", i);
        for (let j = b.first; j < b.first + b.scenes; j++) expect(blockAt(seed, "evening", j)).toEqual(b);
      }
    }
  });

  it("reads a scene index that isn't a whole number as the scene it falls in", () => {
    expect(blockAt(5, "sunset", -1)).toEqual(blockAt(5, "sunset", 0));
    expect(blockAt(5, "sunset", 2.7)).toEqual(blockAt(5, "sunset", 2));
  });
});

describe("momentOf", () => {
  it("holds a pinned moment for the whole walk", () => {
    for (let i = 0; i < 20; i++) {
      expect(momentOf(3, "sunrise", i, { time: "night", weather: "rain" })).toEqual({ time: "night", weather: "rain" });
      expect(momentOf(3, "sunrise", i, { time: "night", weather: null })).toEqual({ time: "night", weather: "fog" });
      expect(momentOf(3, "sunrise", i, { time: null, weather: "rain" })).toEqual({ time: "sunrise", weather: "rain" });
    }
  });

  it("never changes the time of day within a scene: a pick keeps the scene and its moment", async () => {
    const d = fixtureDriver();
    await d.start("sunset");
    const first = await d.goal("wit");
    if (first.phase !== "scene") throw new Error("expected the first scene");
    const option = first.spec.interactions[0]!.options[0]!.id;
    const picked = await d.pick(first.index, option);
    if (picked.phase !== "scene") throw new Error("expected the same scene");
    expect(picked.index).toBe(first.index);
    expect(momentOf(picked.seed, "sunset", picked.index, null)).toEqual(momentOf(first.seed, "sunset", first.index, null));
  });
});

describe("startMoment", () => {
  it("is the walk's start in fog, unless pinned", () => {
    expect(startMoment("evening", null)).toEqual({ time: "evening", weather: "fog" });
    expect(startMoment("evening", { time: null, weather: "rain" })).toEqual({ time: "evening", weather: "rain" });
    expect(startMoment("evening", { time: "night", weather: null })).toEqual({ time: "night", weather: "fog" });
  });
});

describe("aheadOf", () => {
  it("loads the next block's time of day ahead, from the start of each block", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      for (let i = 0; i < 20; i++) expect(aheadOf(seed, "night", i, null)).toBe(nextTime(momentOf(seed, "night", i, null).time));
    }
  });

  it("loads nothing ahead while a pin holds the light", () => {
    expect(aheadOf(3, "night", 0, { time: "night", weather: null })).toBeNull();
  });
});
