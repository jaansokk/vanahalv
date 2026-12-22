// Doors and the rooms behind them: which room a door opens into, whether it is shut, where Elli
// stands outside it, and what play does with a room whose models couldn't be loaded. Elli crosses a
// sill by walking, in the same space as the yard around it, so nothing here moves her through a
// door. Pure, so it can be tested. See ./README.md, Doors and interiors.

import { ADULT, body } from "../traversal/body";
import { groundBelow, roomFor, terrainOf, waterAt } from "../traversal/terrain";
import type { Area, AssetRef, Id, LevelModule, LevelState, LocationDef, ObjectDef, Place, Spot, WorldState } from "./contract";
import { inArea, LOCATION_MARGIN, locationAt } from "./place";
import { worldTerrain } from "./reach";
import { initialWorld, offers, type Offer } from "./state";

const DEG = Math.PI / 180;

/**
 * How far outside a door's wall Elli is put when its room is closed, in metres: past the sill's
 * margin with room for her body. A place in the level, checked as it loads for the grown Elli, so it
 * is hers whatever figure is in play: where she can stand, a slighter figure can.
 */
export const OUTSIDE = LOCATION_MARGIN + ADULT.radius + 0.25;

/** The interior whose door `object` is, or null. */
export function roomOfDoor(module: LevelModule, object: Id): LocationDef | null {
  return module.locations.find((l) => l.doors?.includes(object)) ?? null;
}

/** Whether an object is in a state that blocks: shut, for a door. */
export function isShut(def: ObjectDef, state: string): boolean {
  return def.solidIn?.includes(state) === true && def.hiddenIn?.includes(state) !== true;
}

/** The middle of a door's boxes on the ground, as written, turned with it. */
export function doorMiddle(def: ObjectDef): Spot {
  const yaw = (def.yaw ?? 0) * DEG;
  const c = Math.cos(yaw);
  const n = Math.sin(yaw);
  let lo = { x: Infinity, z: Infinity };
  let hi = { x: -Infinity, z: -Infinity };
  for (const b of def.boxes ?? [{ at: [0, 0, 0] as const, size: [0, 0, 0] as const }]) {
    const [bx, , bz] = b.at;
    const x = def.at.x + bx * c + bz * n;
    const z = def.at.z - bx * n + bz * c;
    // The turned box's extent on the ground.
    const ex = (Math.abs(b.size[0] * c) + Math.abs(b.size[2] * n)) / 2;
    const ez = (Math.abs(b.size[0] * n) + Math.abs(b.size[2] * c)) / 2;
    lo = { x: Math.min(lo.x, x - ex), z: Math.min(lo.z, z - ez) };
    hi = { x: Math.max(hi.x, x + ex), z: Math.max(hi.z, z + ez) };
  }
  return { x: (lo.x + hi.x) / 2, z: (lo.z + hi.z) / 2 };
}

/** The edge of `area` nearest `p`: the wall a door stands in, how far from it `p` is, and the way out through it. */
export function nearestEdge(area: Area, p: Spot): { distance: number; out: { x: number; z: number }; line: Spot } {
  const edges = [
    { distance: Math.abs(p.x - area.x[0]), out: { x: -1, z: 0 }, line: { x: area.x[0], z: p.z } },
    { distance: Math.abs(p.x - area.x[1]), out: { x: 1, z: 0 }, line: { x: area.x[1], z: p.z } },
    { distance: Math.abs(p.z - area.z[0]), out: { x: 0, z: -1 }, line: { x: p.x, z: area.z[0] } },
    { distance: Math.abs(p.z - area.z[1]), out: { x: 0, z: 1 }, line: { x: p.x, z: area.z[1] } },
  ];
  return edges.reduce((a, b) => (b.distance < a.distance ? b : a));
}

