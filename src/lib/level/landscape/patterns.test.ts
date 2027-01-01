import { describe, expect, it } from "vitest";
import { CELLS, POINTS, UNDER, cellNumbers, hash2, pebblePicture } from "./patterns";

/** The height that a point of the picture stands for. */
const height = (v: number) => (v / 255) * (1 + UNDER) - UNDER;

/** The pebbles as the shader worked them out: the highest of the nine nearest. */
function worked(px: number, py: number): [number, number] {
  let best: [number, number] = [0, 0];
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const [cx, cy] = [Math.floor(px) + a, Math.floor(py) + b];
      const own = hash2(cx + 7.3, cy + 7.3);
      const x = (px - cx - 0.5 - (hash2(cx, cy) - 0.5) * 0.8) * (own * 0.6 + 0.7);
      const y = py - cy - 0.5 - (hash2(cx + 19.7, cy + 19.7) - 0.5) * 0.8;
      const high = 1 - (x * x + y * y) / (own * own * 0.24 + 0.05);
      if (high > best[0]) best = [high, own];
    }
  return best;
}

describe("the ground's patterns", () => {
  it("has the number of each cell near the origin, on every side of it", () => {
    const cells = cellNumbers();
    for (const [x, y] of [[0, 0], [5, 90], [-1, 3], [-128, -7], [127, -128]] as const)
      expect(cells[((y + CELLS) % CELLS) * CELLS + ((x + CELLS) % CELLS)]).toBeCloseTo(hash2(x, y), 6);
    expect(Math.min(...cells)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...cells)).toBeLessThan(1);
  });

  it("has each pebble where the shader would put it", () => {
    const [picture, side] = [pebblePicture(), CELLS * POINTS];
    let stones = 0;
    for (let k = 0; k < 4000; k++) {
      // Points of the picture spread over the plane, short of where it begins again.
      const u = ((k * 7919) % (side - 4 * POINTS)) - side / 2 + 2 * POINTS;
      const v = ((k * 104729) % (side - 4 * POINTS)) - side / 2 + 2 * POINTS;
      const [high, own] = worked((u + 0.5) / POINTS, (v + 0.5) / POINTS);
      const at = (((v + side) % side) * side + ((u + side) % side)) * 2;
      expect(Math.abs(Math.max(0, height(picture[at]!)) - high)).toBeLessThan(0.004);
      if (high === 0) continue;
      expect(Math.abs(picture[at + 1]! - own * 255)).toBeLessThanOrEqual(0.51);
      stones++;
    }
    expect(stones).toBeGreaterThan(1000);
  });

  it("goes on without a seam where it begins again", () => {
    const [picture, side] = [pebblePicture(), CELLS * POINTS];
    // Stones cross the seam: a good share of the points on both sides of it are covered.
    const covered = (u: number) => Array.from({ length: side }, (_, v) => height(picture[(v * side + u) * 2]!) > 0).filter(Boolean).length / side;
    expect(Math.abs(covered(side / 2) - covered(side / 4))).toBeLessThan(0.1);
    expect(Math.abs(covered(side / 2 - 1) - covered(side / 4))).toBeLessThan(0.1);
  });
});
