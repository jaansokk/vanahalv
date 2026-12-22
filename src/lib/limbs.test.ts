import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { insideLimb, limbAt, limbOf, outOfLimb } from "./limbs";
import { Tubes } from "./tube";

/** Points on a rod along y from 0 down to -1: 0.1 wide and 0.2 deep at the top, half that at the bottom, its middle 0.05 ahead. */
function rod(): number[] {
  const points: number[] = [];
  for (let n = 0; n <= 20; n++) {
    const less = 1 - n / 40;
    for (let k = 0; k < 24; k++) {
      const angle = (k / 24) * Math.PI * 2;
      points.push(Math.cos(angle) * 0.1 * less, -n / 20, 0.05 + Math.sin(angle) * 0.2 * less);
    }
  }
  return points;
}

describe("a limb measured from points", () => {
  const limb = limbOf(7, new Vector3(0, 0, 0), new Vector3(0, -1, 0), new Vector3(1, 0, 0), rod(), 6);

  it("follows the line it is measured along, from the first point to the last", () => {
    expect(limb.bone).toBe(7);
    expect(limb.axis.toArray()).toEqual([0, -1, 0]);
    expect(limb.start).toBeCloseTo(0);
    expect(limb.start + limb.step * 5).toBeCloseTo(1);
  });

  it("is as wide and as deep as the points near each place along it, about their own middle", () => {
    const top = limbAt(limb, 0);
    expect(top.across).toBeCloseTo(0.1, 2);
    expect(top.along).toBeCloseTo(0.2, 2);
    expect(top.centre.z).toBeCloseTo(0.05, 3);
    // A station is measured from the points either side of it too, so on a rod that narrows it is as wide as the rod a little higher up.
    const low = limbAt(limb, 1);
    expect(low.across).toBeGreaterThanOrEqual(0.05);
    expect(low.across).toBeLessThan(0.065);
    expect(low.along).toBeGreaterThanOrEqual(0.1);
    expect(low.along).toBeLessThan(0.13);
  });

  it("holds every point it was measured from, and a sphere holds all of it", () => {
    const points = rod();
    for (let i = 0; i < points.length; i += 3) {
      expect(insideLimb(limb, points[i]!, points[i + 1]!, points[i + 2]!, 0.001)).toBe(true);
      expect(new Vector3(points[i]!, points[i + 1]!, points[i + 2]!).distanceTo(limb.centre)).toBeLessThan(limb.reach);
    }
  });

  it("knows inside from outside, with a margin, and is rounded off past its ends", () => {
    expect(insideLimb(limb, 0, -0.5, 0.05)).toBe(true);
    expect(insideLimb(limb, 0.2, -0.5, 0.05)).toBe(false);
    expect(insideLimb(limb, 0.095, -0.5, 0.05)).toBe(false);
    expect(insideLimb(limb, 0.095, -0.5, 0.05, 0.02)).toBe(true);
    // Past the top: inside just above its middle, outside further up, and outside off to a side.
    expect(insideLimb(limb, 0, 0.05, 0.05)).toBe(true);
    expect(insideLimb(limb, 0, 0.12, 0.05)).toBe(false);
    expect(insideLimb(limb, 0.09, 0.05, 0.05)).toBe(false);
  });

  it("moves a point inside it straight out to its surface, and leaves a point outside alone", () => {
    const point = [0.03, -0.5, 0.05];
    expect(outOfLimb(limb, point, 0.01)).toBe(true);
    expect(point[1]).toBeCloseTo(-0.5);
    expect(point[2]).toBeCloseTo(0.05);
    // The rod is 0.075 wide here, and the limb a little wider.
    expect(point[0]).toBeGreaterThan(0.075 + 0.01);
    expect(point[0]).toBeLessThan(0.09 + 0.01);
    expect(insideLimb(limb, point[0]!, point[1]!, point[2]!)).toBe(false);
    const far = [0.3, -0.5, 0.05];
    expect(outOfLimb(limb, far, 0.01)).toBe(false);
    expect(far).toEqual([0.3, -0.5, 0.05]);
  });
});

describe("a garment built of rings", () => {
  it("keeps each point's four largest shares, adding up to 1, and joins rings with faces that face outwards", () => {
    const tubes = new Tubes();
    const ring = (y: number) =>
      tubes.ring(
        Array.from({ length: 8 }, (_, k) => [Math.sin((k * Math.PI) / 4), y, Math.cos((k * Math.PI) / 4)] as const),
        [0.2, 0.3, 0.4],
        () => [
          [3, 0.5],
          [4, 0.3],
          [5, 0.1],
          [6, 0.05],
          [7, 0.05],
          [8, 0],
        ],
      );
    const [top, low] = [ring(1), ring(0)];
    tubes.join(top, low, 8);
    tubes.cap(low, 8, tubes.point([0, 0, 0], [0, 0, 0], [[3, 1]]), true);
    expect(tubes.points).toBe(17);
    expect(tubes.corners).toBe(8 * 6 + 8 * 3);
    const geometry = tubes.geometry();
    const skinIndex = geometry.getAttribute("skinIndex");
    const skinWeight = geometry.getAttribute("skinWeight");
    expect([0, 1, 2, 3].map((k) => skinIndex.getComponent(0, k))).toEqual([3, 4, 5, 6]);
    expect([0, 1, 2, 3].reduce((sum, k) => sum + skinWeight.getComponent(0, k), 0)).toBeCloseTo(1, 5);
    expect(skinWeight.getComponent(0, 0)).toBeCloseTo(0.5 / 0.95, 5);
    expect(geometry.getAttribute("color").getY(3)).toBeCloseTo(0.3);
    // The wall faces away from the middle, and the cap under it faces down.
    const position = geometry.getAttribute("position");
    const index = geometry.getIndex()!;
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (let f = 0; f < index.count; f += 3) {
      a.fromBufferAttribute(position, index.getX(f));
      b.fromBufferAttribute(position, index.getX(f + 1));
      c.fromBufferAttribute(position, index.getX(f + 2));
      n.crossVectors(b.clone().sub(a), c.clone().sub(a));
      if (f < 48) expect(n.x * (a.x + b.x + c.x) + n.z * (a.z + b.z + c.z)).toBeGreaterThan(0);
      else expect(n.y).toBeLessThan(0);
    }
  });
});
