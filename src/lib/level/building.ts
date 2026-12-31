// Puts a building into a level, by writing it out as what a level is made of: plain shapes, a location for each room, a turn
// over each sill, light sources and door objects. A level spreads them into its own lists, and can
// leave out, change or add to any of them, since they are its own data from then on. Nothing at run
// time knows of a building but the drawing of its parts. Pure, so it can be tested. See ./README.md,
// Buildings in levels.

import type { View } from "../controls";
import type { Panel } from "../buildings";
import { leafBoxes } from "../walkIn/door";
import { partBoxes, partSolid, type BuildingDoorway, type BuildingPart, type BuildingRoom, type PartBox, type WalkIn } from "../walkIn/building";
import type { Covering } from "../walkIn/coverings";
import type { Area, Box, BuildingDef, Downhill, DoorwayDef, Id, InteractionDef, LevelContext, LightSourceDef, LocationDef, ObjectChange, ObjectDef, RoofSnowDef, ShapeDef, SnowLies, Spot, TextKey, TurnDef, WorldState } from "./contract";

/** How a level uses one of a building's rooms: the location it becomes. */
export interface RoomUse {
  id: Id;
  name: TextKey;
  view: View;
  /** In a side view, the lane through it, which has to pass through its doorways. */
  lane?: number;
  distance?: number;
}

export interface BuildingUse {
  /** The building's id in the level. What it is written out as is named after it: `farmhouse-wall-back`. */
  id: Id;
  at: Spot;
  /** Which way its entrance faces: 0 for +z, towards the camera, 90 for +x, 180, 270. */
  yaw?: 0 | 90 | 180 | 270;
  /** Its roof's covering, one of those the building says suit it: its usual one by default. Give every building of a location the same. */
  covering?: Covering;
  /** Snow on its roofs, `thin` or `thick`, where it is `thawed`, and how it lies in an object's `states`: none by default. */
  snow?: RoofSnowDef;
  /** The location its outer doorways open onto. */
  outside: Id;
  /** The rooms the level uses, by the building's names for them. One left out has no location, sill or light. */
  rooms?: Readonly<Record<string, RoomUse>>;
  /**
   * The doorways that get a door, by the building's names for them. The others stand open. It is the
   * level's choice for each, and between two rooms it decides how they are seen: with a door, the wall
   * it hangs in stays while Elli is in either, and what is in the room beyond it with that. Left open,
   * the two are seen as one, without the wall between them, and she walks through.
   */
  doors?: Readonly<Record<string, { id: Id; name: TextKey }>>;
}

/** A building as a level's own data, to spread into its lists. */
export interface PlacedBuilding {
  buildings: BuildingDef[];
  locations: LocationDef[];
  turns: TurnDef[];
  sources: LightSourceDef[];
  shapes: ShapeDef[];
  /** Its doors, written shut. The level writes the interactions that open them, with `opened`, or takes them from `openDoors`. A door of two leaves is two objects, the second named with `-2`. */
  objects: ObjectDef[];
  /** What opening each leaf changes, by its id: `act: () => ({ objects: { [id]: house.opened[id]! } })`. */
  opened: Record<Id, ObjectChange>;
  /** The leaves of each door, by their ids: one, or two that open together. */
  leaves: Id[][];
}

export const round = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

/** A building's frame put into the level's: moved to `at` and turned by quarter turns. */
interface Frame {
  at: Spot;
  quarter: 0 | 1 | 2 | 3;
}

/** How `snow` lies as `world` has it: as in its object's state, where that says, and else as it does by itself. */
export function snowIn(snow: RoofSnowDef, world: WorldState): SnowLies {
  const state = snow.object === undefined ? undefined : world.objects[snow.object]?.state;
  return (state === undefined ? undefined : snow.states?.[state]) ?? snow;
}

/** How many quarter turns about y bring a building with the given `front` to face `yaw`. */
export function quarterOf(front: number, yaw = 0): 0 | 1 | 2 | 3 {
  return (((Math.round(front / (Math.PI / 2)) + Math.round(yaw / 90)) % 4) + 4) % 4 as 0 | 1 | 2 | 3;
}

const turnedBy = (q: number, x: number, z: number): [number, number] => (q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x]);

