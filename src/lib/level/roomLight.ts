// A room's own light. Sun and sky don't light what is inside a room, an interior with a ceiling,
// beyond a low floor of light: only the level's light sources inside it do, each near itself and in
// its own room. A room the player has no way to light is never left dark: it has existing light, a
// soft light of its own. Worked out from the world, the time of day and where Elli stands, never
// saved. Pure, so it can be tested. See ./README.md.

import { easeStep } from "../move";
import type { TimeOfDay } from "../timeOfDay";
import type { Vec3 } from "../traversal/body";
import { borneIn, borneNow } from "./bearing";
import type { Id, KeptState, LevelModule, LevelState, LightSourceDef, ObjectDef, Place, WorldState } from "./contract";
import { mixed, type Shares } from "./daylight";
import { contextAt } from "./light";
import { commitStaged, interact, offers, readThrough } from "./state";

/** Trial values for a room's light, kept together. */
export const ROOM_LIGHT = {
  /** The share of sun and sky light that still reaches inside a room, beyond its sources and any existing light. */
  floor: 0.2,
  /** The most sources that shine at once in one room, and outside every room. */
  most: 4,
  /** The most rooms a level may have. */
  rooms: 8,
  /** How high a source shines from without a `y`. */
  height: 1,
  /** How high above Elli's feet a source she carries shines from, when where her hands hold it isn't known. */
  carried: 1,
  /** How high above where an object rests, or where her hands hold it, its light shines from, when none of its boxes glows with it. */
  resting: 0.3,
  /** The brightest a source may be, and how far one may reach, in metres. */
  strength: 20,
  reach: [0.5, 12] as const,
  /** How fast a source comes up or goes down, as a rate a second, and how many seconds one may take to come up, or to go down. */
  comes: 3,
  rises: [1, 20] as const,
  /**
   * The least strength, after its shares, at which one source counts as lighting a room: what
   * lights the floor round it as daylight does. A room where no light the player could get reaches
   * it has existing light, and what weaker light it has, as a window at dusk, adds to that.
   */
  enough: 4,
  /**
   * A room's existing light: a soft, warm light all through it, from no one place, in this colour
   * and at this level, as the sky's light is measured. It is added to the floor of sun and sky.
   */
  existing: { colour: "#d9c7a8", level: 1.2 },
  /** The most states of the world looked through for a way to light a room. */
  explore: 512,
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
  /** How long it takes to come up, and to go down, where the level says. */
  rises?: number;
  falls?: number;
}

/** Where a thing in a companion's hands is drawn now, or on its way to them or from them: its base, how far it is turned, in radians, and how much of whoever has it shows, from 0 to 1. */
export interface InHands extends Vec3 {
  yaw: number;
  shown: number;
}

/**
 * Elli's feet, for a source she carries and for which sources are nearest, and where her hands hold
 * what she carries, `held`, turned `heldYaw` radians, as it is drawn there (./gesture.ts `heldAt`).
 */
export interface Feet {
  x: number;
  y: number;
  z: number;
  held?: Vec3 | null;
  heldYaw?: number;
  /** Where what companions bear is drawn, by object (../../world/inHands.ts). */
  borne?: ReadonlyMap<Id, InHands>;
}

const DEG = Math.PI / 180;

/** `p` turned about the vertical by `yaw` radians, as a turned group turns what is in it. */
const turned = (p: readonly [number, number, number], yaw: number): [number, number, number] => [
  p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw),
  p[1],
  -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw),
];

const middles = new WeakMap<ObjectDef, Map<Id, readonly [number, number, number] | null>>();

/** The middle of an object's boxes that glow with source `id`, in the object's own frame, or null if none does. */
function glowMiddle(def: ObjectDef, id: Id): readonly [number, number, number] | null {
  let byId = middles.get(def);
  if (!byId) middles.set(def, (byId = new Map()));
  if (byId.has(id)) return byId.get(id)!;
  const boxes = def.boxes?.filter((b) => b.glowsWith === id) ?? [];
  const n = boxes.length;
  const middle = n === 0 ? null : ([0, 1, 2].map((k) => boxes.reduce((sum, b) => sum + b.at[k]!, 0) / n) as [number, number, number]);
  byId.set(id, middle);
  return middle;
}

/**
 * A source's share of its strength in `state` now, from 0 to 1: its window's share by the time of
 * day, its object's state's, and none while its object is hidden or gone or its check doesn't hold.
 */
