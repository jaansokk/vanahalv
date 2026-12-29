// What fades out for the camera, and at what pace: a room's roof and the walls that face the camera,
// and a room's doors, with the wall they hang in or once they stand open. Where Elli is decides only which way a fade goes. Then
// it runs at its own pace, whether she walks on, stops or runs. Pure, so it can be tested. See
// ./README.md, Doors and interiors.

import type { Id, LevelModule, ObjectDef, WorldState } from "./contract";
import { doorMiddle, isShut } from "./doors";
import { inArea } from "./place";
import { hiddenIn, turnProgress, type Shot } from "./turns";

/** The trial's values, kept together so they can be tuned in one place. */
export const FADE = {
  /** How long a whole fade takes, out or back in, in seconds. One turned back partway takes less. */
  seconds: 0.5,
  /**
   * The share of the camera's shot that is the room's (./turns.ts `hiddenIn`) from which its walls go,
   * a step onto the sill, and the share down to which they stay gone as she leaves, almost off it.
   * Apart, so that standing at either never flickers.
   */
  goes: 0.1,
  stays: 0.02,
};

/** One fade: whether it is going out, or gone, and how far it is, from 0, whole, to 1, gone. */
export interface Fade {
  out: boolean;
  gone: number;
}

/** Every fade of a level, by what fades: `wallsKey` and `doorKey`. */
export type Fades = ReadonlyMap<string, Fade>;

/** What fades together: every shape hidden from the same locations. Undefined for a shape that is never hidden. */
export const wallsKey = (hiddenFrom: readonly Id[] | undefined): string | undefined => (hiddenFrom?.length ? `walls ${hiddenFrom.join(" ")}` : undefined);
export const doorKey = (door: Id): string => `door ${door}`;

/** The interiors reached from `room` without going outside, itself included: the rooms of its building. */
export function roomsWith(module: LevelModule, room: Id): Id[] {
  const interior = (id: Id) => module.locations.find((l) => l.id === id)?.kind === "interior";
  const rooms = [room];
  for (const at of rooms) {
    for (const t of module.turns ?? []) {
      const next = t.from === at ? t.to : t.to === at ? t.from : null;
      if (next !== null && interior(next) && !rooms.includes(next)) rooms.push(next);
    }
  }
  return rooms;
}

/** How far past a door's edge its wall is looked for, in metres: past the play round a leaf, and within the narrowest wall. */
const BESIDE = 0.15;

/**
 * The locations from which the wall `door` hangs in is hidden, by what stands on either side of it and
 * over it as it is written, shut: those most of that is hidden from, so that a wall it only meets in a
 * corner, or a roof that lies on it, doesn't count for its own. None for a door in no wall.
 */
export function wallHiddenFrom(module: LevelModule, door: ObjectDef): Id[] {
  const boxes = door.boxes ?? [];
  if (boxes.length === 0) return [];
  const edge = (k: 0 | 1, side: 1 | -1) => side * Math.max(...boxes.map((b) => side * b.at[k] + b.size[k] / 2));
  const [left, right, foot, top] = [edge(0, -1), edge(0, 1), edge(1, -1), edge(1, 1)];
  const yaw = ((door.yaw ?? 0) * Math.PI) / 180;
  const point = (along: number, up: number) => [door.at.x + along * Math.cos(yaw), (door.at.y ?? 0) + up, door.at.z - along * Math.sin(yaw)];
  const around = [point(left - BESIDE, (foot + top) / 2), point(right + BESIDE, (foot + top) / 2), point((left + right) / 2, top + BESIDE)]
    .map((p) => (module.shapes ?? []).filter((s) => p.every((v, k) => Math.abs(v - s.at[k]!) <= s.size[k]! / 2 + 0.01)))
    .filter((shapes) => shapes.length > 0);
  return module.locations.map((l) => l.id).filter((id) => around.filter((shapes) => shapes.some((s) => s.hiddenFrom?.includes(id))).length * 2 > around.length);
}

interface Fading {
  key: string;
  /** The locations it is hidden from. For a door, while it stands open. */
  from: readonly Id[];
  door?: ObjectDef;
  /** The locations a shut door is hidden from: those its wall is. */
  shutFrom?: readonly Id[];
}

const fadings = new WeakMap<LevelModule, Fading[]>();