/**
 * Where Elli stands outside `door` of `room`: `OUTSIDE` beyond its wall, opposite its middle, on the
 * ground there, in the location that holds that spot, and on its lane if that is seen from the side,
 * where a restore puts her. Null if no location holds it.
 */
export function outsideDoor(module: LevelModule, room: LocationDef, door: ObjectDef): Place | null {
  const edge = nearestEdge(room.area, doorMiddle(door));
  const p = { x: edge.line.x + edge.out.x * OUTSIDE, z: edge.line.z + edge.out.z * OUTSIDE };
  const around = locationAt(module.locations, p);
  if (around === null) return null;
  // Seen from the side, Elli stands on the lane, as a restore puts her: there, or nowhere.
  const l = module.locations.find((x) => x.id === around)!;
  if (l.view === "side") p.z = l.lane ?? 0;
  const location = locationAt(module.locations, p);
  if (location === null) return null;
  const ground = groundBelow(terrainOf(module), p.x, p.z, (door.at.y ?? 0) + 1.5);
  return Number.isFinite(ground) && Math.abs(ground) > 0.005 ? { location, ...p, y: ground } : { location, ...p };
}

/** Where Elli is put when she would be put inside `room` while it is closed: outside its first door. */
export function outsideOf(module: LevelModule, room: Id): Place | null {
  const l = module.locations.find((x) => x.id === room);
  const first = l?.doors?.[0];
  const door = first === undefined ? undefined : module.objects?.find((o) => o.id === first);
  return l && door ? outsideDoor(module, l, door) : null;
}

/**
 * Whether Elli could stand at `p`, as outside a door: on the ground, out of water and every hazard's
 * area, with room for her body among the shapes and the objects where they start. A check for a
 * level's author, so it reads the level as written.
 */
export function standable(module: LevelModule, p: Spot): boolean {
  const terrain = worldTerrain(module, initialWorld(module));
  const ground = groundBelow(terrain, p.x, p.z, (p.y ?? 0) + 1.5);
  if (!Number.isFinite(ground) || Math.abs(ground - (p.y ?? 0)) > 0.35) return false;
  const feet = { x: p.x, y: ground, z: p.z };
  if (waterAt(terrain, { ...feet, y: ground + 0.02 })) return false;
  if ((module.hazards ?? []).some((h) => inArea(h.area, p) && (h.below === undefined || ground < h.below))) return false;
  const r = body.radius;
  return roomFor(terrain, { x: p.x - r, y: ground + 0.05, z: p.z - r }, { x: p.x + r, y: ground + body.height, z: p.z + r });
}

/** The rooms closed for the page because a model they need, `library:ID`, couldn't be loaded. */
export function closedRooms(module: LevelModule, failed: ReadonlySet<AssetRef>): ReadonlySet<Id> {
  const closed = new Set<Id>();
  for (const l of module.locations) if (l.needs?.some((a) => failed.has(a))) closed.add(l.id);
  return closed;
}

/**
 * The closed room whose ground holds `p`, or null: with the sill's margin by default, as for where
 * Elli stands, whose location changes only half a metre past an edge; with `margin` 0, its own ground.
 */
export function closedRoomAt(module: LevelModule, p: Spot, closed: ReadonlySet<Id>, margin = LOCATION_MARGIN): LocationDef | null {
  if (closed.size === 0) return null;
  return module.locations.find((l) => closed.has(l.id) && inArea(l.area, p, margin)) ?? null;
}

const held = new WeakMap<WorldState, { closed: ReadonlySet<Id>; world: WorldState }>();

/**
 * The world as play shows it with the rooms in `closed`: each of their doors shut as written, wherever
 * the playthrough left it, so a door opened before stays shut while its room can't be entered. The
 * playthrough's own world, and so its save, is unchanged.
 */
