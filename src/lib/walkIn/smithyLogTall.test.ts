// The tall log smithy's own checks: the floor round its hatch is bare, the hatch lets nobody through,
// its wall is drawn while Elli is inside, and the beams stop a jump from the bench and not one from
// the floor.
import { type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { startLevel } from "../level/state";
import { walkLevel } from "../level/walkLevel";
import { CELL, walkable } from "../level/walking";
import { body } from "../traversal/body";
import { NO_INTENT } from "../traversal/intent";
import { terrainOf } from "../traversal/terrain";
import { keys, play, seconds, simOn } from "../traversal/testing";
import { BARE, BLOCK, HATCH, smithyLogTall } from "./smithyLogTall";
import { smithyLog } from "./smithyLog";

const FURNITURE = ["forge", "bellows", "iron-bars", "block", "anvil", "trough", "coal-box", "workbench", "barrel"];
const module = walkLevel(smithyLogTall.id);
const part = (name: string) => smithyLogTall.parts.find((p) => p.name === name)!;
const room = smithyLogTall.rooms[0]!;
/** Where a point of the building's plan is in the walk level's yard. */
const inYard = (x: number, z: number) => ({ x: -z, z: x });

describe("the tall log smithy", () => {
  it("is 0.3 m higher inside than the log smithy, and its door no higher", () => {
    expect(room.ceiling! - smithyLog.rooms[0]!.ceiling!).toBeCloseTo(0.3);
    expect(smithyLogTall.roof!.eave - smithyLog.roof!.eave).toBeCloseTo(0.3);
    expect(smithyLogTall.doorways[0]!.panel.top).toBe(smithyLog.doorways[0]!.panel.top);
  });

  it("has nothing standing on the half circle round the hatch", () => {
    for (const name of FURNITURE) {
      for (const g of Object.values(partGeometry(smithyLogTall, part(name), "plank")).filter((g): g is BufferGeometry => g !== null)) {
        const p = g.getAttribute("position");
        let near = Infinity;
        for (let i = 0; i < p.count; i++) near = Math.min(near, Math.hypot(p.getX(i) - BARE.x, p.getZ(i) - BARE.z));
        expect(near, name).toBeGreaterThan(BARE.r - 0.04);
      }
      for (const b of part(name).boxes ?? []) {
        const gap = (at: number, size: number, to: number) => Math.max(0, Math.abs(at - to) - size / 2);
        expect(Math.hypot(gap(b.at[0], b.size[0], BARE.x), gap(b.at[2], b.size[2], BARE.z)), `${name}'s box`).toBeGreaterThan(BARE.r - 0.04);
      }
    }
  });

  it("leaves the hatch open in the wall, too low for Elli", () => {
    const covered = (y: number) => part("wall-hatch").boxes!.some((b) => Math.abs(b.at[0]) < b.size[0] / 2 && Math.abs(y - b.at[1]) < b.size[1] / 2);
    expect(covered(HATCH.bottom + 0.02)).toBe(false);
    expect(covered(HATCH.top - 0.02)).toBe(false);
    expect(covered(HATCH.bottom - 0.02)).toBe(true);
    expect(covered(HATCH.top + 0.02)).toBe(true);
    expect(HATCH.top - HATCH.bottom).toBeLessThan(body.height - 0.2);
    for (const g of Object.values(partGeometry(smithyLogTall, part("wall-hatch"), "plank")).filter((g): g is BufferGeometry => g !== null)) {
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i += 3) {
        const [x, y] = [0, 1].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3) as [number, number];
        const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
        expect(Math.abs(x) < HATCH.half - 0.03 && y > HATCH.bottom + 0.05 && y < HATCH.top - 0.05 && z > 1.8, `${x}, ${y}, ${z}`).toBe(false);
      }
    }
  });

  it("lets Elli out by its door and not by the hatch, with a run or a jump", () => {
    const out = simOn(terrainOf(module), { ...inYard(0, 1.4), y: room.floor });
    // West on the ground is up and to the left on the screen.
    const west = keys("KeyA", "KeyW", "ShiftLeft");
    for (let k = 0; k < 4; k++) {
      play(out, west, seconds(0.5));
      play(out, keys("KeyA", "KeyW", "ShiftLeft", "Space"), 1);
    }
    play(out, west, seconds(1));
    expect(out.feet.x).toBeGreaterThan(-1.95);
  });

  it("keeps the hatch's wall and the forge drawn from above while Elli is inside", () => {
    for (const [name, hidden] of [["wall-hatch", false], ["wall-back", false], ["forge", false], ["wall-door", true], ["wall-window", true], ["beams", true]] as const)
      for (const s of module.shapes!.filter((s) => s.of?.building === "yard-one" && s.of.part === name)) expect(s.hiddenFrom ?? [], name).toEqual(hidden ? ["yard-smithy"] : []);
  });

  it("has beams that clear Elli's head by 0.1 m in a jump from the floor, and stop one from the bench", () => {
    const under = Math.min(...part("beams").boxes!.map((b) => b.at[1] - b.size[1] / 2));
    for (const b of part("beams").boxes!) {
      const terrain = terrainOf(module);
      const from = simOn(terrain, { ...inYard(b.at[0], 0.4), y: room.floor });
      let high = 0;
      play(from, keys("Space"), 1);
      for (let i = 0; i < seconds(1.2); i++) high = Math.max(high, play(from, NO_INTENT, 1).feet.y);
      expect(high - room.floor).toBeGreaterThan(1);
      expect(under - (high + body.height)).toBeGreaterThan(0.1);
    }
    const [bench] = part("workbench").boxes!;
    const top = bench!.at[1] + bench!.size[1] / 2;
    const over = part("beams").boxes!.find((b) => Math.abs(b.at[0] - bench!.at[0]) < bench!.size[0] / 2)!;
    const on = simOn(terrainOf(module), { ...inYard(over.at[0], bench!.at[2]), y: top });
    let high = 0;
    play(on, keys("Space"), 1);
    for (let i = 0; i < seconds(1.2); i++) high = Math.max(high, play(on, NO_INTENT, 1).feet.y);
    expect(high + body.height).toBeLessThan(under + 0.06);
    expect(high - top).toBeLessThan(0.6);
  });

  it("has a way from the door to the hatch, the block, the anvil, the bench and the barrel", () => {
    const started = startLevel(module);
    if (!started.ok) throw new Error(started.message);
    const world = { ...started.state.world, objects: Object.fromEntries(Object.entries(started.state.world.objects).map(([id, o]) => [id, id.startsWith("yard-") ? { ...o, state: "open" } : o])) };
    const door = inYard(3.9, 0);
    const stands = walkable(module, world, { ...door, y: room.floor }, { x: [-1.95, 1.95], z: [-4.35, 4.35] });
    expect(stands.length * CELL * CELL).toBeGreaterThan(20);
    for (const [x, z] of [[0, 1.3], [BLOCK.x, -0.85], [-1.1, -1], [-3.1, 1], [3.2, -0.8], [3.3, 1.5]] as const) {
      const at = inYard(x, z);
      expect(stands.some((s) => Math.hypot(s.x - at.x, s.z - at.z) < 0.12), `${x}, ${z}`).toBe(true);
    }
  });
});