export function shareOf(s: LightSourceDef, module: LevelModule, state: LevelState, time: TimeOfDay | Shares): number {
  if (s.active) {
    try {
      if (s.active(contextAt(state, null)) !== true) return 0;
    } catch {
      return 0;
    }
  }
  let share = s.window ? mixed(time, (t) => WINDOW_LIGHT[t]) : 1;
  if (s.object !== undefined) {
    const def = module.objects?.find((o) => o.id === s.object);
    const o = state.world.objects[s.object];
    // In a companion's hands it isn't seen where it lies, but it is seen.
    if (!def || !o || o.place === "gone" || (def.hiddenIn?.includes(o.state) && !borneIn(module, s.object, o.state))) return 0;
    share *= Math.min(1, Math.max(0, s.states?.[o.state] ?? 1));
  }
  return share;
}

/**
 * Where a source shines from in `world`: its `at`; or where its object is, from the middle of the
 * object's boxes that glow with it, or else a little above it, turned with it, where it rests or in
 * Elli's hands, or in a companion's; or 1 m above her feet while she carries it and where her hands are isn't known; or
 * `"carried"` while she carries it, or a companion who is there does, and where they are isn't known; or
 * null when it is nowhere, as with a companion who is away.
 */
function whereFrom(s: LightSourceDef, module: LevelModule, world: WorldState, feet: Feet | null): [number, number, number] | "carried" | null {
  if (s.at) return [s.at.x, s.at.y ?? ROOM_LIGHT.height, s.at.z];
  if (s.object === undefined) return null;
  const def = module.objects?.find((o) => o.id === s.object);
  const o = world.objects[s.object];
  if (!def || !o || o.place === "gone") return null;
  let origin: readonly [number, number, number];
  let yaw: number;
  const borne = feet?.borne?.get(s.object);
  if (borne) {
    origin = [borne.x, borne.y, borne.z];
    yaw = borne.yaw;
  } else if (borneIn(module, s.object, o.state)) return !feet && borneNow(module, world, s.object) ? "carried" : null;
  else if (o.place === "carried") {
    if (!feet) return "carried";
    if (!feet.held) return [feet.x, feet.y + ROOM_LIGHT.carried, feet.z];
    origin = [feet.held.x, feet.held.y, feet.held.z];
    yaw = feet.heldYaw ?? 0;
  } else {
    origin = [o.place.x, o.place.y ?? 0, o.place.z];
    yaw = o.yaw * DEG;
  }
  const d = turned(glowMiddle(def, s.id) ?? [0, ROOM_LIGHT.resting, 0], yaw);
  return [origin[0] + d[0], origin[1] + d[1], origin[2] + d[2]];
}

/** Where source `id` would shine from now, lit or not, or null when that isn't known. */
export function shinesFrom(module: LevelModule, world: WorldState, feet: Feet | null, id: Id): Shining["at"] | null {
  const s = module.sources?.find((x) => x.id === id);
  const at = s ? whereFrom(s, module, world, feet) : null;
  return at === "carried" ? null : at;
}

/** The room a source shines in with the level in `world`, by its index, or -1 outside every room, as above one's ceiling, in Elli's hands or nowhere. */
export function sourceRoom(s: LightSourceDef, module: LevelModule, world: WorldState): number {
  const at = whereFrom(s, module, world, null);
  return !at || at === "carried" ? -1 : roomAt(roomsOf(module), at[0], at[1], at[2]);
}

/** The strength a source gives now, its shares and its limit applied. */
const strengthOf = (s: LightSourceDef, share: number) => Math.min(ROOM_LIGHT.strength, Math.max(0, s.strength)) * share;

/**
 * The sources shining now, with each one's room, in the level's order: in every room at once, so a
 * room seen from outside or from another keeps its light wherever Elli goes. Only where more than
 * `ROOM_LIGHT.most` would shine in one room, as with a lamp carried in, or outside every room, do
 * the nearest to her go first. A source that is out, as a fire at a share of 0, a window at night or
 * one whose check doesn't hold, isn't among them. `state` is the playthrough as shown.
 */
export function shiningAt(module: LevelModule, state: LevelState, time: TimeOfDay | Shares, feet: Feet | null): Shining[] {
  const all = allShining(module, state, time, feet);
  const far = (s: Shining) => (feet ? Math.hypot(s.at[0] - feet.x, s.at[2] - feet.z) : 0);
  return all.filter((s) => {
    const nearer = all.filter((o) => o.room === s.room && (far(o) < far(s) || (far(o) === far(s) && all.indexOf(o) < all.indexOf(s))));
    return nearer.length < ROOM_LIGHT.most;
  });
}

