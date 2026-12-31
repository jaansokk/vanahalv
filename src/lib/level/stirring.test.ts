import { describe, expect, it } from "vitest";
import type { StirDef } from "./contract";
import { alongPoints, SPECKS, speckAt } from "./stirring";

const at = { x: 2, z: -1, y: 0.4 };
const snow: StirDef = { location: "yard", at, of: "snow" };
const all = (stir: StirDef, t: number, reduced = false) => Array.from({ length: SPECKS }, (_, i) => speckAt(stir, i, t, reduced));

describe("the specks of a stir", () => {
  it("come from nothing and leave nothing", () => {
    for (const stir of [snow, { ...snow, of: "sparks" as const }, { ...snow, drift: [{ x: 4, z: -1, y: 1 }] }]) {
      expect(all(stir, 0).every((s) => s.size === 0)).toBe(true);
      expect(all(stir, 1).every((s) => s.size < 1e-9)).toBe(true);
      expect(all(stir, 0.5).filter((s) => s.size > 0.02).length).toBeGreaterThan(SPECKS / 2);
    }
  });

  it("stay small and near the place, and never go below it", () => {
    for (const of of ["snow", "sparks"] as const)
      for (let t = 0; t <= 1; t += 0.05)
        for (const s of all({ ...snow, of }, t)) {
          expect(s.size).toBeLessThan(0.08);
          expect(Math.hypot(s.x - at.x, s.z - at.z)).toBeLessThan(0.6);
          expect(s.y).toBeGreaterThanOrEqual(at.y);
          expect(s.y).toBeLessThan(at.y + 1.5);
        }
  });

  it("go along the drift's points, up and down with them", () => {
    const drift = [{ x: 4, z: -1, y: 1.4 }];
    const last = Array.from({ length: 100 }, (_, k) => speckAt({ ...snow, of: "sparks", drift }, 0, k / 100, true)).filter((s) => s.size > 0).at(-1)!;
    expect(last.x).toBeGreaterThan(3.7);
    expect(last.y).toBeGreaterThan(1.2);
    const half = alongPoints([at, ...drift], 0.5);
    expect([half.x, half.z]).toEqual([3, -1]);
    expect(half.y).toBeCloseTo(0.9);
  });
});