/** Where a place in a building's own frame lies in the level. */
export const spotIn = (f: Frame, x: number, z: number): { x: number; z: number } => {
  const [a, b] = turnedBy(f.quarter, x, z);
  return { x: round(f.at.x + a), z: round(f.at.z + b) };
};
const areaIn = (f: Frame, a: Area): Area => {
  const p = spotIn(f, a.x[0], a.z[0]);
  const q = spotIn(f, a.x[1], a.z[1]);
  return { x: [Math.min(p.x, q.x), Math.max(p.x, q.x)], z: [Math.min(p.z, q.z), Math.max(p.z, q.z)] };
};
const wayIn = (f: Frame, x: number, z: number): Downhill => {
  const [a, b] = turnedBy(f.quarter, x, z);
  return Math.abs(a) > Math.abs(b) ? (a > 0 ? "+x" : "-x") : b > 0 ? "+z" : "-z";
};
const WAY: Record<Downhill, [number, number]> = { "+x": [1, 0], "-x": [-1, 0], "+z": [0, 1], "-z": [0, -1] };
const boxIn = (f: Frame, b: PartBox): Pick<ShapeDef, "at" | "size" | "slope"> => {
  const { x, z } = spotIn(f, b.at[0], b.at[2]);
  const odd = f.quarter % 2 === 1;
  return {
    at: [x, round((f.at.y ?? 0) + b.at[1]), z],
    size: [round(odd ? b.size[2] : b.size[0]), round(b.size[1]), round(odd ? b.size[0] : b.size[2])],
    ...(b.slope ? { slope: { down: wayIn(f, ...WAY[b.slope.down]), degrees: b.slope.degrees } } : {}),
  };
};

/** How far a part's edge may lie inside a room's and still count as its wall, in metres. */
const WALL = 0.3;
/** What rises less than this above a room's floor doesn't hide Elli's room, so it stays: seen from above a parapet, and from the side, where the camera is low, only a sill. */
const LOW: Record<View, number> = { iso: 1, side: 0.4 };
/** What hangs wholly higher than this above a room's floor is over her head, as a roof or a loft's floor. */
const OVERHEAD = 1.5;

/**
 * Whether a part, by its boxes in the level, is to be hidden from `room` in its view: it hangs over
 * the room, as its roof, or stands on the camera's side of it, as the walls that face the camera and
 * whatever is in front of them. Seen from above that is the side of +x and of +z, and from the side,
 * of +z. What stands outside the room on that side of one of its porches is hidden too, since the
 * camera comes in from the porch's edge.
 */
export function hidesFrom(boxes: readonly Pick<Box, "at" | "size">[], room: { area: Area; floor: number; porches?: readonly Area[] }, view: View): boolean {
  if (boxes.length === 0) return false;
  const min = (k: 0 | 1 | 2) => Math.min(...boxes.map((b) => b.at[k] - b.size[k] / 2));
  const max = (k: 0 | 1 | 2) => Math.max(...boxes.map((b) => b.at[k] + b.size[k] / 2));
  if (max(1) < room.floor + LOW[view]) return false;
  const { x, z } = room.area;
  if (min(1) >= room.floor + OVERHEAD && min(0) < x[1] && max(0) > x[0] && min(2) < z[1] && max(2) > z[0]) return true;
  // The camera stands towards +z in both views, and towards +x too seen from above (../controls.ts).
  const facing = (a: Area) => min(2) >= a.z[1] - WALL || (view === "iso" && min(0) >= a.x[1] - WALL);
  // Outside the room, and more than its wall, as a porch's side: a far wall stays while she is inside.
  const outside = (k: 0 | 2, [from, to]: readonly [number, number]) => (max(k) <= from + WALL && min(k) < from - WALL) || (min(k) >= to - WALL && max(k) > to + WALL);
  return facing(room.area) || ((outside(0, x) || outside(2, z)) && (room.porches ?? []).some(facing));
}

/** A room of a building that a level uses: its location, and its ground there. */
interface UsedRoom {
  room: BuildingRoom;
  as: RoomUse;
  area: Area;
}

/** The rooms a door shuts off from each room, by the building's names: those reached from it only through a doorway given a door. */
function shutOff(b: WalkIn, rooms: readonly UsedRoom[], doors: BuildingUse["doors"]): (name: string) => string[] {
  const reached = (name: string, through: (doorway: BuildingDoorway) => boolean) => {
    const seen = [name];
    for (const at of seen) {
      for (const d of b.doorways) {
        const next = d.from === undefined ? undefined : d.into === at ? d.from : d.from === at ? d.into : undefined;
        if (next !== undefined && through(d) && !seen.includes(next) && rooms.some((r) => r.room.name === next)) seen.push(next);
      }
    }
    return seen;
  };
  return (name) => {
    const open = reached(name, (d) => !doors?.[d.name]);
    return reached(name, () => true).filter((r) => !open.includes(r));
  };
}