/** Every source that isn't out, where it is now, those too far from Elli to light what is round them too: for what gives them back, as ice does. */
export function allShining(module: LevelModule, state: LevelState, time: TimeOfDay | Shares, feet: Feet | null): Shining[] {
  const rooms = roomsOf(module);
  const all: Shining[] = [];
  for (const s of module.sources ?? []) {
    const strength = strengthOf(s, shareOf(s, module, state, time));
    if (strength <= 0) continue;
    const at = whereFrom(s, module, state.world, feet);
    if (!at || at === "carried") continue;
    const reach = Math.min(ROOM_LIGHT.reach[1], Math.max(ROOM_LIGHT.reach[0], s.reach));
    // It comes and goes with whoever bears it.
    const shown = (s.object !== undefined && !s.at ? feet?.borne?.get(s.object)?.shown : undefined) ?? 1;
    if (shown <= 0) continue;
    all.push({ id: s.id, at, colour: s.colour, strength: strength * shown, reach, room: roomAt(rooms, ...at), rises: s.rises, ...(s.falls !== undefined && { falls: s.falls }) });
  }
  return all;
}

/** How strong a source is `dt` seconds on, from `was` on its way to `to`: soon there, or evenly over the seconds it `rises`, if it is coming up, or `falls`, if it is going down from `full`. */
export function strengthAfter(was: number, to: number, dt: number, rises?: number, falls?: number, full = was): number {
  if (rises !== undefined && to > was) return Math.min(to, was + (to * dt) / rises);
  if (falls !== undefined && to < was) return Math.max(to, was - (full * dt) / falls);
  const next = was + (to - was) * easeStep(dt, ROOM_LIGHT.comes, false);
  return Math.abs(next - to) < 0.005 ? to : next;
}

/** A source on its way to how it is to shine: `full` is how strong it was when it last shone as it should, for how fast it `falls`, and `over`, that it has come from another room and isn't as strong here yet. */
export interface Easing extends Shining {
  full: number;
  over?: true;
}

/**
 * The sources that `was` shining, `dt` seconds on their way to those that shine `now`: each where it is
 * now, and only its strength eased. One that goes from one room to another, as in the hands of somebody
 * at a doorway, comes up in that one while it goes down in this, from where it is by then: it is one light on both
 * sides of the sill. One that goes out does so where `where` has it by then. By source and room.
 */
export function eased(was: ReadonlyMap<string, Easing>, now: readonly Shining[], dt: number, where: (id: Id) => Shining["at"] | null = () => null): Map<string, Easing> {
  const key = (s: Shining) => `${s.id}|${s.room}`;
  const shone = new Set([...was.values()].map((s) => s.id));
  const next = new Map<string, Easing>();
  for (const s of now) {
    const from = was.get(key(s));
    // Carried over a sill it doesn't catch all over again.
    const over = from ? from.over : shone.has(s.id);
    const strength = strengthAfter(from?.strength ?? 0, s.strength, dt, over ? undefined : s.rises, s.falls, from?.full);
    next.set(key(s), { ...s, strength, full: strength > s.strength ? (from?.full ?? strength) : strength, ...(over && strength < s.strength && { over }) });
  }
  for (const [k, s] of was) {
    if (next.has(k)) continue;
    const on = now.find((n) => n.id === s.id);
    const strength = strengthAfter(s.strength, 0, dt, undefined, on ? undefined : s.falls, s.full);
    if (strength > 0) next.set(k, { ...s, at: on?.at ?? where(s.id) ?? s.at, strength });
  }
  return next;
}

/**
 * Each source's share of its strength now, by id, from 0 to 1, for what glows with it (`Box.glowsWith`):
 * every source, whether or not it is among those that shine.
 */
export function glowShares(module: LevelModule, state: LevelState, time: TimeOfDay | Shares): Record<Id, number> {
  const shares: Record<Id, number> = {};
  for (const s of module.sources ?? []) shares[s.id] = shareOf(s, module, state, time);
  return shares;
}

/** The strongest light the player could get in a room: which source, how strong, and what the player does first, by offer. */
export interface RoomBest {
  source: Id;
  strength: number;
  /** The offers taken to get it, in order, as `take:lamp` or an interaction's id: none if it shines now. */
  after: string[];
}

/** How a room is lit: whether it has existing light, the best light the player could get in it, and why, in words. */
export interface RoomLit {
  room: Id;
  /** Whether it has existing light: nothing the player could do from here lights it `ROOM_LIGHT.enough` or more. */
  existing: boolean;
  best: RoomBest | null;
  why: string;
}

/** Where a thing put down is put while the ways to light a room are looked for: where the level first set it. */
function putBack(module: LevelModule, object: Id | undefined): Place | null {
  const def = object === undefined ? undefined : module.objects?.find((o) => o.id === object);
  if (!def) return null;
  const place: Place = { location: def.location, x: def.at.x, z: def.at.z };
  if (def.at.y !== undefined) place.y = def.at.y;
  return place;
}

