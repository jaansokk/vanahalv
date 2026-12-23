// Where Elli can walk in a level without a jump, for the tests of the buildings: the ground she
// reaches from a spot, step by step on a grid, past everything solid. It measures as the validator
// does, by her body and the lip her rounded feet pass over.

import { body } from "../traversal/body";
import { groundBelow, roomFor } from "../traversal/terrain";
import type { Area, LevelModule, WorldState } from "./contract";
import { worldTerrain } from "./reach";
import { SILL_LIP } from "./validate";

/** The grid's step, in metres. */
export const CELL = 0.1;

/** A spot she can stand on. */
export interface Stand {
  x: number;
  y: number;
  z: number;
}

/** Every spot of the grid within `area` that she can walk to from `from`, which must be within it. */
export function walkable(module: LevelModule, world: WorldState, from: { x: number; z: number; y?: number }, area: Area): Stand[] {
  const terrain = worldTerrain(module, world);
  const slopes = new Set(terrain.slopes.map((s) => s.id));
  const r = body.radius;
  const at = (i: number, j: number) => ({ x: from.x + i * CELL, z: from.z + j * CELL });
  const fits = (x: number, y: number, z: number) => {
    const under = Math.max(y, ...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => groundBelow(terrain, x + dx!, z + dz!, y + 0.25)));
    return roomFor(terrain, { x: x - r, y: under + SILL_LIP, z: z - r }, { x: x + r, y: under + body.height, z: z + r }, slopes);
  };
  const seen = new Map<string, Stand>();
  const start = { ...at(0, 0), y: groundBelow(terrain, from.x, from.z, (from.y ?? 0) + 0.3) };
  if (!Number.isFinite(start.y) || !fits(start.x, start.y, start.z)) return [];
  seen.set("0,0", start);
  const next: [number, number, number][] = [[0, 0, start.y]];
  while (next.length) {
    const [i, j, y] = next.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const key = `${i + di},${j + dj}`;
      if (seen.has(key)) continue;
      const { x, z } = at(i + di, j + dj);
      if (x < area.x[0] || x > area.x[1] || z < area.z[0] || z > area.z[1]) continue;
      const ground = groundBelow(terrain, x, z, y + 0.3);
      if (!Number.isFinite(ground) || Math.abs(ground - y) > SILL_LIP + 1e-6 || !fits(x, ground, z)) continue;
      seen.set(key, { x, y: ground, z });
      next.push([i + di, j + dj, ground]);
    }
  }
  return [...seen.values()];
}