/** Whose a part is, by its boxes in the level: the rooms it stands in or hangs over, or for a wall, those it stands beside. */
function roomsOfPart(boxes: readonly Pick<Box, "at" | "size">[], rooms: readonly UsedRoom[]): UsedRoom[] {
  if (boxes.length === 0) return [];
  // How far the part reaches over a room's ground, the lesser of the two ways.
  const over = ({ area }: UsedRoom) =>
    Math.min(...([[0, area.x], [2, area.z]] as const).map(([k, [from, to]]) => Math.min(to, Math.max(...boxes.map((b) => b.at[k] + b.size[k] / 2))) - Math.max(from, Math.min(...boxes.map((b) => b.at[k] - b.size[k] / 2)))));
  const within = rooms.filter((r) => over(r) > WALL);
  return within.length > 0 ? within : rooms.filter((r) => over(r) > -WALL);
}

/** A door's leaf is this much under its doorway's width, and a turn this far wider than it on each side. */
const PLAY = 0.05;
/** How far inside a doorway the room has settled round Elli, in metres. */
const SETTLES = 0.95;
/** A door's handle, above the floor, and the lift from its spot to where she reaches (./reach.ts `REACH_LIFT`). */
const HANDLE = 1;
const LIFT = 0.3;

const alongAcross = (p: Panel, along: number, across: number): [number, number] => (p.axis === "x" ? [along, across] : [across, along]);

/** The leaves of a doorway's door, written shut, and how each stands open, swung into its room. */
function doorOf(f: Frame, d: BuildingDoorway, use: { id: Id; name: TextKey }, room: Id): { object: ObjectDef; opened: ObjectChange }[] {
  const p = d.panel;
  const leaves = d.door?.leaves ?? 1;
  const y = round((f.at.y ?? 0) + p.bottom + HANDLE - LIFT);
  const wide = (p.to - p.from - PLAY) / leaves;
  const high = p.top - p.bottom - PLAY;
  // Its leaf runs along x unturned, and a quarter turn either way brings it along z.
  const yaw = (p.axis === "x") === (f.quarter % 2 === 0) ? 0 : 90;
  const out = wayIn(f, ...alongAcross(p, 0, p.facing));
  // Which of the leaf's own faces looks out: its +z is the level's +z unturned, and its +x at 90.
  const outer = out[0] === "+" ? 1 : -1;
  return Array.from({ length: leaves }, (_, i) => {
    // The first leaf hangs by the doorway's lower side, the second by its higher one.
    const side = i === 0 ? 1 : -1;
    const hung = i === 0 ? p.from : p.to;
    const [a, b] = [spotIn(f, ...alongAcross(p, hung, p.at)), spotIn(f, ...alongAcross(p, hung + side, p.at))];
    // Which way along its own x the leaf runs from its hinge.
    const run = yaw === 0 ? Math.sign(b.x - a.x) : -Math.sign(b.z - a.z);
    const shut = spotIn(f, ...alongAcross(p, leaves === 1 ? (p.from + p.to) / 2 : hung + side * (PLAY / 2 + wide / 2), p.at));
    const open = spotIn(f, ...alongAcross(p, hung + side * 0.04, p.at - p.facing * (wide / 2 + 0.17)));
    // It swings about its hinge into the room, a quarter turn one way or the other: +90 brings what lay along +x to -z.
    const inward = spotIn(f, ...alongAcross(p, hung, p.at - p.facing));
    const swing = Math.abs(b.z - a.z - (inward.x - a.x)) + Math.abs(a.x - b.x - (inward.z - a.z)) < 1e-6 ? 90 : 270;
    const boxes: Box[] = leafBoxes(d.door, round(wide), round(high), outer, run > 0 ? -1 : 1, Math.min(HANDLE, high * 0.55)).map((b) => ({ ...b, at: [b.at[0], round(b.at[1] - HANDLE + LIFT), b.at[2]] }));
    return {
      object: { id: i === 0 ? use.id : `${use.id}-${i + 1}`, name: use.name, location: room, at: { ...shut, y }, yaw, state: "shut", solidIn: ["shut"], boxes },
      opened: { state: "open", place: { location: room, ...open, y }, yaw: (yaw + swing) % 360 },
    };
  });
}

