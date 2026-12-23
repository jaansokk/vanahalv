// The hay shed's own checks: its logs and hay stay under the roof, its gaps are open between the
// yard and the room, and there is floor to play on and a way round it.
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { roofHeightAt } from "../buildings";
import { startLevel } from "../level/state";
import { walkLevel } from "../level/walkLevel";
import { CELL, walkable } from "../level/walking";
import { hayShed, ROOF } from "./hayShed";

const drawn = (name: string) => Object.values(partGeometry(hayShed, hayShed.parts.find((p) => p.name === name)!)).filter((g) => g !== null);

describe("the hay shed", () => {
  it.each(["wall-front", "wall-back", "wall-left", "wall-right", "hay", "ladder"])("keeps its %s under the roof", (name) => {
    for (const g of drawn(name)) {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const under = roofHeightAt(ROOF, p.getX(i), p.getZ(i));
        if (under !== null) expect(p.getY(i)).toBeLessThan(under + 0.03);
      }
    }
  });

  it.each([["wall-front", 1.6, 1], ["wall-back", 0.6, -1]] as const)("lets light through %s", (name, x, side) => {
    const meshes = drawn(name).map((g) => new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })));
    const open = Array.from({ length: 150 }, (_, i) => 0.6 + i * 0.01).filter((y) => new Raycaster(new Vector3(x, y, side * 4), new Vector3(0, 0, -side), 0, 2.2).intersectObjects(meshes).length === 0);
    // Between 7 and 30 of every 100 heights.
    expect(open.length).toBeGreaterThan(10);
    expect(open.length).toBeLessThan(45);
  });

  it("leaves 6 m² of floor, and a way round the small heap", () => {
    const module = walkLevel(hayShed.id);
    const started = startLevel(module);
    if (!started.ok) throw new Error(started.message);
    const { area } = module.locations.find((l) => l.id === "yard-shed")!;
    const inside = walkable(module, started.state.world, { x: 0.6, z: 1, y: 0.2 }, { x: [area.x[0], area.x[1]], z: [area.z[0], area.z[1] - 0.5] });
    expect(inside.length * CELL * CELL).toBeGreaterThan(6);
    // On each of its four sides.
    for (const [x, z] of [[0.45, -0.1], [2, -0.1], [1.2, -0.85], [1.2, 0.65]] as const) expect(inside.some((s) => Math.hypot(s.x - x, s.z - z) < 0.12), `${x}, ${z}`).toBe(true);
  });
});
