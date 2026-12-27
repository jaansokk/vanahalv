// Smoke from a chimney, open or under a plate, and the smithies' own.
import { describe, expect, it } from "vitest";
import { mulberry32 } from "../random";
import { roofHeightAt } from "../buildings";
import { WALK_INS } from "./index";
import { smokeStart, type SmokeOutlet } from "./smoke";

const wisps = (o: SmokeOutlet, n = 400) => {
  const rand = mulberry32(7);
  return Array.from({ length: n }, () => smokeStart(o, rand));
};

describe("smoke from a chimney", () => {
  it("rises straight out of an open one, from inside its opening", () => {
    for (const { from, out } of wisps({ at: [0, 5, 0], size: [0.4, 0.2] })) {
      expect(Math.abs(from[0])).toBeLessThanOrEqual(0.2);
      expect(Math.abs(from[1])).toBeLessThanOrEqual(0.1);
      expect(out).toEqual([0, 0]);
    }
  });

  it("comes out on all four sides from under a cover, and past its edge before it rises", () => {
    const [x, z, cover] = [1, 0.8, 0.17];
    const sides = { "+x": 0, "-x": 0, "+z": 0, "-z": 0 };
    for (const { from, out } of wisps({ at: [0, 5, 0], size: [x, z], cover })) {
      const [ex, ez] = [Math.abs(from[0] + out[0]), Math.abs(from[1] + out[1])];
      // It starts on a side, goes straight out from it, and ends beyond the plate.
      expect(out[0] === 0 || out[1] === 0).toBe(true);
      expect(out[0] ? Math.abs(from[0]) : Math.abs(from[1])).toBeCloseTo(out[0] ? x / 2 : z / 2);
      expect(ex > x / 2 + cover || ez > z / 2 + cover).toBe(true);
      sides[out[0] ? (out[0] > 0 ? "+x" : "-x") : out[1] > 0 ? "+z" : "-z"] += 1;
    }
    for (const n of Object.values(sides)) expect(n).toBeGreaterThan(50);
  });

  it("rises from every smithy's chimney, over the roof, and goes with it", () => {
    const smoking = WALK_INS.flatMap((b) => b.parts.filter((p) => p.smoke).map((p) => ({ b, p })));
    expect(smoking.map(({ b, p }) => `${b.id} ${p.name}`).sort()).toEqual(["smithy_fieldstone roof", "smithy_log roof", "smithy_log_tall roof"]);
    for (const { b, p } of smoking) {
      const { at } = p.smoke!;
      expect(at[1], b.id).toBeGreaterThan((roofHeightAt(b.roof!, at[0], at[2]) ?? 0) + 0.3);
    }
    // The log smithies' have an iron plate over them, the fieldstone one's is open.
    for (const id of ["smithy_log", "smithy_log_tall"]) expect(smoking.find(({ b }) => b.id === id)!.p.smoke!.cover).toBeGreaterThan(0.1);
    expect(smoking.find(({ b }) => b.id === "smithy_fieldstone")!.p.smoke!.cover).toBeUndefined();
  });

  it("leaves an open chimney by a black hole: soot at the top of the bricks, under the smoke", () => {
    const { p, at } = WALK_INS.filter((b) => b.id === "smithy_fieldstone").flatMap((b) => b.parts.filter((p) => p.smoke).map((p) => ({ p, at: p.smoke!.at })))[0]!;
    const soot = p.draw!("shingle").filter((d) => d.surface === "soot");
    const tops = soot.map(({ geometry }) => {
      geometry.computeBoundingBox();
      return geometry.boundingBox!;
    });
    expect(tops.some((b) => Math.abs(b.max.y - at[1]) < 0.02 && b.min.x < at[0] && b.max.x > at[0] && b.min.z < at[2] && b.max.z > at[2])).toBe(true);
  });
});
