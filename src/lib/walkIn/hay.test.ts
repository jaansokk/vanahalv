import { describe, expect, it } from "vitest";
import { hayDepth, hayInside, hayStalks, hayTop, type HayHeap } from "./hay";

const corner: HayHeap = { x: 1, z: -2, wide: 2, long: 3, high: 2, floor: 0.4, corner: true };
const free: HayHeap = { x: 0, z: 0, wide: 0.5, long: 0.6, high: 0.6, floor: 0 };

describe("loose hay", () => {
  it("is highest at its middle, or in the corner it leans into, and ends at its foot", () => {
    for (const h of [corner, free]) {
      expect(hayDepth(h, h.x, h.z)).toBeCloseTo(1);
      expect(hayTop(h, h.x, h.z)).toBeGreaterThan(h.floor + 0.75 * h.high);
      expect(hayTop(h, h.x + h.wide * 1.2, h.z)).toBeLessThan(h.floor);
    }
    expect(hayTop(free, -0.7, 0)).toBeLessThan(0);
  });

  it("covers all sides of a heap that stands free, and none behind a corner's walls", () => {
    const spread = (h: HayHeap) => {
      const p = hayStalks(h, { step: 0.1 }).getAttribute("position");
      const xs = Array.from({ length: p.count }, (_, i) => p.getX(i));
      const zs = Array.from({ length: p.count }, (_, i) => p.getZ(i));
      const least = (l: number[]) => l.reduce((a, b) => Math.min(a, b));
      return { x: least(xs), z: least(zs) };
    };
    expect(spread(free).x).toBeLessThan(-0.4);
    expect(spread(free).z).toBeLessThan(-0.5);
    // A stalk's own width, and no more.
    expect(spread(corner).x).toBeGreaterThan(corner.x - 0.03);
    expect(spread(corner).z).toBeGreaterThan(corner.z - 0.03);
  });

  it("keeps loose stalks where they may lie, and never below the floor", () => {
    const beyond = (free_: boolean) => hayStalks(free, { beyond: 80, free: () => free_ }).getAttribute("position").count;
    expect(beyond(false)).toBeLessThan(beyond(true));
    const p = hayStalks(corner).getAttribute("position");
    for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeGreaterThan(corner.floor - 0.05);
  });

  it("draws nothing of its inside beyond the foot", () => {
    const p = hayInside(free, [12, 12]).getAttribute("position");
    expect(p.count).toBeGreaterThan(0);
    for (let i = 0; i < p.count; i++) expect(Math.abs(p.getX(i))).toBeLessThan(free.wide * 1.17);
  });
});
