import { Color, SRGBColorSpace } from "three";
import { describe, expect, it } from "vitest";
import {
  AIR,
  DAYTIME_FOG,
  DREAM,
  TIMES,
  adjust,
  createLive,
  presetFor,
  rainy,
  showsClearSky,
  stepLive,
  type Adjustment,
  type Preset,
} from "./atmosphere";
import { DEFAULT_MOMENT, TIMES_OF_DAY, WEATHERS, type Moment } from "./timeOfDay";

const MOMENTS: Moment[] = TIMES_OF_DAY.flatMap((time) => WEATHERS.map((weather) => ({ time, weather })));
const hsl = (hex: string) => new Color(hex).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
// Lightness as the eye sees it, roughly: the sRGB value's luminance.
const lum = (hex: string) => {
  const c = new Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

// A stage of the kind the issue describes: more mist on a lakeshore, tinted towards the water.
const LAKESHORE: Adjustment = { scale: { mistOpacity: 1.5, fogDensity: 1.15 }, tint: { mistColor: ["#8fa3b8", 0.3] } };

describe("the presets for each time of day", () => {
  it("light each of the six times of day", () => {
    expect(Object.keys(TIMES).sort()).toEqual([...TIMES_OF_DAY].sort());
  });

  it("never show a clear sky, in any weather, with or without a stage", () => {
    for (const moment of MOMENTS) {
      expect(showsClearSky(presetFor(moment)), `${moment.time} in ${moment.weather}`).toBe(false);
      expect(showsClearSky(presetFor(moment, LAKESHORE)), `${moment.time} by the lake`).toBe(false);
    }
  });

  it("bring daytime only with low visibility, fog or rain", () => {
    for (const weather of WEATHERS) {
      const p = presetFor({ time: "daytime", weather });
      expect(p.fogDensity).toBeGreaterThanOrEqual(DAYTIME_FOG);
      expect(p.mistOpacity >= AIR.mistOpacity || p.rain === 1).toBe(true);
    }
  });

  it("keep the fog a little darker than the horizon", () => {
    for (const moment of MOMENTS) {
      const p = presetFor(moment);
      expect(lum(p.fogColor), `${moment.time} in ${moment.weather}`).toBeLessThan(lum(p.skyHorizon));
    }
  });

  it("raise the sun on the right of the side view and set it on the left, low behind the scene", () => {
    for (const p of [TIMES.sunrise, TIMES.sunset]) {
      const [x, y, z] = p.keyPosition;
      expect(z).toBeLessThan(0);
      expect(y / Math.hypot(x, z)).toBeLessThan(Math.tan((20 * Math.PI) / 180));
    }
    expect(TIMES.sunrise.keyPosition[0]).toBeGreaterThan(0);
    expect(TIMES.sunset.keyPosition[0]).toBeLessThan(0);
  });

  it("leave the stars to the dream, and the moon to the night", () => {
    expect(DREAM.stars).toBe(1);
    for (const moment of MOMENTS) expect(presetFor(moment).stars).toBe(0);
    for (const time of TIMES_OF_DAY) expect(TIMES[time].moon > 0).toBe(time === "night");
  });

  it("light a scene at sunset by default, the dusk the clearing was first lit for", () => {
    expect(presetFor(DEFAULT_MOMENT)).toBe(TIMES.sunset);
  });
});

describe("a showsClearSky check", () => {
  const clear: Preset = { ...TIMES.daytime, skyTop: "#3d7fd6", fogDensity: 0.03, mistOpacity: 0.3 };

  it("catches a clear blue sky, too little fog, or neither mist nor rain", () => {
    expect(showsClearSky(clear)).toBe(true);
    expect(showsClearSky({ ...TIMES.daytime, fogDensity: AIR.fogDensity / 2 })).toBe(true);
    expect(showsClearSky({ ...TIMES.daytime, mistOpacity: 0, rain: 0 })).toBe(true);
  });

  it("lets darkness or rain stand for the rest", () => {
    expect(showsClearSky({ ...clear, skyTop: "#06102a" })).toBe(false);
    expect(showsClearSky({ ...TIMES.daytime, mistOpacity: 0, rain: 1 })).toBe(false);
  });
});

describe("rain", () => {
  it("falls, and greys and darkens the light, keeping the fire's colour", () => {
    for (const time of TIMES_OF_DAY) {
      const dry = TIMES[time];
      const wet = rainy(dry);
      expect(wet.rain).toBe(1);
      expect(dry.rain).toBe(0);
      expect(hsl(wet.skyGlow).s).toBeLessThanOrEqual(hsl(dry.skyGlow).s);
      expect(lum(wet.skyHorizon)).toBeLessThan(lum(dry.skyHorizon));
      expect(wet.keyIntensity).toBeLessThan(dry.keyIntensity);
      expect(wet.fogDensity).toBeGreaterThan(dry.fogDensity);
      expect(wet.saturation).toBeLessThan(dry.saturation);
      expect(wet.fireColor).toBe(dry.fireColor);
    }
  });

  it("leaves the preset it starts from as it was", () => {
    const before = structuredClone(TIMES.evening);
    rainy(TIMES.evening);
    expect(TIMES.evening).toEqual(before);
  });
});

describe("adjust, for a stage", () => {
  it("scales numbers and tints colours of every time of day", () => {
    const base = TIMES["early-morning"];
    const p = adjust(base, LAKESHORE);
    expect(p.mistOpacity).toBeCloseTo(base.mistOpacity * 1.5);
    expect(p.fogDensity).toBeCloseTo(base.fogDensity * 1.15);
    expect(p.mistColor).not.toBe(base.mistColor);
    expect(p.skyTop).toBe(base.skyTop);
  });

  it("applies after the weather", () => {
    const wet = presetFor({ time: "night", weather: "rain" });
    expect(presetFor({ time: "night", weather: "rain" }, LAKESHORE).mistOpacity).toBeCloseTo(wet.mistOpacity * 1.5);
  });

  it("keeps the air at its floors", () => {
    const p = adjust(TIMES.sunset, { scale: { fogDensity: 0, mistOpacity: 0 } });
    expect(p.fogDensity).toBe(AIR.fogDensity);
    expect(p.mistOpacity).toBe(AIR.mistOpacity);
    expect(showsClearSky(p)).toBe(false);
  });

  it("can't clear the sky at any time of day: daytime keeps its fog and a clear blue is greyed", () => {
    const clearing: Adjustment = { scale: { fogDensity: 0.5, mistOpacity: 0 }, tint: { skyTop: ["#3d7fd6", 1] } };
    for (const moment of MOMENTS) {
      const p = presetFor(moment, clearing);
      expect(showsClearSky(p), `${moment.time} in ${moment.weather}`).toBe(false);
      if (moment.time === "daytime") expect(p.fogDensity).toBeGreaterThanOrEqual(DAYTIME_FOG);
    }
    // A dark sky stays as the stage tinted it.
    expect(presetFor({ time: "night", weather: "fog" }, { tint: { skyTop: ["#0a1430", 1] } }).skyTop).toBe("#0a1430");
  });

  it("leaves the preset it starts from as it was", () => {
    const before = structuredClone(TIMES.night);
    const p = adjust(TIMES.night, { tint: { skyTop: ["#ffffff", 0.2] } });
    p.keyPosition[0] = 99;
    expect(TIMES.night).toEqual(before);
  });
});

describe("stepLive", () => {
  it("converges on the target preset", () => {
    const live = createLive(DREAM);
    for (let i = 0; i < 200; i++) stepLive(live, TIMES.daytime, 0.1);
    expect(live.fogDensity).toBeCloseTo(TIMES.daytime.fogDensity, 5);
    expect(live.bloom).toBeCloseTo(TIMES.daytime.bloom, 5);
    expect(live.fogColor.getHexString()).toBe(TIMES.daytime.fogColor.slice(1));
  });

  it("eases rain and the moon in and out with the light", () => {
    const live = createLive(TIMES.night);
    stepLive(live, rainy(TIMES.daytime), 0.5);
    expect(live.rain).toBeCloseTo(0.5);
    expect(live.moon).toBeCloseTo(TIMES.night.moon / 2);
  });
});
