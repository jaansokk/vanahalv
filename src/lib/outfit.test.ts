import { describe, expect, it } from "vitest";
import { FIGURES } from "./figure";
import { PAINT, booted } from "./outfit";

/** What each figure wears: the child her nightgown, the grown Elli her dark clothes. */
const OUTFITS = FIGURES.map((figure) => figure.outfit);

describe("what she wears", () => {
  it("is a nightgown on the child and the dark outfit on the grown Elli, each painted bare above the neck and at the hands", () => {
    expect(OUTFITS).toEqual(["dark", "nightgown"]);
    for (const outfit of OUTFITS) {
      const paint = PAINT[outfit];
      expect(paint.neck).toBeGreaterThan(1.4);
      expect(paint.neck).toBeLessThan(1.5);
      expect(paint.wrist).toBeGreaterThan(0.55);
      expect(paint.bootTop).toBeLessThan(paint.waist);
      for (const colour of [paint.top, paint.legs, paint.boots, paint.skin]) for (const c of colour) expect(c).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps the grown Elli's dark outfit as it was", () => {
    expect(PAINT.dark).toMatchObject({ top: [0.105, 0.078, 0.052], legs: [0.032, 0.031, 0.036], boots: [0.018, 0.014, 0.012], waist: 0.8, bootTop: 0.17, neck: 1.475, wrist: 0.645 });
  });

  it("leaves her legs bare under the nightgown, with boots to the calf", () => {
    expect(PAINT.nightgown.legs).toEqual(PAINT.nightgown.skin);
    expect(PAINT.nightgown.bootTop).toBeGreaterThan(PAINT.dark.bootTop);
  });

  it("paints no boots under real ones, and draws nothing of her below a height inside them", () => {
    const paint = booted(PAINT.nightgown, 0.21);
    expect(paint.hidden).toBe(0.21);
    // No height of her body is under the line her boots would be painted to.
    expect(paint.bootTop).toBeLessThan(-0.5);
    expect(paint).toMatchObject({ top: PAINT.nightgown.top, legs: PAINT.nightgown.legs, waist: PAINT.nightgown.waist, neck: PAINT.nightgown.neck, wrist: PAINT.nightgown.wrist });
    // The outfits as they are painted without real boots hide nothing.
    for (const outfit of OUTFITS) expect(PAINT[outfit].hidden).toBeUndefined();
    expect(PAINT.nightgown.bootTop).toBe(0.3);
  });
});
