import { describe, expect, it } from "vitest";
import { starfield } from "./Stars";

describe("the dream's stars", () => {
  it("are strewn over the whole sky, at the depth they are drawn for, and the same each time", () => {
    const { at, size } = starfield(2000);
    const far = Array.from({ length: 2000 }, (_, i) => Math.hypot(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!));
    expect(Math.min(...far)).toBeGreaterThan(150);
    expect(Math.max(...far)).toBeLessThanOrEqual(180);
    expect(Math.min(...size)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...size)).toBeLessThanOrEqual(6);
    for (const axis of [0, 1, 2]) for (const way of [-1, 1]) expect(far.filter((_, i) => at[i * 3 + axis]! * way > 0).length).toBeGreaterThan(900);
    expect(starfield(2000)).toEqual({ at, size });
  });
});