export function heldShut(module: LevelModule, world: WorldState, closed: ReadonlySet<Id>): WorldState {
  if (closed.size === 0) return world;
  const kept = held.get(world);
  if (kept && kept.closed === closed) return kept.world;
  let objects = world.objects;
  for (const l of module.locations) {
    if (!closed.has(l.id)) continue;
    for (const id of l.doors ?? []) {
      const def = module.objects?.find((o) => o.id === id);
      if (!def) continue;
      const place: Place = { location: def.location, x: def.at.x, z: def.at.z };
      if (def.at.y !== undefined) place.y = def.at.y;
      if (objects === world.objects) objects = { ...world.objects };
      objects[id] = { place, state: def.state ?? "rest", yaw: def.yaw ?? 0 };
    }
  }
  const shown = objects === world.objects ? world : { ...world, objects };
  held.set(world, { closed, world: shown });
  return shown;
}

const shownStates = new WeakMap<LevelState, { closed: ReadonlySet<Id>; state: LevelState }>();

/** The playthrough as play shows it with the rooms in `closed`: its world with their doors held shut. */
export function shownState(module: LevelModule, state: LevelState, closed: ReadonlySet<Id>): LevelState {
  const world = heldShut(module, state.world, closed);
  if (world === state.world) return state;
  const kept = shownStates.get(state);
  if (kept && kept.closed === closed && kept.state.world === world) return kept.state;
  const shown = { ...state, world };
  shownStates.set(state, { closed, state: shown });
  return shown;
}

/**
 * Whether `offer` leads into a closed room: an interaction with one of its doors, or with anything
 * inside it, or picking up something there. Play offers none of them, so the door reads as one that
 * can't be used and Elli doesn't look at it.
 */
export function closedOff(module: LevelModule, offer: Offer, closed: ReadonlySet<Id>): boolean {
  if (closed.size === 0) return false;
  if (offer.object !== undefined && offer.kind === "level") {
    const room = roomOfDoor(module, offer.object);
    if (room && closed.has(room.id)) return true;
  }
  // Inside the room itself: its walls already keep her hand out, and something on the ground just
  // outside, as what she put down by its door, stays hers to pick up.
  return offer.place !== null && offer.kind !== "put" && closedRoomAt(module, offer.place, closed, 0) !== null;
}

/**
 * Where play restarts at checkpoint `id`: on it, or outside the first door of a closed room it lies
 * in, so Elli is never put inside a room that can't be entered.
 */
export function restartPlace(module: LevelModule, id: Id, closed: ReadonlySet<Id>): Place {
  const c = module.checkpoints.find((x) => x.id === id);
  if (!c) throw new Error(`There is no checkpoint "${id}".`);
  const at: Place = { location: c.location, ...c.at };
  const room = closedRoomAt(module, at, closed);
  return (room && outsideOf(module, room.id)) ?? at;
}

/** A room's door as it stands now, for guidance and checks. */
export interface DoorState {
  id: Id;
  room: Id;
  /** Whether it blocks the doorway, in a state it is solid in. */
  shut: boolean;
  /** The interactions Interact offers for it now, such as opening it. None for a door that can't be used. */
  offered: Id[];
  /** Whether its room is closed because a model it needs couldn't be loaded. */
  closed: boolean;
}

/** Every room's doors as `state` has them, with the rooms in `closed` held shut. */
export function doorStates(module: LevelModule, state: LevelState, closed: ReadonlySet<Id> = new Set()): DoorState[] {
  const shown = shownState(module, state, closed);
  const list = offers(module, shown);
  const doors: DoorState[] = [];
  for (const l of module.locations) {
    for (const id of l.doors ?? []) {
      const def = module.objects?.find((o) => o.id === id);
      const s = shown.world.objects[id];
      if (!def || !s) continue;
      const shut = typeof s.place === "object" && isShut(def, s.state);
      const offered = closed.has(l.id) ? [] : list.filter((o) => o.kind === "level" && o.object === id).map((o) => o.id);
      doors.push({ id, room: l.id, shut, offered, closed: closed.has(l.id) });
    }
  }
  return doors;
}
