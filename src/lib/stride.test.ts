import { describe, expect, it } from "vitest";
import { between, LEAP, strideAt, strideOf } from "./stride";

describe("the stride of a figure without clips", () => {
  it("leaves a figure that stands as it is", () => {
    const { left, right, drop } = strideAt(1, 0, 1.6);
    for (const angle of [left.thigh, left.knee, left.arm, right.thigh, right.knee, right.arm, drop]) expect(angle).toBeCloseTo(0);
  });

  it("swings the legs one against the other, and each arm against its leg", () => {
    const { left, right } = strideAt(Math.PI / 2, 1.1, 1.6);
    expect(left.thigh).toBeGreaterThan(0.2);
    expect(right.thigh).toBeCloseTo(-left.thigh);
    expect(left.arm).toBeLessThan(0);
    expect(right.arm).toBeGreaterThan(0);
  });

  it("goes from a stride into a leap and back by degrees", () => {
    const run = strideAt(0.4, 2.8, 1.6);
    expect(between(run, LEAP, 0)).toEqual(run);
    expect(between(run, LEAP, 1).left.thigh).toBeCloseTo(LEAP.left.thigh);
    expect(between(run, LEAP, 0.5).right.arm).toBeCloseTo((run.right.arm + LEAP.right.arm) / 2);
    // In the air the feet needn't reach the ground.
    expect(LEAP.drop).toBe(0);
  });

  it("bends the knee of the leg that comes forward, and lengthens as it goes faster", () => {
    const { left, right } = strideAt(0, 1.1, 1.6);
    expect(left.knee).toBeGreaterThan(0.3);
    expect(right.knee).toBe(0);
    expect(strideOf(2.8, 1.6)).toBeGreaterThan(strideOf(1.1, 1.6));
    expect(strideAt(0, 2.8, 1.6).left.knee).toBeGreaterThan(left.knee);
    for (const speed of [1, 3, 6]) expect(Math.abs(strideAt(Math.PI / 2, speed, 1.6).left.thigh)).toBeLessThan(0.7);
  });
});
