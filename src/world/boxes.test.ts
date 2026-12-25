import { Color } from "three";
import { describe, expect, it } from "vitest";
import { BOX_COLOUR, boxesGeometry } from "./boxes";

describe("boxes drawn as one", () => {
  it("keeps each box's place, size and colour", () => {
    const g = boxesGeometry([
      { at: [1, 2, 3], size: [0.2, 0.4, 0.6], colour: "#ff8000" },
      { at: [-1, 0, 0], size: [1, 1, 1] },
    ])!;
    const [p, c] = [g.getAttribute("position"), g.getAttribute("color")];
    expect(p.count).toBe(48);
    expect(g.index!.count / 3).toBe(24);
    const span = (from: number, get: (i: number) => number) => {
      const all = Array.from({ length: 24 }, (_, i) => get(from + i));
      return [Math.min(...all), Math.max(...all)];
    };
    for (const [from, axis, low, high] of [[0, "getX", 0.9, 1.1], [0, "getY", 1.8, 2.2], [0, "getZ", 2.7, 3.3], [24, "getX", -1.5, -0.5]] as const) {
      const [min, max] = span(from, (i) => p[axis](i));
      expect(min).toBeCloseTo(low);
      expect(max).toBeCloseTo(high);
    }
    for (const [from, colour] of [[0, "#ff8000"], [24, BOX_COLOUR]] as const) {
      const want = new Color(colour);
      for (let i = from; i < from + 24; i++) expect([c.getX(i), c.getY(i), c.getZ(i)].map((v, k) => Math.abs(v - want.toArray()[k]!) < 1e-6)).toEqual([true, true, true]);
    }
  });

  it("is nothing for no boxes", () => {
    expect(boxesGeometry([])).toBeNull();
  });
});