/**
 * The interactions that open a placed building's doors, one for each leaf, each opening every leaf of
 * its doorway. `prompt` is what the player is asked. A level whose door does more writes its own.
 */
export function openDoors(placed: PlacedBuilding, prompt: TextKey): InteractionDef[] {
  return placed.leaves.flatMap((leaves) =>
    leaves.map((id) => ({
      id: `open-${id}`,
      target: { object: id },
      prompt,
      offered: (ctx: LevelContext) => ctx.world.objects[id]?.state === "shut",
      act: () => ({ objects: Object.fromEntries(leaves.map((leaf) => [leaf, placed.opened[leaf]!])) }),
    })),
  );
}

/** The ground a building's walls stand round: its walls' extent, or all its boxes' where it has none. */
function groundOf(b: WalkIn): Area {
  const walls = b.parts.filter((p) => p.pieces?.walls?.length);
  const boxes = (walls.length ? walls : b.parts).flatMap((p) => partBoxes(b, p));
  const edge = (k: 0 | 2, s: 1 | -1) => s * Math.max(...boxes.map((x) => s * x.at[k] + x.size[k] / 2));
  return { x: [edge(0, -1), edge(0, 1)], z: [edge(2, -1), edge(2, 1)] };
}

/** Writes `b` out as a level's own data. `placeBuilding` does it for a building of the catalogue, by id. */
export function writeOut(b: WalkIn, use: BuildingUse): PlacedBuilding {
  if (use.covering && !b.coverings?.includes(use.covering)) throw new Error(`${b.id} doesn't take ${use.covering}: ${b.coverings?.join(", ") ?? "it keeps its own thatch"}.`);
  const f: Frame = { at: use.at, quarter: quarterOf(b.front, use.yaw) };
  const ground = use.at.y ?? 0;
  const rooms = Object.entries(use.rooms ?? {}).map(([name, as]) => {
    const room = b.rooms.find((r) => r.name === name);
    if (!room) throw new Error(`${b.id} has no room "${name}": it has ${b.rooms.map((r) => r.name).join(", ") || "none"}.`);
    return { room, as, area: areaIn(f, room.area) };
  });
  for (const name of Object.keys(use.doors ?? {})) if (!b.doorways.some((d) => d.name === name)) throw new Error(`${b.id} has no doorway "${name}".`);
  const used = (name: string) => rooms.find((r) => r.room.name === name);
  const placed: PlacedBuilding = {
    buildings: [],
    locations: rooms.map(({ room, as, area }) => locationOf(room, as, area, ground)),
    turns: [],
    sources: [],
    shapes: b.parts.flatMap((part) => shapesOf(f, b, part, use.id, rooms, shutOff(b, rooms, use.doors))),
    objects: [],
    opened: {},
    leaves: [],
  };
  const doorways: DoorwayDef[] = [];
  for (const d of b.doorways) {
    const into = used(d.into);
    const from = d.from === undefined ? { id: use.outside, lane: undefined } : used(d.from)?.as;
    // A doorway of a room the level doesn't use is only a gap in a wall.
    if (!into || !from) continue;
    const p = d.panel;
    const door = use.doors?.[d.name];
    if (door) {
      const location = placed.locations.find((l) => l.id === into.as.id)!;
      const leaves = doorOf(f, d, door, into.as.id);
      placed.leaves.push(leaves.map((l) => l.object.id));
      for (const { object, opened } of leaves) {
        placed.objects.push(object);
        placed.opened[object.id] = opened;
        location.doors = [...(location.doors ?? []), object.id];
      }
    }
    const middle = (p.from + p.to) / 2;
    const out = wayIn(f, ...alongAcross(p, 0, p.facing));
    doorways.push({ room: into.as.id, at: { ...spotIn(f, ...alongAcross(p, middle, p.at)), y: round(ground + p.bottom) }, out });
    // The sill: from the wall's outer face, or its porch's edge, to a step inside.
    const deep = d.porch && (p.axis === "x" ? d.porch.z : d.porch.x)[p.facing > 0 ? 1 : 0];
    const outer = deep ?? p.at + p.facing * (b.log.diameter / 2);
    const inner = p.at - p.facing * SETTLES;
    const sides = d.porch ? (p.axis === "x" ? d.porch.x : d.porch.z) : ([p.from - PLAY, p.to + PLAY] as const);
    const [a0, a1] = [alongAcross(p, sides[0], outer), alongAcross(p, sides[1], inner - p.facing * PLAY)];
    const area = areaIn(f, { x: [Math.min(a0[0], a1[0]), Math.max(a0[0], a1[0])], z: [Math.min(a0[1], a1[1]), Math.max(a0[1], a1[1])] });
    const onLane = (at: { x: number; z: number }) => (into.as.view === "side" && (out === "+x" || out === "-x") ? { ...at, z: into.as.lane ?? 0 } : at);
    placed.turns.push({
      id: `${use.id}-${d.name}-sill`,
      from: from.id,
      to: into.as.id,
      area,
      begins: onLane(spotIn(f, ...alongAcross(p, middle, outer))),
      settles: onLane(spotIn(f, ...alongAcross(p, middle, inner))),
    });
  }
  for (const l of b.lights) {
    if (!used(l.room)) continue;
    const door = l.doorway === undefined ? undefined : use.doors?.[l.doorway];
    placed.sources.push({
      id: `${use.id}-${l.name}`,
      at: { ...spotIn(f, l.at[0], l.at[2]), y: round(ground + l.at[1]) },
      ...(door ? { object: door.id, states: { shut: 0 } } : {}),
      colour: l.colour,
      strength: l.strength,
      reach: l.reach,
      ...(l.window ? { window: true } : {}),
    });
  }
  placed.buildings.push({ id: use.id, building: b.id, at: use.at, yaw: use.yaw ?? 0, ...(use.covering ? { covering: use.covering } : {}), ...(use.snow ? { snow: use.snow } : {}), area: areaIn(f, groundOf(b)), ...(doorways.length ? { doorways } : {}) });
  return placed;
}

