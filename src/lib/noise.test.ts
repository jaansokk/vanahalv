import { describe, expect, it } from "vitest";
import { CELLS, cellNumber, noiseBlock } from "./noise";

describe("the block of noise", () => {
  const block = noiseBlock();
  const at = (x: number, y: number, z: number) => block[(((z + CELLS) % CELLS) * CELLS + ((y + CELLS) % CELLS)) * CELLS + ((x + CELLS) % CELLS)];

  it("has the number of each cell near the origin, on every side of it", () => {
    for (const [x, y, z] of [[0, 0, 0], [5, 30, 2], [-1, 3, -7], [-32, -7, 31], [31, -32, -1]] as const) expect(at(x, y, z)).toBeCloseTo(cellNumber(x, y, z), 6);
  });

  it("has numbers from 0 to 1, spread evenly enough to look like noise", () => {
    const shares = new Array<number>(10).fill(0);
    for (const v of block) {
      expect(v >= 0 && v <= 1).toBe(true);
      shares[Math.min(9, Math.floor(v * 10))]! += 1 / block.length;
    }
    for (const share of shares) expect(Math.abs(share - 0.1)).toBeLessThan(0.03);
  });
});
