// The large hay barn's own checks: its walls and hay stay under the roof, there is a great floor to
// play on, and the cart's way goes straight through from gate to gate.
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { roofHeightAt } from "../buildings";
import { startLevel } from "../level/state";
import { walkLevel } from "../level/walkLevel";
import { CELL, walkable } from "../level/walking";
import { hayBarn, ROOF } from "./hayBarn";

describe("the large hay barn", () => {
  it.each(["wall-front", "wall-back", "wall-left", "wall-right", "posts", "beams", "hay", "hay-back"])("keeps its %s under the roof", (name) => {
    for (const g of Object.values(partGeometry(hayBarn, hayBarn.parts.find((p) => p.name === name)!)).filter((x) => x !== null)) {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const under = roofHeightAt(ROOF, p.getX(i), p.getZ(i));
        if (under !== null) expect(p.getY(i)).toBeLessThan(under + 0.03);
      }
    }
  });

  it("leaves 25 m² of floor and more, and a clear way for a cart between its gates", () => {
    const module = walkLevel(hayBarn.id);
    const started = startLevel(module);
    if (!started.ok) throw new Error(started.message);
    const { area } = module.locations.find((l) => l.id === "yard-barn")!;
    const inside = walkable(module, started.state.world, { x: 4, z: 0, y: 0.1 }, { x: [area.x[0], area.x[1]], z: [area.z[0] + 0.3, area.z[1] - 0.3] }).filter((s) => s.y < 0.25);
    expect(inside.length * CELL * CELL).toBeGreaterThan(25);
    for (let z = -3; z <= 3; z += 0.5) for (const x of [3.1, 4, 5]) expect(inside.some((s) => Math.hypot(s.x - x, s.z - z) < 0.15), `${x}, ${z}`).toBe(true);
    // Up to the hay, the tools, the cart's far side and the end wall.
    for (const [x, z] of [[-3.4, 1.8], [1.5, -2.5], [-0.4, -0.6], [6.6, -1.5]] as const) expect(inside.some((s) => Math.hypot(s.x - x, s.z - z) < 0.2), `${x}, ${z}`).toBe(true);
  });
});
