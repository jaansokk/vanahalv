// A room's own light. Sun and sky don't light what is inside a room, an interior with a ceiling,
// beyond a low floor of light: only the level's light sources inside it do, each near itself and in
// its own room. Worked out from the world, the time of day and where Elli stands, never saved. Pure,
// so it can be tested. See ./README.md.

import type { TimeOfDay } from "../timeOfDay";
import type { Id, LevelModule, LevelState, LightSourceDef } from "./contract";
import { contextAt } from "./light";

/** Trial values for a room's light, kept together. */
export const ROOM_LIGHT = {
  /** The share of sun and sky light that still reaches inside a room, so a room without a source is dark but not black. */
  floor: 0.2,
  /** The most sources that shine at once, and in one room. */
  most: 4,
  /** The most rooms a level may have. */
  rooms: 8,
  /** How high a source shines from without a `y`. */
  height: 1,
  /** How high above Elli's feet a source she carries shines from, as from her hand. */
  carried: 1,
  /** How high above where an object rests its light shines from. */
  resting: 0.3,
  /** The brightest a source may be, and how far one may reach, in metres. */
  strength: 20,
  reach: [0.5, 12] as const,
};

/** How much of its strength a window or a doorway lets in at each time of day. */
export const WINDOW_LIGHT: Readonly<Record<TimeOfDay, number>> = {
  "early-morning": 0.25,
  sunrise: 0.6,
  daytime: 1,
  sunset: 0.5,
  evening: 0.15,
  night: 0,
};

/** A room's space: its area from the ground below to its ceiling. */
export interface Room {
  id: Id;
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

/** How deep under the ground a room reaches, so that all of its floor is in it. */
const BELOW = -100;

const roomCache = new WeakMap<LevelModule, readonly Room[]>();

/** The level's rooms: its interiors with a ceiling, in order. */
export function roomsOf(module: LevelModule): readonly Room[] {
  let rooms = roomCache.get(module);
  if (!rooms) {
    rooms = module.locations
      .filter((l) => l.kind === "interior" && typeof l.ceiling === "number")
      .map((l) => ({ id: l.id, min: [l.area.x[0], BELOW, l.area.z[0]] as const, max: [l.area.x[1], l.ceiling!, l.area.z[1]] as const }));
    roomCache.set(module, rooms);
  }
  return rooms;
}

/** The index of the room a point is in, below its ceiling, or -1 outside every room. As the shader decides it. */
export function roomAt(rooms: readonly Room[], x: number, y: number, z: number): number {
  for (let i = 0; i < rooms.length; i++) {
    const { min, max } = rooms[i]!;
    if (x >= min[0] && y >= min[1] && z >= min[2] && x < max[0] && y < max[1] && z < max[2]) return i;
  }
  return -1;
}

/** A source shining now: where, its colour, its strength now, its reach, and its room's index or -1. */
export interface Shining {
  id: Id;
  at: readonly [number, number, number];
  colour: string;
  strength: number;
  reach: number;
  room: number;
}

/** Elli's feet, for a source she carries and for which sources are nearest. */
export interface Feet {
  x: number;
  y: number;
  z: number;
}

/** Where a source shines from and how strong it is now, or null while it is out. */
function shine(s: LightSourceDef, module: LevelModule, state: LevelState, time: TimeOfDay, feet: Feet | null): Omit<Shining, "id" | "colour" | "reach" | "room"> | null {
  const world = state.world;
  if (s.active) {
    try {
      if (s.active(contextAt(state, null)) !== true) return null;
    } catch {
      return null;
    }
  }
  let share = s.window ? WINDOW_LIGHT[time] : 1;
  let from: [number, number, number] | null = s.at ? [s.at.x, s.at.y ?? ROOM_LIGHT.height, s.at.z] : null;
  if (s.object !== undefined) {
    const def = module.objects?.find((o) => o.id === s.object);
    const o = world.objects[s.object];
    if (!def || !o || o.place === "gone" || def.hiddenIn?.includes(o.state)) return null;
    share *= Math.min(1, Math.max(0, s.states?.[o.state] ?? 1));
    if (!from) {
      if (o.place === "carried") {
        if (!feet) return null;
        from = [feet.x, feet.y + ROOM_LIGHT.carried, feet.z];
      } else from = [o.place.x, (o.place.y ?? 0) + ROOM_LIGHT.resting, o.place.z];
    }
  }
  if (!from) return null;
  const strength = Math.min(ROOM_LIGHT.strength, Math.max(0, s.strength)) * share;
  return strength > 0 ? { at: from, strength } : null;
}

/**
 * The sources shining now, at most `ROOM_LIGHT.most`: those in the room Elli is in first, then the
 * nearest to her, with each one's room. A source that is out, as a fire at a share of 0, a window at
 * night or one whose check doesn't hold, isn't among them. `state` is the playthrough as shown.
 */
export function shiningAt(module: LevelModule, state: LevelState, time: TimeOfDay, feet: Feet | null): Shining[] {
  const rooms = roomsOf(module);
  const hers = feet ? roomAt(rooms, feet.x, feet.y + 0.1, feet.z) : -1;
  const all: (Shining & { far: number })[] = [];
  for (const s of module.sources ?? []) {
    const lit = shine(s, module, state, time, feet);
    if (!lit) continue;
    const [x, y, z] = lit.at;
    const room = roomAt(rooms, x, y, z);
    const far = (room === hers ? 0 : 1e6) + (feet ? Math.hypot(x - feet.x, z - feet.z) : 0);
    all.push({ id: s.id, at: lit.at, colour: s.colour, strength: lit.strength, reach: Math.min(ROOM_LIGHT.reach[1], Math.max(ROOM_LIGHT.reach[0], s.reach)), room, far });
  }
  return all
    .sort((a, b) => a.far - b.far)
    .slice(0, ROOM_LIGHT.most)
    .map((s) => ({ id: s.id, at: s.at, colour: s.colour, strength: s.strength, reach: s.reach, room: s.room }));
}
