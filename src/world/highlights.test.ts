// No highlight may blind, and no number the frame can't hold may reach the bloom, whatever is drawn.
// That the shaders keep to it is in ./gpu/lit.test.ts.

import { describe, expect, it } from "vitest";
import { HIGHLIGHT, LAMPLIGHT, highlightAt, softened } from "./highlights";

describe("how bright a highlight is", () => {
  it("leaves an ordinary one alone and never passes its most, even from the sharpest", () => {
    for (const l of [0, 0.1, 0.5, HIGHLIGHT.knee]) expect(highlightAt(l)).toBe(l);
    for (const l of [1, 5, 91, 5000, 1e9]) {
      expect(highlightAt(l)).toBeGreaterThan(HIGHLIGHT.knee);
      expect(highlightAt(l)).toBeLessThanOrEqual(HIGHLIGHT.most);
    }
  });

  it("grows smoothly, with no step or kink where the limit begins", () => {
    const { knee } = HIGHLIGHT;
    let last = 0;
    for (let l = 0.01; l < 12; l += 0.01) {
      expect(highlightAt(l)).toBeGreaterThan(last);
      last = highlightAt(l);
    }
    const slope = (l: number) => (highlightAt(l + 1e-5) - highlightAt(l)) / 1e-5;
    expect(slope(knee + 1e-6)).toBeCloseTo(slope(knee - 1e-4), 2);
  });
});

describe("how bright a lamp close by lights something", () => {
  it("is no brighter than white, however near the lamp, and as before further off", () => {
    expect(LAMPLIGHT.most).toBeLessThan(1);
    expect(softened(0.3, LAMPLIGHT)).toBe(0.3);
    // A nightgown 20 cm from a strong lamp, where three has it at some 75.
    expect(softened(75, LAMPLIGHT)).toBeLessThanOrEqual(LAMPLIGHT.most);
  });
});