const locationOf = (room: BuildingRoom, as: RoomUse, area: Area, ground: number): { -readonly [K in keyof LocationDef]: LocationDef[K] } => ({
  id: as.id,
  name: as.name,
  kind: "interior",
  view: as.view,
  area,
  ...(as.lane !== undefined ? { lane: as.lane } : {}),
  ...(as.distance !== undefined ? { distance: as.distance } : {}),
  ceiling: round(ground + room.ceiling),
});

/**
 * A part's shapes, hidden from the rooms it would hide. But what stands beyond a door stays: from a
 * room, the wall its door hangs in and all that is in the room behind it show as they do in there,
 * so that Elli never stands before a door she can't see.
 */
function shapesOf(f: Frame, b: WalkIn, part: BuildingPart, id: Id, rooms: readonly UsedRoom[], beyond: (name: string) => string[]): ShapeDef[] {
  const boxes = partBoxes(b, part).map((x) => boxIn(f, x));
  const porches = (room: BuildingRoom) => b.doorways.flatMap((d) => (d.into === room.name && d.porch ? [areaIn(f, d.porch)] : []));
  const hides = ({ room, as, area }: UsedRoom) => part.hiddenFrom?.includes(room.name) ?? hidesFrom(boxes, { area, floor: (f.at.y ?? 0) + room.floor, porches: porches(room) }, as.view);
  const shownIn = roomsOfPart(boxes, rooms).filter((r) => !hides(r)).map((r) => r.room.name);
  const from = rooms.filter((r) => hides(r) && !beyond(r.room.name).some((name) => shownIn.includes(name))).map((r) => r.as.id);
  return boxes.map((x, i) => ({
    id: boxes.length === 1 ? `${id}-${part.name}` : `${id}-${part.name}-${i + 1}`,
    ...x,
    ...(partSolid(part) ? {} : { solid: false }),
    ...(from.length ? { hiddenFrom: from } : {}),
    of: { building: id, part: part.name },
  }));
}

/** A placed building's shapes without the parts named, which are then neither solid nor drawn. */
export function without(shapes: readonly ShapeDef[], ...parts: string[]): ShapeDef[] {
  for (const p of parts) if (!shapes.some((s) => s.of?.part === p)) throw new Error(`There is no part "${p}" to leave out: there is ${[...new Set(shapes.flatMap((s) => s.of?.part ?? []))].join(", ")}.`);
  return shapes.filter((s) => s.of?.part === undefined || !parts.includes(s.of.part));
}
