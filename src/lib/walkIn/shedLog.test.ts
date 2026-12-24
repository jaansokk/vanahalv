// The low log shed's own checks: it has settled without coming apart at its doors, its logs stay under
// its roof, and there is a clear way to each thing in its rooms.
import { Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { startLevel } from "../level/state";
import { walkLevel } from "../level/walkLevel";
import { CELL, walkable } from "../level/walking";
import { ROOF, oldLogs, settle, shedLog, sunk } from "./shedLog";

describe("the low log shed", () => {
  it("has sunk most at its far corner, and hardly at its doors, whose leaves hang straight", () => {
    expect(sunk(4.8, -2.45)).toBeGreaterThan(0.15);
    for (const { panel: p } of shedLog.doorways)
      for (const along of [p.from, p.to])
        for (const y of [p.bottom, p.top]) {
          const at = p.axis === "x" ? ([along, y, p.at] as const) : ([p.at, y, along] as const);
          const now = settle(...at);
          expect(Math.hypot(now[0] - at[0], now[1] - at[1], now[2] - at[2]), `${along}, ${y}`).toBeLessThan(0.045);
        }
  });

  it("keeps the ends of its logs under the roof", () => {
    const pitch = (ROOF.ridge - ROOF.eave) / (ROOF.depth / 2);
    for (const wall of [-4.8, 4.8]) {
      const p = oldLogs({ axis: "z", at: wall, from: -2.45, to: 2.45, base: -0.1, courses: 10, offset: 0.5, gable: true }, { inward: 1 }).getAttribute("position");
      for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeLessThan(ROOF.ridge - pitch * Math.abs(p.getZ(i)) + 0.02);
    }
  });

  it("leaves 6 m² of floor in each room, and a way to the stalls, the pen, the tools and the harness", () => {
    const module = walkLevel(shedLog.id);
    const started = startLevel(module);
    if (!started.ok) throw new Error(started.message);
    const world = { ...started.state.world, objects: Object.fromEntries(Object.entries(started.state.world.objects).map(([id, o]) => [id, id.startsWith("yard-") ? { ...o, state: "open" } : o])) };
    const inside = (x: readonly [number, number], from: number) => walkable(module, world, { x: from, z: 0.6, y: 0.04 }, { x: [...x], z: [-2.3, 1.2] });
    for (const [stands, spots] of [
      [inside([-4.7, 0.4], -2), [[-3.95, -1.2], [-2.3, -1.2], [-0.9, -0.2], [-3.9, 0.9]]],
      [inside([0.75, 4.6], 2.6), [[2.8, -1.1], [4.1, -1.1], [1.2, -0.8], [1.2, -1.9]]],
    ] as const) {
      expect(stands.length * CELL * CELL).toBeGreaterThan(6);
      for (const [x, z] of spots) expect(stands.some((s) => Math.hypot(s.x - x, s.z - z) < 0.12), `${x}, ${z}`).toBe(true);
    }
  });

  it("has a normal on every triangle, since one of no length can black out the picture", () => {
    for (const covering of shedLog.coverings ?? [])
      for (const part of shedLog.parts)
        for (const g of Object.values(partGeometry(shedLog, part, covering)).filter((g): g is BufferGeometry => g !== null)) {
          const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
          const at = (k: number) => new Vector3().fromBufferAttribute(p, k);
          let bad = 0;
          for (let k = 0; k < n.count; k++) {
            if (Math.hypot(n.getX(k), n.getY(k), n.getZ(k)) > 0.5) continue;
            const a = at(k - (k % 3));
            if (at(k - (k % 3) + 1).sub(a).cross(at(k - (k % 3) + 2).sub(a)).length() > 1e-12) bad++;
          }
          expect(bad, `${part.name} under ${covering}`).toBe(0);
        }
  });
});
