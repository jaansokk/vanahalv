// The ground as companions walk it: level, dry and safe, with room for their body, up a low step
// and down a lower drop, and round what stands in the way. In a side view Elli's lane is hers.
import { describe, expect, it } from "vitest";
import { started, walkLevel } from "./companionsTesting";
import { groundOf, laneRoom, onHerLane, spotsAround, wayRound, WALKS } from "./ground";
import type { LevelModule, ShapeDef } from "./contract";

const block = (id: string, x: [number, number], z: [number, number], h: number, from = 0): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, from + h / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], h, z[1] - z[0]] });
const over = (extra: Partial<LevelModule>) => {
  const m = walkLevel(extra);
  return groundOf(m, started(m), 1.2);
};

describe("the ground companions walk", () => {
  it("goes up a low step and down a low drop, and no higher or deeper", () => {
    const g = over({ shapes: [block("step", [2, 4], [-3, 3], 0.25), block("bench", [-4, -2], [-3, 3], 0.5)] });
    expect(g.foot(3, 0, 0)).toBeCloseTo(0.25);
    expect(g.foot(0, 0, 0.25)).toBeCloseTo(0);
    expect(g.room(-3, 0, 0)).toBeNull();
    expect(g.foot(0, 0, 0.5)).toBeNull();
  });

  it("has room for a body clear of walls and under a roof as high as it is", () => {
    const g = over({ shapes: [block("wall", [2, 2.2], [-3, 3], 2), block("roof", [-6, -3], [-3, 3], 0.2, 1.3), block("low-roof", [-6, -3], [4, 7], 0.2, 1)] });
    expect(g.room(1.2, 0, 0)).toBeCloseTo(0);
    expect(g.room(1.8, 0, 0)).toBeNull();
    expect(g.room(-4.5, 0, 0)).toBeCloseTo(0);
    expect(g.room(-4.5, 5.5, 0)).toBeNull();
  });

  it("keeps off hazards, deep water and the level's edge", () => {
    const g = over({ hazards: [{ id: "embers", area: { x: [2, 3], z: [-1, 1] }, fail: "t" }], shapes: [{ id: "pond", at: [-4, 0.3, 0], size: [2, 0.6, 2], water: true }] });
    expect(g.foot(2.5, 0, 0)).toBeNull();
    expect(g.foot(-4, 0, 0)).toBeNull();
    expect(g.foot(0, 20, 0)).toBeNull();
  });

  it("finds a way round a wall, and none out of a closed ring", () => {
    const wall = over({ shapes: [block("wall", [1, 1.3], [-4, 2], 2)] });
    const way = wayRound(wall, { x: 0, y: 0, z: 0 }, { x: 3, z: 0 }, () => true)!;
    expect(way.length).toBeGreaterThan(0);
    expect(Math.hypot(way.at(-1)!.x - 3, way.at(-1)!.z)).toBeLessThan(0.4);
    expect(Math.max(...way.map((p) => p.z))).toBeGreaterThan(2);
    const ring = over({ shapes: [block("n", [-2, 2], [-2.2, -2], 2), block("s", [-2, 2], [2, 2.2], 2), block("w", [-2.2, -2], [-2.2, 2.2], 2), block("e", [2, 2.2], [-2.2, 2.2], 2)] });
    expect(wayRound(ring, { x: 0, y: 0, z: 0 }, { x: 4, z: 0 }, () => true)).toBeNull();
    for (const p of spotsAround(ring, { x: 0, y: 0, z: 0 }, 6)) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(2);
  });

  it("leaves Elli's lane to her, but not a yard seen from above", () => {
    const m = walkLevel();
    expect(onHerLane(m, { x: 20, z: 0 }, "lane")).toBe(true);
    expect(onHerLane(m, { x: 20, z: -(laneRoom() - 0.05) }, "lane")).toBe(true);
    expect(onHerLane(m, { x: 20, z: -WALKS.lane }, "lane")).toBe(false);
    expect(onHerLane(m, { x: 0, z: 0 }, "yard")).toBe(false);
  });
});