/** What `roomsLit` found, by all that a level's checks can read: the world, what the player knows, the variation, and the time of day. */
const litCache = new WeakMap<LevelModule, WeakMap<WorldState, WeakMap<KeptState, WeakMap<LevelState["variation"], Map<TimeOfDay, RoomLit[]>>>>>();

/** What `map` keeps under `key`, put there by `make` the first time. */
function under<K extends object, V>(map: WeakMap<K, V>, key: K, make: () => V): V {
  let v = map.get(key);
  if (v === undefined) map.set(key, (v = make()));
  return v;
}

/**
 * Whether each room has existing light, at the time of day it is now. A room has it when no light
 * the player could get from here reaches `ROOM_LIGHT.enough` in it: none shining now, and none after
 * anything the player can do, in any order, by the level's own rules: taking up what can be carried,
 * putting it down where the level first set it, and every interaction the level offers, as it is
 * offered. A light that shines while Elli carries it counts in every room, since she can carry it in, and so
 * does one that a companion who is there bears, since it can come in with it.
 * One that shines only at rest isn't tried in other rooms, so they have existing light even where she
 * could light them by putting it down there. A failure or an ending leads nowhere. The time of day is
 * taken as it is now: a later one a story event may bring isn't counted. The look stops after
 * `ROOM_LIGHT.explore` states of the world, as if nothing further lit a room, or once every room is
 * found to be lit. Where Elli stands doesn't count. `state` is the playthrough as shown.
 */
export function roomsLit(module: LevelModule, state: LevelState, time: TimeOfDay): RoomLit[] {
  const rooms = roomsOf(module);
  if (rooms.length === 0) return [];
  const byWorld = under(litCache, module, () => new WeakMap());
  const byKept = under(byWorld, state.world, () => new WeakMap());
  const byVariation = under(byKept, state.kept, () => new WeakMap());
  const byTime = under(byVariation, state.variation, () => new Map());
  const known = byTime.get(time);
  if (known) return known;

  const best: (RoomBest | null)[] = rooms.map(() => null);
  const lit = () => best.every((b) => b !== null && b.strength >= ROOM_LIGHT.enough);
  const note = (i: number, source: Id, strength: number, after: string[]) => {
    if (strength > (best[i]?.strength ?? 0)) best[i] = { source, strength, after };
  };
  const queue: { state: LevelState; after: string[] }[] = [{ state, after: [] }];
  const seen = new Set([JSON.stringify(state.world)]);
  for (let looked = 0; queue.length > 0 && looked < ROOM_LIGHT.explore && !lit(); looked++) {
    const now = queue.shift()!;
    for (const s of module.sources ?? []) {
      const strength = strengthOf(s, shareOf(s, module, now.state, time));
      if (strength <= 0) continue;
      const at = whereFrom(s, module, now.state.world, null);
      if (at === "carried") rooms.forEach((_, i) => note(i, s.id, strength, now.after));
      else if (at) {
        const i = roomAt(rooms, at[0], at[1], at[2]);
        if (i >= 0) note(i, s.id, strength, now.after);
      }
    }
    for (const offer of offers(module, now.state)) {
      const at = offer.place ?? putBack(module, offer.object);
      if (!at) continue;
      const tried = offer.kind === "read" ? readThrough(module, now.state, offer.object!, at) : interact(module, now.state, offer.id, at);
      // A staged moment only comes before what the interaction does.
      const staged = tried.events.find((e) => e.kind === "staged");
      const step = staged ? commitStaged(module, now.state, staged.staged) : tried;
      if (step.events.some((e) => e.kind === "failed" || e.kind === "ended" || e.kind === "ignored")) continue;
      const key = JSON.stringify(step.state.world);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: step.state, after: [...now.after, offer.id] });
    }
  }

  const result = rooms.map((r, i): RoomLit => {
    const b = best[i] ?? null;
    const strength = b ? Math.round(b.strength * 100) / 100 : 0;
    if (b && b.strength >= ROOM_LIGHT.enough) {
      const why = b.after.length === 0 ? `${b.source} shines in it at ${strength}.` : `${b.source} would shine in it at ${strength} after ${b.after.join(", ")}.`;
      return { room: r.id, existing: false, best: b, why };
    }
    const why = b
      ? `At ${time}, the most light the player could get in it is ${b.source} at ${strength}, below ${ROOM_LIGHT.enough}.`
      : `At ${time}, no source shines in it, and nothing the player can do lights one.`;
    return { room: r.id, existing: true, best: b, why };
  });
  byTime.set(time, result);
  return result;
}