/** All that can fade in `module`. Read once per module. */
function fadingIn(module: LevelModule): Fading[] {
  let list = fadings.get(module);
  if (!list) {
    const all = new Map<string, Fading>();
    for (const s of [...(module.shapes ?? []), ...(module.objects ?? [])]) {
      const key = wallsKey(s.hiddenFrom);
      if (key !== undefined) all.set(key, { key, from: s.hiddenFrom! });
    }
    for (const l of module.locations) {
      for (const id of l.doors ?? []) {
        const door = module.objects?.find((o) => o.id === id);
        if (door?.boxes) all.set(doorKey(id), { key: doorKey(id), from: roomsWith(module, l.id), door, shutFrom: wallHiddenFrom(module, door) });
      }
    }
    list = [...all.values()];
    fadings.set(module, list);
  }
  return list;
}

/** Whether a door stands open in `world`, in a state that doesn't block, or shut. Neither, if it isn't there. */
function stands(door: ObjectDef, world: WorldState): "open" | "shut" | null {
  const s = world.objects[door.id];
  return s === undefined || typeof s.place !== "object" ? null : isShut(door, s.state) ? "shut" : "open";
}

/** How far outside a sill's ground a door still counts as over it, in metres: a sill may begin at its door's line. */
const OVER_SILL = 0.2;

const sillDoors = new WeakMap<LevelModule, Map<Id, { door: ObjectDef; progress: number }[]>>();

/** The doors over each turn's sill, by the turn, with how far along it each hangs. Read once per module. */
function doorsOver(module: LevelModule, turn: Id): { door: ObjectDef; progress: number }[] {
  let all = sillDoors.get(module);
  if (!all) {
    all = new Map(
      (module.turns ?? []).map((t) => {
        const ids = module.locations.flatMap((l) => (l.id === t.from || l.id === t.to ? (l.doors ?? []) : []));
        const doors = (module.objects ?? []).filter((o) => ids.includes(o.id) && inArea(t.area, doorMiddle(o), OVER_SILL));
        return [t.id, doors.map((door) => ({ door, progress: turnProgress(t, doorMiddle(door)) }))];
      }),
    );
    sillDoors.set(module, all);
  }
  return all.get(turn) ?? [];
}

/**
 * The camera's shot as the fades take it. The camera may turn from well before a door, as from a
 * porch's edge, but a shut door keeps the room behind it closed: over its sill, all of the shot is
 * the location's on Elli's side of it, until it opens.
 */
function heldByDoor(module: LevelModule, world: WorldState, shot: Shot): Shot {
  if (shot.turn === null) return shot;
  const shut = doorsOver(module, shot.turn).find(({ door }) => stands(door, world) === "shut");
  return shut ? { ...shot, blend: shot.progress < shut.progress ? 0 : 1 } : shot;
}

/**
 * Every fade `dt` seconds after `was`, with the camera's shot now `shot`. Shapes go while the shot is
 * a location's they are hidden from, but never before the door between has opened. No door is left
 * standing without its wall: a shut one goes and comes back with the wall it hangs in, and can be used
 * all the while. An open one, which stands out into the room and in the way, goes while the shot is any
 * room's of its building: with the walls as Elli walks in, or as soon as she opens it from inside. With
 * no `was`, as when she is put somewhere, each is at its end at once.
 */
export function stepFades(module: LevelModule, world: WorldState, shot: Shot, was: Fades | null = null, dt = 0): Fades {
  const seen = heldByDoor(module, world, shot);
  return new Map(
    fadingIn(module).map(({ key, from, door, shutFrom }) => {
      const before = was?.get(key);
      const share = hiddenIn(seen, door && stands(door, world) !== "open" ? shutFrom : from);
      const out = share >= (before?.out ? FADE.stays : FADE.goes);
      const step = dt / FADE.seconds;
      const gone = before ? Math.min(1, Math.max(0, before.gone + (out ? step : -step))) : out ? 1 : 0;
      return [key, { out, gone }];
    }),
  );
}

/** How far gone what `key` names is, from 0, whole, to 1. */
export const goneBy = (fades: Fades, key: string | undefined): number => (key === undefined ? 0 : (fades.get(key)?.gone ?? 0));

/** How opaque something is, `gone` of the way through its fade, eased at both ends. */
export const opacityAt = (gone: number): number => 1 - gone * gone * (3 - 2 * gone);
