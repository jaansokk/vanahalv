// Fieldstone walls: stones that stay on their face and out of its openings, and a wall that closes.
import { describe, expect, it } from "vitest";
import { INSIDE, OUTSIDE, arch, brickSurround, mortarWall, offOpening, stones, type WallFrame } from "./stonework";

const flat: WallFrame = (u, y, w) => [u, y, w];
const door = { from: 1, to: 3, bottom: 0, foot: 1.4, crown: 1.9 };
const points = (g: { getAttribute(name: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } }) => {
  const p = g.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
};

describe("a wall of stones", () => {
  it.each([OUTSIDE, INSIDE])("fits its stones with a tenth to a fifth left for joints, inside its edges and clear of its opening", (lay) => {
    const free = offOpening(door);
    const g = stones(flat, { from: 0, to: 5, bottom: 0, high: 3 }, lay, 7, free);
    const all = points(g);
    for (const [x, y, z] of all) {
      expect(x).toBeGreaterThan(-0.02);
      expect(x).toBeLessThan(5.02);
      expect(y).toBeGreaterThan(-0.02);
      expect(y).toBeLessThan(3.02);
      expect(Math.abs(z)).toBeLessThan(0.15);
      expect(x > 1 && x < 3 && y < 1.4, `a stone in the doorway at ${x}, ${y}`).toBe(false);
    }
    // The faces of its triangles that look out, seen square on.
    let area = 0;
    for (let i = 0; i < all.length; i += 3) {
      const [a, b, c] = [all[i]!, all[i + 1]!, all[i + 2]!];
      area += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    }
    // The bricks round the opening take some of the wall too.
    let open = 0;
    for (let u = 0.025; u < 5; u += 0.05) for (let y = 0.025; y < 3; y += 0.05) if (free(u, y)) open += 0.0025;
    expect(area / open).toBeGreaterThan(0.78);
    expect(area / open).toBeLessThan(0.92);
  });

  it("is the same every time", () => {
    const one = () => points(stones(flat, { from: 0, to: 2, bottom: 0, high: 2 }, OUTSIDE, 3));
    expect(one()).toEqual(one());
  });

  it("has its mortar open where the doorway is and nowhere else", () => {
    const over = arch(1, 3, 1.4, 1.9);
    expect(over(1)).toBeCloseTo(1.4);
    expect(over(2)).toBeCloseTo(1.9);
    const p = points(mortarWall(flat, 0, 5, 0, 3, 0.7, [{ from: 1, to: 3, bottom: 0, top: over, pieces: 8 }]));
    // The outer face's area is the wall's less the opening's.
    let area = 0;
    for (let i = 0; i < p.length; i += 3) {
      const [a, b, c] = [p[i]!, p[i + 1]!, p[i + 2]!];
      if (a[2] === 0 && b[2] === 0 && c[2] === 0) area += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    }
    expect(area).toBeGreaterThan(15 - 2 * 1.9);
    expect(area).toBeLessThan(15 - 2 * 1.4);
  });

  it("lays brick round the opening, not into it", () => {
    const over = arch(1, 3, 1.4, 1.9);
    for (const g of brickSurround(flat, { ...door, deep: 0.3 }, 1)) for (const [x, y] of points(g)) if (x > 1.001 && x < 2.999) expect(y).toBeGreaterThan(over(x) - 0.02);
  });
});
