import { afterEach, describe, expect, it } from "vitest";
import { seen, steady } from "./steady";

describe("patterns too fine to see", () => {
  afterEach(() => steady(false));

  it("are drawn to their end in the game itself, however far off", () => {
    // A kilometre in one pixel, of the finest pattern there is, 52 cells in a metre.
    expect(seen.value.x).toBeGreaterThan(52_000);
  });

  it("are gone by about a cell in a pixel when they are to be steady, and come back after", () => {
    const before = seen.value.clone();
    steady(true);
    expect(seen.value.x).toBeLessThan(0.5);
    expect(seen.value.y).toBeLessThanOrEqual(1.2);
    steady(false);
    expect(seen.value).toEqual(before);
  });
});
