// Nobody walks off the land. From every checkpoint, wherever she can walk, drop or jump to, there is
// ground under her or something too high to get over, also where the view turns and a wide place seen
// from above meets the lane of a narrow one.
import { describe, expect, it } from "vitest";
import type { LevelState } from "@vanahalv/level";
import { body } from "../../../traversal/body";
import { groundBelow } from "../../../traversal/terrain";
import level from "../mjp01006.level";
import { locationAt } from "../../place";
import { worldTerrain } from "../../reach";
import { through } from "./through";

const GRID = 0.25;
/** Higher than her best jump and the catch of an edge after it: nothing as high as this is got over. */
const OVER = 2.2;
const NEAR = body.radius * 0.6;

/** Every spot she comes to from `from`, by key, or the first with no ground under it. */
function walked(state: LevelState, from: { x: number; y: number; z: number }): { spots: number; off: string | null } {
  const terrain = worldTerrain(level, state.world);
  const columns = new Map<number, typeof terrain.solids>();
  const column = (x: number) => {
    const c = Math.floor(x);
    let found = columns.get(c);
    if (!found) columns.set(c, (found = terrain.solids.filter((s) => Math.abs(s.center.x - c - 0.5) < Math.hypot(s.half.x, s.half.z) + 1.5)));
    return found;
  };
  const seen = new Set<string>();
  const queue: [number, number, number][] = [[Math.round(from.x / GRID), Math.round(from.z / GRID), from.y]];
  while (queue.length > 0) {
    const [i, k, y] = queue.pop()!;
    const lane = level.locations.find((l) => l.id === locationAt(level.locations, { x: i * GRID, z: k * GRID }))?.view === "side";
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const [ni, nk] = [i + di, k + dk];
      // Where she is seen from the side she only goes along, and back towards her lane.
      if (lane && Math.abs(nk) > Math.abs(k)) continue;
      const [x, z] = [ni * GRID, nk * GRID];
      const near = column(x);
      if (near.some((s) => s.rx === 0 && s.rz === 0 && s.center.y - s.half.y < y + 1 && s.center.y + s.half.y > y + OVER && Math.abs(s.center.x - x) <= s.half.x + NEAR && Math.abs(s.center.z - z) <= s.half.z + NEAR)) continue;
      // Down or along, or else up onto something she can climb.
      const here = { ...terrain, solids: near };
      const flat = groundBelow(here, x, z, y + 0.3);
      const down = flat === -Infinity ? groundBelow(here, x, z, y + OVER) : flat;
      if (down === -Infinity) return { spots: seen.size, off: `from ${i * GRID}, ${k * GRID} at height ${y.toFixed(2)} to ${x}, ${z}` };
      const key = `${ni},${nk},${Math.round(down * 2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push([ni, nk, down]);
    }
  }
  return { spots: seen.size, off: null };
}

describe("the edges of Room for six", () => {
  for (const { name, state } of through(level)) {
    it(`hold her in: ${name}`, () => {
      const c = level.checkpoints.find((p) => p.id === state.checkpoint)!;
      const { spots, off } = walked(state, { x: c.at.x, y: c.at.y ?? 0, z: c.at.z });
      expect(off).toBeNull();
      expect(spots).toBeGreaterThan(200);
    });
  }
});
