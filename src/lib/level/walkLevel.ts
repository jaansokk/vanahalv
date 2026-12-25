// The invented level that tries one building of the catalogue: it stands in a yard seen from above,
// with every room and door, and again across a lane seen from the side, turned so that Elli walks
// straight in at its first doorway. Every building has one, as fixtures/walk-ID.level.ts, so each is
// checked the same way in both views, by day and by night. Nothing here comes from a tale.

import { WALK_INS, type Covering } from "../walkIn";
import { openDoors, writeOut, type BuildingUse, type PlacedBuilding, type RoomUse } from "./building";
import type { LevelModule, ShapeDef } from "./contract";

export interface WalkLevelOptions {
  /** The rooms the lane goes through, by the building's names, in order: the one behind its first doorway by default. */
  lane?: readonly string[];
  /** The roof's covering in the yard and on the lane. */
  covering?: Covering;
}

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
/** Ground left round a building, in metres. */
const ROUND = 6;

/** The level's id for a building's: `walk-house-two-rooms`. */
export const walkId = (building: string) => `walk-${building.replaceAll("_", "-")}`;

export function walkLevel(building: string, options: WalkLevelOptions = {}): LevelModule {
  const b = WALK_INS.find((x) => x.id === building);
  if (!b) throw new Error(`The catalogue has no building "${building}".`);
  const doors = (rooms: readonly string[], prefix: string): BuildingUse["doors"] =>
    Object.fromEntries(b.doorways.filter((d) => !d.open && rooms.includes(d.into) && (d.from === undefined || rooms.includes(d.from))).map((d) => [d.name, { id: `${prefix}-${d.name}`, name: "door" }]));
  const rooms = (names: readonly string[], prefix: string, view: RoomUse["view"]): BuildingUse["rooms"] =>
    Object.fromEntries(names.map((n) => [n, { id: `${prefix}-${n}`, name: "room", view, distance: 0.75 }]));
  const all = b.rooms.map((r) => r.name);
  const covering = options.covering;

  // 1. In the yard, seen from above.
  const yard: PlacedBuilding = writeOut(b, { id: "yard-one", at: { x: 0, z: 0 }, outside: "yard", covering, rooms: rooms(all, "yard", "iso"), doors: doors(all, "yard") });
  const ground = yard.buildings[0]!.area;
  const yardArea = { x: [Math.floor(ground.x[0] - ROUND), Math.ceil(ground.x[1] + ROUND)] as const, z: [Math.floor(ground.z[0] - ROUND), Math.ceil(ground.z[1] + ROUND + 2)] as const };

  // 2. On the lane, seen from the side: turned to face the way she comes, its first doorway on the lane.
  const along = options.lane ?? (b.doorways[0] ? [b.doorways[0].into] : []);
  const put = (x: number, z: number) => writeOut(b, { id: "lane-one", at: { x, z }, yaw: 270, outside: "lane", covering, rooms: rooms(along, "lane", "side"), doors: doors(along, "lane") });
  const draft = put(0, 0);
  const at = draft.buildings[0]!;
  const lane = put(yardArea.x[1] + ROUND + 2 - at.area.x[0], -(at.doorways?.[0]?.at.z ?? 0));
  const stands = lane.buildings[0]!.area;
  const laneArea = { x: [yardArea.x[1], Math.ceil(stands.x[1] + ROUND)] as const, z: [Math.floor(Math.min(stands.z[0], -2) - 2), Math.ceil(Math.max(stands.z[1], 2) + 2)] as const };

  const flat = (id: string, a: { x: readonly [number, number]; z: readonly [number, number] }, colour: string): ShapeDef => ({ id, at: [(a.x[0] + a.x[1]) / 2, -0.25, (a.z[0] + a.z[1]) / 2], size: [a.x[1] - a.x[0], 0.5, a.z[1] - a.z[0]], colour });
  const fence = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 0.5, (z[0] + z[1]) / 2], size: [Math.max(0.15, x[1] - x[0]), 1, Math.max(0.15, z[1] - z[0])], colour: FENCE });
  const [x0, x1] = yardArea.x;
  const [z0, z1] = yardArea.z;
  const bell = { x: x0 + 2, z: z1 - 2 };
  return {
    format: 1,
    id: walkId(building),
    revision: 1,
    title: "title",
    languages: ["en"],
    strings: { en: { title: `Walk: ${b.about?.name ?? building} (invented)`, yard: "Yard", lane: "Lane", room: "Room", door: "the door", open: "Open the door", bell: "the bell", ring: "Ring the bell", end: "The bell rings. The walk is done." } },
    variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening", "night"], default: "daytime" }],
    buildings: [...yard.buildings, ...lane.buildings],
    locations: [
      { id: "yard", name: "yard", kind: "exterior", view: "iso", area: yardArea },
      { id: "lane", name: "lane", kind: "exterior", view: "side", area: laneArea },
      ...yard.locations,
      ...lane.locations,
    ],
    turns: [...yard.turns, ...lane.turns],
    sources: [...yard.sources, ...lane.sources],
    shapes: [
      flat("yard-ground", yardArea, GROUND),
      flat("lane-ground", laneArea, LANE),
      fence("fence-west", [x0, x0], [z0, z1]),
      fence("fence-north", [x0, x1], [z0, z0]),
      fence("fence-south", [x0, x1], [z1, z1]),
      fence("fence-east-north", [x1, x1], [z0, -0.8]),
      fence("fence-east-south", [x1, x1], [0.8, z1]),
      fence("lane-end", [laneArea.x[1], laneArea.x[1]], laneArea.z),
      { id: "bell-post", at: [bell.x, 0.8, bell.z], size: [0.12, 1.6, 0.12], colour: FENCE },
      ...yard.shapes,
      ...lane.shapes,
    ],
    objects: [...yard.objects, ...lane.objects, { id: "bell", name: "bell", location: "yard", at: { x: bell.x, z: bell.z + 0.14, y: 0.8 }, boxes: [{ at: [0, 0.15, 0], size: [0.2, 0.24, 0.2], colour: "#b08d4a" }] }],
    interactions: [...openDoors(yard, "open"), ...openDoors(lane, "open"), { id: "ring-bell", target: { object: "bell" }, prompt: "ring", consequential: true, act: () => ({ end: "rung" }) }],
    checkpoints: [
      { id: "yard-start", location: "yard", at: { x: bell.x + 2, z: bell.z } },
      { id: "on-the-lane", location: "lane", at: { x: x1 + 2.5, z: 0 }, reach: { x: [x1 + 2, x1 + 4], z: [-2, 2] } },
    ],
    start: "yard-start",
    endings: [{ id: "rung", text: "end" }],
  };
}
