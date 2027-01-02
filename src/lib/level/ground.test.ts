// The ground as companions walk it: level, dry and safe, with room for their body, up a low step
// and down a lower drop, and round what stands in the way. In a side view Elli's lane is hers.
import { describe, expect, it } from "vitest";
import { started, walkLevel } from "./companionsTesting";
import { groundOf, laneRoom, onHerLane, spotsAround, wayRound, WALKS } from "./ground";
import type { LevelModule, ShapeDef } from "./contract";
import { ramp } from "../walkIn/building";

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

  it("goes up and down a slope of any height, and neither into its side nor off its high end", () => {
    const up: ShapeDef = { id: "up", ...ramp("x", [-1, 1], { at: -4, y: 0 }, { at: 0, y: 2 }) };
    const g = over({ shapes: [up, block("top", [0, 2], [-1, 1], 2)] });
    let y = 0;
    for (let x = -5; x <= 1; x += 0.1) {
      const at = g.room(x, 0, y);
      expect(at, `at x ${x.toFixed(1)}`).not.toBeNull();
      y = at!;
    }
    expect(y).toBeCloseTo(2);
    expect(wayRound(g, { x: -5, y: 0, z: 0 }, { x: 1.5, z: 0 }, () => true)!.at(-1)!.y).toBeCloseTo(2);
    // Beside it, where it is higher than a step, and where it isn't yet.
    expect(g.room(-2, 1.2, 0)).toBeNull();
    expect(g.room(-3.8, 1.2, 0)).toBeCloseTo(0);
    expect(g.room(-2, 1.4, 0)).toBeCloseTo(0);
    // Before its high end, and over the edge there.
    const bare = over({ shapes: [{ id: "up", ...ramp("x", [-1, 1], { at: -4, y: 0 }, { at: 0, y: 1 }) }] });
    expect(bare.room(0.2, 0, 0)).toBeNull();
    expect(bare.room(0.4, 0, 0)).toBeCloseTo(0);
    expect(bare.foot(0.2, 0, 1)).toBeNull();
  });

  it("has room just where nothing at all that is in the way is too near", () => {
    const posts = Array.from({ length: 24 }, (_, i) => block(`post-${i}`, [((i * 5) % 11) - 5.5, ((i * 5) % 11) - 5.5 + 0.2 + (i % 3) / 2], [((i * 7) % 10) - 4.8, ((i * 7) % 10) - 4.5], 1 + (i % 2)));
    const g = over({ shapes: posts, objects: [{ id: "one", at: { location: "yard", x: 4.9, z: 0.1 }, carry: true, size: 0.4 }] as unknown as LevelModule["objects"] });
    for (let x = -6; x <= 6; x += 0.1) {
      for (let z = -6; z <= 6; z += 0.1) {
        const y = g.foot(x, z, 0);
        const free = y !== null && g.gap(x, z, y) >= WALKS.wall;
        if ((g.room(x, z, 0) !== null) !== free) throw new Error(`${x}, ${z}`);
      }
    }
  });

  it("goes under a slope that is over its head", () => {
    const g = over({ shapes: [{ id: "roof", at: [0, 3, 0], size: [6, 0.2, 4], slope: { down: "+x", degrees: 20 } }] });
    expect(g.room(-2, 0, 0)).toBeCloseTo(0);
    expect(g.room(2.7, 0, 0)).toBeCloseTo(0);
  });

  it("keeps off hazards, deep water and the level's edge", () => {
    const g = over({ hazards: [{ id: "embers", area: { x: [2, 3], z: [-1, 1] }, fail: "t" }], shapes: [{ id: "pond", at: [-4, 0.3, 0], size: [2, 0.6, 2], water: true }] });
    expect(g.foot(2.5, 0, 0)).toBeNull();
    expect(g.foot(-4, 0, 0)).toBeNull();
    expect(g.foot(0, 20, 0)).toBeNull();
  });

  it("goes as deep into water as whoever walks there wades", () => {
    const m = walkLevel({ shapes: [{ id: "pool", at: [-4, 0.1, 0], size: [2, 0.2, 2], water: true }] });
    const s = started(m);
    expect(groundOf(m, s, 1.2).foot(-4, 0, 0)).toBeCloseTo(0);
    expect(groundOf(m, s, 1.2, 0.05).foot(-4, 0, 0)).toBeNull();
    expect(groundOf(m, s, 1.2).foot(-4, 0, 0)).toBeCloseTo(0);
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
