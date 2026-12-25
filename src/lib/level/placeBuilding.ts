// Puts a building of the catalogue (../walkIn/) into a level by its id. Apart from ./building.ts,
// which the drawing of every building needs, so that the catalogue loads with the levels and not
// with the game's first page.

import type { Point } from "../buildings";
import { WALK_INS } from "../walkIn";
import { quarterOf, round, spotIn, writeOut, type BuildingUse, type PlacedBuilding } from "./building";
import type { Area, BuildingDef } from "./contract";

/**
 * Puts the catalogue's building `building` into a level. Spread what it returns into the level's
 * lists. A building the catalogue doesn't have writes out as nothing but its name, which the
 * validator reports.
 */
export function placeBuilding(building: string, use: BuildingUse): PlacedBuilding {
  const b = WALK_INS.find((x) => x.id === building);
  if (b) return writeOut(b, use);
  const area: Area = { x: [use.at.x - 0.5, use.at.x + 0.5], z: [use.at.z - 0.5, use.at.z + 0.5] };
  return { buildings: [{ id: use.id, building, at: use.at, yaw: use.yaw ?? 0, area }], locations: [], turns: [], sources: [], shapes: [], objects: [], opened: {}, leaves: [] };
}

/** Where a point of a placed building's own frame lies in the level, for what a level adds to it. */
export function inBuilding(building: BuildingDef, p: Point): [number, number, number] {
  const b = WALK_INS.find((x) => x.id === building.building);
  const { x, z } = spotIn({ at: building.at, quarter: quarterOf(b?.front ?? 0, building.yaw) }, p[0], p[2]);
  return [x, round((building.at.y ?? 0) + p[1]), z];
}
