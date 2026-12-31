// Guidance: cues in the world that lead the player towards the current step without solving it. A
// step starts with its persistent clue in the scenery. After 15 seconds of active play without
// progress a small movement stirs near the relevant place, after 30 a guide leads towards the
// target, and at 60 it repeats once, perhaps with another permitted guide. Then nothing more
// escalates, and the clue stays. These are trial values, in `GUIDANCE_TRIAL`, which a level can tune.
//
// The rules here are pure: the state is plain data, the clock is the lifecycle's active seconds, and
// the runtime only draws what they decide (../../world/LevelGuidance.tsx). Solving a step, or moving
// to another of the level's guidance steps, is progress: it cancels any cue, even a guide in
// motion, and the next step starts afresh. A relevant first discovery postpones the pending cue at
// most once per stage, so exploring can never hold the last cue back for good. Pausing, hiding the
// page and a failure being shown freeze it all. A failure or a return keeps the stage the restored
// step had reached, with a short grace. See ./README.md, Guidance.

import { facing, go, round, shareOf, stand, sweepOf, turnsOf, type Heading, type Turns } from "../turning";
import { guidePart, heldUp, inTheWay, nearest, type Part } from "./bodies";
import type { DiscoveryDef, GuidanceStepDef, GuidanceTiming, GuideDef, Id, LevelModule, LevelState, Place, Spot, WorldState } from "./contract";
import { closedOff, closedRoomAt, roomOfDoor } from "./doors";
import { isCurrent, running, cueFor, type CueFor, type Transition, type Watch } from "./lifecycle";
import { groundDistance, inArea } from "./place";
import { inSight, ownerOf, worldTerrain } from "./reach";
import { contextOf, objective, offers, targetPlace } from "./state";
import { doorKey, goneBy, stepFades, wallsKey } from "./fading";
import { shotAt } from "./turns";
import type { Vec3 } from "../traversal/body";
import { inside, segmentBlocked } from "../traversal/terrain";

/**
 * The initial trial, in seconds of active play since meaningful progress on the current step: the
 * stir, the guide and its one repeat; how long after a relevant first discovery the pending cue
 * waits, once per stage; and the grace after a failure or a return before any cue starts.
 */
export const GUIDANCE_TRIAL: Readonly<GuidanceTiming> = Object.freeze({ stir: 15, guide: 30, repeat: 60, postpone: 10, grace: 5 });

/** How a guide and a stir behave: trial values, like the timings. */
export const GUIDE = Object.freeze({
  /** How near Elli comes, in metres, before a guide waiting at a stop runs on. */
  near: 3,
  /** How long a guide waits at a stop for her, in seconds of play, before it runs on anyway. */
  linger: 6,
  /** How far away, in metres, Elli can see a cue start, where no camera says what the player sees. */
  sight: 14,
  /** How much of the frame, from its middle to its edges, a cue starts in: clear of the edges, where the prompts are. */
  frame: 0.8,
  /** How long a cue must have run, in seconds of play, to count as shown when a failure or a return cuts it short. */
  seen: 3,
  /** How long a stir lasts, in seconds of play. */
  stir: 3.5,
  /** How long a guide takes to fade in or out, in seconds. */
  fade: 0.5,
  /** A library figure's height, in metres, unless the guide gives one. */
  height: 0.5,
  /** How high above its way a guide on the ground is checked against walls, in metres. */
  clearance: 0.3,
  /** The most of a frame a cue moves by, in seconds, so a long frame never jumps it along. */
  step: 0.25,
  /**
   * How long a guide stands, in seconds of play, while Elli, a character or something solid is in its
   * way, before it gives way and fades where it stands: it never pushes through, nor stays as an obstacle.
   */
  giveWay: 1,
});

/** A level's timings: the trial, with any it tunes. */
export function timingOf(module: LevelModule): GuidanceTiming {
  return { ...GUIDANCE_TRIAL, ...module.guidance?.timing };
}

/** Whether a module's check holds, a check that throws holding as false. */
function holds(check: () => boolean): boolean {
  try {
    return check() === true;
  } catch {
    return false;
  }
}

/**
 * The guidance step for the world in `state`: the first of the level's steps whose objective is the
 * current one and whose `when` holds, or null when there is none, as once the level is solved.
 */
export function stepFor(module: LevelModule, state: LevelState): GuidanceStepDef | null {
  const steps = module.guidance?.steps;
  if (!steps?.length) return null;
  const goal = objective(module, state);
  if (goal === null) return null;
  const ctx = contextOf(state, null);
  return steps.find((s) => s.objective === goal && (!s.when || holds(() => s.when!(ctx)))) ?? null;
}

/** The discoveries of `step` that hold with Elli at `at` in `state`. */
export function discoveriesAt(step: GuidanceStepDef, state: LevelState, at: Place): DiscoveryDef[] {
  const found = step.discoveries ?? [];
  if (found.length === 0) return [];
  const ctx = contextOf(state, at);
  return found.filter((d) => (d.area === undefined || inArea(d.area, at)) && (d.when === undefined || holds(() => d.when!(ctx))));
}

/** Whether nothing ever leads in `step`, as in a small room: the stir comes again where a guide would. */
export const stirsAlone = (step: GuidanceStepDef): boolean => step.guides.length === 0 && !step.discoveries?.some((d) => d.reveals !== undefined);

/** The guide of `step` for a cue: the first permitted, moved on by one for the repeat and by one for each failed try at its encounter. */
export function guideFor(step: GuidanceStepDef, repeat: boolean, tries: number, available: (guide: Id) => boolean = () => true): Id | null {
  const n = step.guides.length;
  const first = (((tries + (repeat ? 1 : 0)) % n) + n) % n;
  // A guide that can't be drawn, as when its model didn't load, gives way to the next.
  for (let k = 0; k < n; k++) {
    const id = step.guides[(first + k) % n]!;
    if (available(id)) return id;
  }
  return null;
}

/**
 * Whether `step`'s target can be led to in `state` as play shows it: it stands somewhere, outside
 * any room that is closed, and an actor or object offers something now. A cue never leads to a
 * spent mechanism, a door that offers nothing or into a closed room.
 */
export function targetOpen(module: LevelModule, state: LevelState, step: GuidanceStepDef, closed: ReadonlySet<Id> = new Set()): boolean {
  const place = targetPlace(module, state.world, step.target);
  if (!place || closedRoomAt(module, place, closed, 0) !== null) return false;
  const t = step.target;
  if ("place" in t) return true;
  const open = offers(module, state).filter((o) => !closedOff(module, o, closed));
  // A book already read stays there to read again, and leads no one on.
  if ("object" in t) return open.some((o) => o.object === t.object && o.kind !== "put" && !(o.kind === "read" && state.world.read?.includes(t.object)));
  if ("sweep" in t) return open.some((o) => o.sweep === t.sweep);
  const theirs = new Set((module.interactions ?? []).filter((i) => "actor" in i.target && i.target.actor === t.actor).map((i) => i.id));
  return open.some((o) => theirs.has(o.id));
}

/** Where a point of a guide's way is, as a point in space a little above where its feet go. */
const eyeOf = (p: Spot, lift: number) => ({ x: p.x, y: (p.y ?? 0) + lift, z: p.z });

/** Whether the player can see a point now: the runtime asks its camera (`inFrame`). */
export type Sees = (point: Vec3) => boolean;

/** What Elli herself could see from `feet`, within `GUIDE.sight`: the stand-in where no camera is asked, as in tests. */
export function seenByElli(module: LevelModule, state: LevelState, feet: Place): Sees {
  const terrain = worldTerrain(module, state.world);
  const eyes = { x: feet.x, y: feet.y ?? 0, z: feet.z };
  return (p) => groundDistance(p, feet) <= GUIDE.sight && inSight(terrain, eyes, p);
}

/** A camera as the player sees through it: where it is, what it looks at, its vertical field of view in degrees and its width over its height. */
export interface Camera {
  position: Vec3;
  target: Vec3;
  fov: number;
  aspect: number;
}

/**
 * Whether `camera` frames `point` within `GUIDE.frame` of the way from the middle to each edge, so
 * a cue starts where the player can see it, not at the edge of the screen.
 */
export function inFrame(camera: Camera, point: Vec3, margin: number = GUIDE.frame): boolean {
  const { position: c, target: t } = camera;
  const f = norm({ x: t.x - c.x, y: t.y - c.y, z: t.z - c.z });
  const r = norm({ x: -f.z, y: 0, z: f.x });
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const v = { x: point.x - c.x, y: point.y - c.y, z: point.z - c.z };
  const depth = v.x * f.x + v.y * f.y + v.z * f.z;
  if (depth <= 0) return false;
  const tanV = Math.tan((camera.fov * Math.PI) / 360);
  const across = (v.x * r.x + v.y * r.y + v.z * r.z) / depth;
  const up = (v.x * u.x + v.y * u.y + v.z * u.z) / depth;
  return Math.abs(across) <= tanV * camera.aspect * margin && Math.abs(up) <= tanV * margin;
}

/**
 * What the player sees through `camera` with Elli's feet at `feet`, in `state` as play shows it: a
 * point the camera frames (`inFrame`) with nothing shown in between. A roof, a wall or a door faded
 * out for the camera, as over a room Elli is in, still blocks her, but not the view.
 */
export function cameraSees(module: LevelModule, state: LevelState, feet: Place, camera: Camera): Sees {
  const terrain = worldTerrain(module, state.world);
  const fades = stepFades(module, state.world, shotAt(module, feet.location, feet));
  const faded = [
    ...(module.shapes ?? []).filter((s) => goneBy(fades, wallsKey(s.hiddenFrom)) === 1).map((s) => s.id),
    // Nor does what isn't drawn: a side lane has a bound of the country right before the camera.
    ...(module.landscape?.bounds ?? []),
    ...terrain.solids.filter((s) => goneBy(fades, doorKey(ownerOf(s.id))) === 1).map((s) => s.id),
  ];
  return (p) => {
    if (!inFrame(camera, p)) return false;
    const clear = new Set([...faded, ...terrain.solids.filter((x) => inside(x, p)).map((x) => x.id)]);
    return !segmentBlocked(terrain, camera.position, p, clear);
  };
}

const norm = (v: Vec3): Vec3 => {
  const n = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / n, y: v.y / n, z: v.z / n };
};

/** A guide's route for one run: the points it goes through, where it stops, and whether it leaves by its own way. */
export interface Route {
  guide: Id;
  points: Spot[];
  /** Indices into `points` where it stops and looks back. The last of its way always is one. */
  stops: number[];
  /** The index of the last point of its way, after which it leaves. */
  end: number;
  /** Whether it leaves by its `leave` points, or fades where it last stopped, as before a door. */
  leaves: boolean;
  /** How near she comes to a stop before it goes on, unless she passes it, however long that takes (./contract.ts `GuideDef.waits`). */
  waits?: number;
  /** Whether it comes down at each stop and stands there (./contract.ts `GuideDef.lands`). */
  lands?: true;
}

const airWalls = new WeakMap<LevelModule, ReadonlySet<Id>>();
/** The walls nobody sees that only keep Elli in, which hold nothing on the wing. One that stands for a building's own wall does. */
export function wallsOfAir(module: LevelModule): ReadonlySet<Id> {
  let walls = airWalls.get(module);
  if (!walls) {
    const built = new Set((module.shapes ?? []).flatMap((s) => (s.of ? [s.id] : [])));
    airWalls.set(module, (walls = new Set((module.landscape?.bounds ?? []).filter((id) => !built.has(id)))));
  }
  return walls;
}

/**
 * Whether the segment from `a` to `b` is clear for a guide in `state` as play shows it: "clear",
 * "door" when only a shut door that offers something now stands in it, or "blocked".
 */
function passage(module: LevelModule, state: LevelState, a: Spot, b: Spot, flies: boolean): "clear" | "door" | "blocked" {
  const lift = flies ? 0 : GUIDE.clearance;
  const terrain = worldTerrain(module, state.world);
  const from = eyeOf(a, lift);
  const to = eyeOf(b, lift);
  const over = flies ? wallsOfAir(module) : new Set<Id>();
  if (!segmentBlocked(terrain, from, to, over)) return "clear";
  // Which doors offer something now: only those a guide may wait at.
  const usable = new Set(offers(module, state).flatMap((o) => (o.kind === "level" && o.object !== undefined && roomOfDoor(module, o.object) ? [o.object] : [])));
  const doors = new Set(terrain.solids.filter((s) => usable.has(ownerOf(s.id))).map((s) => s.id));
  return doors.size > 0 && !segmentBlocked(terrain, from, to, new Set([...doors, ...over])) ? "door" : "blocked";
}

/** How finely a rounded corner is drawn, in degrees, and the least turn worth rounding. */
const ARC = 8;

/**
 * `route` with its corners rounded for a bird on the wing, which goes round each on an arc of `radius`
 * metres, or a tighter one where the ways to and from it are too short. A corner stays as it is where
 * it stops, where it would have to turn on the spot, and where the arc isn't `clear`.
 */
export function swept(route: Route, radius: number, clear: (a: Spot, b: Spot) => boolean): Route {
  const { points } = route;
  const out: Spot[] = [];
  const at: number[] = [];
  const flat = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.z - a.z);
  points.forEach((p, i) => {
    const [a, b] = [points[i - 1], points[i + 1]];
    if (a && b && !route.stops.includes(i)) {
      const [into, from] = [Math.atan2(p.x - a.x, p.z - a.z), Math.atan2(b.x - p.x, b.z - p.z)];
      const turn = (round((into * 180) / Math.PI, (from * 180) / Math.PI) * Math.PI) / 180;
      const half = Math.tan(Math.abs(turn) / 2);
      // How far before and after the corner the arc begins and ends: no further than halfway to another corner.
      const room = (o: Spot, j: number) => flat(o, p) * (j === 0 || j === points.length - 1 || route.stops.includes(j) ? 0.95 : 0.5);
      const back = Math.min(radius * half, room(a, i - 1), room(b, i + 1));
      const r = half > 0 ? back / half : 0;
      const steps = Math.ceil((Math.abs(turn) * 180) / Math.PI / ARC);
      if (steps > 1 && r > radius / 4) {
        const [ka, kb] = [back / flat(a, p), back / flat(b, p)];
        const [ya, yb] = [(p.y ?? 0) + ((a.y ?? 0) - (p.y ?? 0)) * ka, (p.y ?? 0) + ((b.y ?? 0) - (p.y ?? 0)) * kb];
        const start = { x: p.x - Math.sin(into) * back, z: p.z - Math.cos(into) * back };
        const side = Math.sign(turn);
        const arc = Array.from({ length: steps + 1 }, (_, n) => {
          const k = n / steps;
          const on = Math.abs(turn) * k;
          const [ahead, over] = [r * Math.sin(on), side * r * (1 - Math.cos(on))];
          // To its left is +x where it faces +z.
          return { ...p, x: start.x + Math.sin(into) * ahead + Math.cos(into) * over, z: start.z + Math.cos(into) * ahead - Math.sin(into) * over, y: (1 - k) ** 2 * ya + 2 * k * (1 - k) * (p.y ?? 0) + k ** 2 * yb };
        });
        if (arc.every((q, n) => n === 0 || clear(arc[n - 1]!, q))) {
          at.push(out.length);
          out.push(...arc);
          return;
        }
      }
    }
    at.push(out.length);
    out.push(p);
  });
  return { ...route, points: out, stops: route.stops.map((s) => at[s]!), end: at[route.end]! };
}

/**
 * The route `guide` can run now with Elli's feet at `feet`, in `state` as play shows it with the rooms
 * in `closed` closed, or null while it can't. It starts at the first point of its way the player
 * `sees`, or, where it `enters`, at the one before: until one is seen, it waits. Its way must be clear in the
 * world as it stands. A shut door that offers something ends it there, where it waits and fades;
 * anything else in the way, or a point in a closed room, holds it back. A bird sweeps round its corners.
 */
export function routeFor(module: LevelModule, state: LevelState, guide: GuideDef, feet: Place, closed: ReadonlySet<Id> = new Set(), sees: Sees = seenByElli(module, state, feet)): Route | null {
  const way = [...guide.path, ...guide.leave];
  if (way.some((p) => closedRoomAt(module, p, closed, 0) !== null)) return null;
  const last = guide.path.length - 1;
  // Where its way is cut: at a usable door, it ends before it. Its leaving is checked too.
  let end = last;
  let leaves = true;
  for (let i = 0; i < way.length - 1; i++) {
    const pass = passage(module, state, way[i]!, way[i + 1]!, guide.flies === true);
    if (pass === "clear") continue;
    if (pass === "blocked" && i < last) return null;
    if (i < last) end = i;
    leaves = false;
    break;
  }
  let start = -1;
  for (let i = 0; i <= end; i++) {
    if (sees(eyeOf(guide.path[i]!, 0.4))) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  if (guide.enters && start > 0) start--;
  const points = (leaves ? way : guide.path.slice(0, end + 1)).slice(start);
  const stops = [...new Set([...(guide.stops ?? []).filter((s) => s > start && s < end), end])].map((s) => s - start).sort((a, b) => a - b);
  const route: Route = { guide: guide.id, points, stops, end: end - start, leaves, ...(guide.waits !== undefined && { waits: guide.waits }), ...(guide.lands && { lands: true }) };
  const turns = guideTurns(guide);
  return turns && turns.air > 0 ? swept(route, sweepOf(guide.speed, turns), (a, b) => passage(module, state, a, b, guide.flies === true) === "clear") : route;
}

/** Whether `step`'s stir can start with Elli's feet at `feet`: where the player `sees` it, and not in a closed room. */
export function stirOpen(module: LevelModule, state: LevelState, step: GuidanceStepDef, feet: Place, closed: ReadonlySet<Id> = new Set(), sees: Sees = seenByElli(module, state, feet)): boolean {
  const at = step.stir.at;
  return closedRoomAt(module, at, closed, 0) === null && sees(eyeOf(at, 0.4));
}

/** A guide on its route: the point it last reached, how far it is past it, and what it is doing. */
export interface GuideRun extends Route {
  speed: number;
  /** The index of the point it last reached. */
  at: number;
  /** Metres past it, towards the next. */
  along: number;
  /** Running its way, waiting at a stop, leaving, or fading where it stands. */
  phase: "run" | "wait" | "leave" | "fade";
  /** Seconds it has waited at this stop, or faded. */
  waited: number;
  /** Seconds it has stood while something was in its way. */
  held?: number;
  /** How it turns, and the way it faces as it does, for a guide that is an animal (../turning.ts). Any other faces where it goes at once. */
  turns?: Turns;
  heading?: Heading;
}

/**
 * What stands in a guide's way as it runs, which the runtime knows: whether a step from `from` to
 * `to` would bring its body nearer than `BODY.gap` to Elli, a character or anything solid, nearer
 * than it is, and whether one of those that move, Elli, what she carries or a mover, has come into it
 * where it is, from any side. Nothing ever acts on a guide: it only keeps clear. A wall nobody sees that only
 * keeps Elli in isn't in the way of one `aloft`.
 */
export interface GuideWay {
  blocked(from: Vec3, to: Vec3, aloft?: boolean): boolean;
  touched(at: Vec3): boolean;
}

/** A guide's way kept clear of Elli's body, the characters' and what else is in the way: `bodies` with the world's (./bodies.ts `inTheWay`). */
export function guideWay(module: LevelModule, world: WorldState, bodies: readonly Part[]): GuideWay {
  const ways = new Map<number, Part[]>();
  const over = wallsOfAir(module);
  const wayAt = (feet: number) => {
    const key = Math.round(feet * 20);
    let way = ways.get(key);
    if (!way) ways.set(key, (way = inTheWay(module, world, feet, bodies)));
    return way;
  };
  return {
    blocked: (from, to, aloft = false) => heldUp([guidePart("@guide", from)], [guidePart("@guide", to)], aloft ? wayAt(from.y).filter((p) => !over.has(p.id)) : wayAt(from.y)) !== null,
    touched: (at) => {
      const body = [guidePart("@guide", at)];
      return bodies.some((o) => nearest(body, o) < 0);
    },
  };
}

/** A guide setting out on `route` at `speed`, facing its way, and turning as `turns` where it is an animal. On a route of one point it waits there at once. */
export function startRun(route: Route, speed: number, turns: Turns | null = null): GuideRun {
  const run: GuideRun = { ...route, speed, at: 0, along: 0, phase: route.end === 0 ? "wait" : "run", waited: 0 };
  return turns ? { ...run, turns, heading: facing(aheadOf(run, 0.5)) } : run;
}

/** How `guide` turns, or null where it isn't an animal of the library. */
export const guideTurns = (guide: GuideDef): Turns | null => (guide.asset ? turnsOf(guide.asset, guide.height ?? GUIDE.height, guide.flies) : null);

/** The way a guide goes, in degrees: to where its route is `far` metres on, so it begins to turn before a corner, but never past where it stops. */
function aheadOf(run: GuideRun, far: number): number {
  const at = runAt({ ...run, heading: undefined }, run.points[run.at]!);
  let to: Spot = at;
  let left = far + run.along;
  for (let i = run.at; i < run.points.length - 1; i++) {
    const [a, b] = [run.points[i]!, run.points[i + 1]!];
    const length = Math.hypot(b.x - a.x, (b.y ?? 0) - (a.y ?? 0), b.z - a.z);
    const k = length === 0 ? 1 : Math.min(1, left / length);
    to = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
    left -= length;
    if (left <= 0 || run.stops.includes(i + 1)) break;
  }
  const [dx, dz] = [to.x - at.x, to.z - at.z];
  return Math.hypot(dx, dz) < 1e-3 ? (run.heading?.yaw ?? at.yaw) : (Math.atan2(dx, dz) * 180) / Math.PI;
}

/** Whether a guide is on the wing. */
const flies = (run: GuideRun): boolean => (run.turns?.air ?? 0) > 0;

/** How far on an animal looks for the way it goes at `speed`. A bird looks as far on as brings it round with its arc, for the time it takes to lean over. */
const leadOf = (run: GuideRun): number => (flies(run) ? 2.5 * run.turns!.gather * run.speed : Math.max(run.turns?.radius ?? 0, 0.2 * run.speed));

/** Over how many metres a bird that lands slows down before a stop, and gathers its speed after it, and the least share of its speed it does so at. */
const LANDING = { over: 1.6, least: 0.3 } as const;

/** The share of its speed a bird that lands goes at, for how near it is to where it comes down or has set off from. */
function alighting(run: GuideRun): number {
  if (!run.lands) return 1;
  const { points, stops } = run;
  const long = (i: number) => Math.hypot(points[i + 1]!.x - points[i]!.x, (points[i + 1]!.y ?? 0) - (points[i]!.y ?? 0), points[i + 1]!.z - points[i]!.z);
  let [on, off] = [-run.along, run.along];
  let next = run.at;
  while (next < points.length - 1 && (next === run.at || !stops.includes(next))) on += long(next++);
  let last = run.at;
  while (last > 0 && !stops.includes(last)) off += long(--last);
  const near = Math.min(stops.includes(next) && next > run.at ? on : Infinity, stops.includes(last) ? off : Infinity);
  return Math.min(1, Math.max(LANDING.least, Math.sqrt(Math.max(0, near) / LANDING.over)));
}

/** Whether a bird that lands stands on something now, rather than being on the wing. */
export const hasLanded = (run: GuideRun): boolean => run.lands === true && (run.phase === "wait" || run.phase === "fade") && run.along === 0 && run.stops.includes(run.at);

/** The share of its speed a guide goes at: an animal slows into a turn, and stands while it steps round to go another way. A bird keeps its speed round an arc, and turns on the spot only where it must go another way. One that lands slows down to do so. */
const shareNow = (run: GuideRun): number => (run.turns && run.heading ? shareOf(run.heading.yaw, aheadOf(run, flies(run) ? 0.05 : leadOf(run)), run.turns) * alighting(run) : 1);

/** How fast a guide goes now, in m/s: not at all while it waits, fades or is held up, or steps round to go another way. */
export const guideSpeed = (run: GuideRun): number => ((run.phase === "run" || run.phase === "leave") && !run.held ? run.speed * shareNow(run) : 0);

/** Whether a guide goes along its way now, rather than stands, waits or turns on the spot. */
export const guideGoes = (run: GuideRun): boolean => guideSpeed(run) > 0;

/**
 * The guide `dt` seconds of play on, with Elli's feet at `elli`, or null once it is gone. It runs to
 * each stop and waits there, looking back, until she comes within `GUIDE.near` or `GUIDE.linger`
 * passes. Where it `waits`, it does so for as long as it takes her to come that near, or to get past it, so
 * that it is always ahead of her. After its last stop it leaves by its own way, or fades where it is, and is gone: it never
 * stays where it could be taken for a target. Given its `way`, it never runs into Elli, a character
 * or anything solid: it stands while one is in its way, and gives way and fades if one stays there
 * `GUIDE.giveWay`, or as soon as Elli or a mover comes into it, from behind or at a stop too.
 */
export function stepRun(run: GuideRun, dt: number, elli: Spot, way?: GuideWay): GuideRun | null {
  const next = moveOn(run, dt, elli, way);
  if (!next?.turns || !next.heading) return next;
  const { turns, heading } = next;
  if (next.phase === "run" || next.phase === "leave") return { ...next, heading: go(heading, aheadOf(next, leadOf(next)), next.speed, dt, turns) };
  // Waiting it looks back at her, and steps round to her if it must; fading it stays as it is.
  const at = runAt(next, elli);
  const to = next.phase === "wait" ? (Math.atan2(elli.x - at.x, elli.z - at.z) * 180) / Math.PI : heading.yaw;
  // On its feet a bird looks round with its head before it turns, as whatever stands does.
  return { ...next, heading: stand(heading, to, dt, hasLanded(next) ? { ...turns, free: false } : turns) };
}

/** Whether she is past a guide that waits: nearer than it is to where it goes next, its next stop or the end of its way out. */
function isPast(r: GuideRun, elli: Spot): boolean {
  const next = r.points[r.stops.find((s) => s > r.at) ?? (r.leaves ? r.points.length - 1 : r.at)]!;
  return groundDistance(elli, next) < groundDistance(r.points[r.at]!, next);
}

/** A guide `dt` seconds of play on along its way, facing as it did. */
function moveOn(run: GuideRun, dt: number, elli: Spot, way?: GuideWay): GuideRun | null {
  let r = { ...run };
  let left = dt;
  while (left > 0) {
    if (r.phase === "fade") {
      r.waited += left;
      return r.waited >= GUIDE.fade ? null : r;
    }
    // Walked into, whichever way it goes next: it gives way. Elli near a stop is no more than near.
    if (way?.touched(runAt(r, elli))) return { ...r, phase: "fade", waited: 0, held: 0 };
    if (r.phase === "wait") {
      r.waited += left;
      left = 0;
      const met = groundDistance(elli, r.points[r.at]!) <= (r.waits ?? GUIDE.near) || (r.waits !== undefined && isPast(r, elli));
      if (!met && (r.waits !== undefined || r.waited < GUIDE.linger)) return r;
      if (r.at < r.end) r = { ...r, phase: "run", waited: 0 };
      else r = { ...r, phase: r.leaves && r.end < r.points.length - 1 ? "leave" : "fade", waited: 0 };
      return r;
    }
    // Running or leaving: along the segment from the point it last reached.
    const a = r.points[r.at]!;
    const b = r.points[r.at + 1];
    if (!b) return { ...r, phase: "fade", waited: 0 };
    const length = Math.hypot(b.x - a.x, (b.y ?? 0) - (a.y ?? 0), b.z - a.z);
    const speed = r.speed * shareNow(r);
    if (speed === 0) return r;
    const on = left * speed;
    if (way) {
      // Never into Elli, a character or anything solid: it stands, and gives way if it must.
      const k = length === 0 ? 1 : Math.min(1, (r.along + on) / length);
      const here = runAt(r, elli);
      const ahead = { x: a.x + (b.x - a.x) * k, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k, z: a.z + (b.z - a.z) * k };
      if (way.blocked(here, ahead, flies(r))) {
        const held = (r.held ?? 0) + left;
        return held >= GUIDE.giveWay ? { ...r, phase: "fade", waited: 0, held: 0 } : { ...r, held };
      }
      if (r.held) r = { ...r, held: 0 };
    }
    if (r.along + on < length) return { ...r, along: r.along + on };
    left -= (length - r.along) / speed;
    r = { ...r, at: r.at + 1, along: 0 };
    if (r.phase === "run" && r.stops.includes(r.at)) r = { ...r, phase: "wait", waited: 0 };
    else if (r.phase === "leave" && r.at === r.points.length - 1) r = { ...r, phase: "fade", waited: 0 };
  }
  return r;
}

/** Where a guide on its run is, and the way it faces, in degrees as an object's yaw: along its way while it moves, or fades between two points, and towards Elli while it waits. An animal faces as far as it has turned. */
export function runAt(run: GuideRun, elli: Spot): Spot & { y: number; yaw: number } {
  const a = run.points[run.at]!;
  const b = run.points[Math.min(run.at + 1, run.points.length - 1)]!;
  const length = Math.hypot(b.x - a.x, (b.y ?? 0) - (a.y ?? 0), b.z - a.z);
  const k = length === 0 ? 0 : Math.min(1, run.along / length);
  const x = a.x + (b.x - a.x) * k;
  const z = a.z + (b.z - a.z) * k;
  const y = (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k;
  const moving = run.phase === "run" || run.phase === "leave" || (run.phase === "fade" && run.along > 0);
  const prev = run.points[Math.max(0, run.at - 1)]!;
  const [dx, dz] = moving && length > 0 ? [b.x - a.x, b.z - a.z] : run.phase === "wait" ? [elli.x - x, elli.z - z] : [a.x - prev.x, a.z - prev.z];
  const yaw = dx === 0 && dz === 0 ? 0 : (((Math.atan2(dx, dz) * 180) / Math.PI) + 360) % 360;
  return { x, y, z, yaw: run.heading?.yaw ?? yaw };
}

/** A cue running now: the stir, a guide, its repeat, or a guide a discovery revealed. */
export interface Cue {
  kind: "stir" | "guide";
  /** 1 for the stir, 2 for the guide, 3 for its repeat, 0 for a guide a discovery revealed. */
  stage: 0 | 1 | 2 | 3;
  /** The guidance step it was made for. */
  step: Id;
  /** The objective and lifecycle step it was made for: it may show only while they are current. */
  made: CueFor;
  /** Seconds of play it has run. */
  ran: number;
  /** A guide's run. */
  run?: GuideRun;
}

/** What a guidance step had reached, which a failure or a return restores. */
export interface Reached {
  shown: 0 | 1 | 2 | 3;
  clock: number;
  delay: number;
  postponed: boolean;
}

/** Where guidance stands: the step it follows, its clock and stage, and what it has found. */
export interface GuidanceState {
  /** The lifecycle step it follows. */
  life: number;
  /** The current guidance step, or null. */
  step: Id | null;
  /** Seconds of active play since meaningful progress on this step. */
  clock: number;
  /** The cues started so far in this step: 0 none, 1 the stir, 2 the guide, 3 its repeat. */
  shown: 0 | 1 | 2 | 3;
  /** Seconds of postponement so far, which put every later cue back. */
  delay: number;
  /** Whether this stage's one postponement is spent. A stage is the wait for the next cue. */
  postponed: boolean;
  /** The clock before which no cue starts: a grace after a failure or a return. */
  notBefore: number;
  /** The discoveries made in this playthrough, on this page. Each counts once. */
  found: readonly Id[];
  /** A guide a discovery revealed that hasn't run yet, as while its way is out of sight. */
  reveal: Id | null;
  /** The clock before which that guide doesn't set out: a discovery can have it come a little later. */
  revealFrom: number;
  /** What each step had reached when play last left it. */
  reached: Readonly<Record<Id, Reached>>;
  cue: Cue | null;
  /** The lifecycle's active seconds when it last looked. */
  active: number;
}

/** Guidance before any playthrough begins. */
export const QUIET: GuidanceState = Object.freeze({ life: 0, step: null, clock: 0, shown: 0, delay: 0, postponed: false, notBefore: 0, found: Object.freeze([]), reveal: null, revealFrom: 0, reached: Object.freeze({}), cue: null, active: 0 }) as GuidanceState;

/** What guidance did, for the runtime to draw and checks to read. */
export type GuidanceEvent =
  | { kind: "started"; cue: Cue }
  /** A cue ended early: its step was solved or left, a failure or a return cut it, its target stopped offering anything, or the level ended. */
  | { kind: "retired"; cue: Cue; why: "solved" | "progress" | "failed" | "returned" | "ended" | "begin" | "obsolete" | "target" }
  | { kind: "finished"; cue: Cue }
  | { kind: "found"; id: Id }
  /** A cue passed over: one that couldn't be seen before the next was due, which the repeat never is, or a guide with no permitted figure that can be drawn. */
  | { kind: "skipped"; stage: 1 | 2 | 3 }
  | { kind: "postponed"; by: number }
  | { kind: "step"; step: Id | null; restored: boolean };

export interface GuidanceStep {
  state: GuidanceState;
  events: GuidanceEvent[];
}

/** When the next cue is due on the step's clock, or null once the repeat has started: nothing more escalates. */
export function dueAt(g: GuidanceState, timing: GuidanceTiming): number | null {
  const base = [timing.stir, timing.guide, timing.repeat][g.shown];
  return base === undefined ? null : Math.max(base + g.delay, g.notBefore);
}

/** When the cue after the next is due, by which the next is passed over if it couldn't be seen: never for the repeat. */
function passedAt(g: GuidanceState, timing: GuidanceTiming): number {
  const base = [timing.guide, timing.repeat][g.shown];
  return base === undefined ? Infinity : base + g.delay;
}

const reachedOf = (g: GuidanceState): Reached => ({ shown: g.shown, clock: g.clock, delay: g.delay, postponed: g.postponed });

/** A fresh start on `step`: no cue, nothing shown, the clock at 0. What is found and reached stays. */
function fresh(g: GuidanceState, step: Id | null, life: number): GuidanceState {
  const reached = g.step === null ? g.reached : { ...g.reached, [g.step]: reachedOf(g) };
  return { ...g, life, step, clock: 0, shown: 0, delay: 0, postponed: false, notBefore: 0, cue: null, reveal: null, reached };
}

/**
 * Guidance after transition `t`, with `after` where play stands after it and `step` the guidance step
 * for the world now. A playthrough begun or resumed starts afresh, since the stage isn't saved. A
 * solved step cancels any cue and starts the next afresh. A failure or a return cuts any cue and
 * restores the stage the restored step had reached, with a grace; a cue cut before `GUIDE.seen`
 * seconds doesn't count as shown. Pauses and hidden pages change nothing here: play simply stops.
 */
export function follow(g: GuidanceState, t: Transition, after: Watch, step: Id | null, timing: GuidanceTiming): GuidanceStep {
  const events: GuidanceEvent[] = [];
  const retire = (why: Extract<GuidanceEvent, { kind: "retired" }>["why"]) => {
    if (g.cue) events.push({ kind: "retired", cue: g.cue, why });
  };
  switch (t.kind) {
    case "begin": {
      retire("begin");
      const state = { ...QUIET, life: after.step, step, active: after.active };
      events.push({ kind: "step", step, restored: false });
      return { state, events };
    }
    case "solved":
    case "ended": {
      retire(t.kind);
      const state = fresh(g, t.kind === "ended" ? null : step, after.step);
      // An ending after the last step was solved changes nothing more.
      if (t.kind === "solved" || g.step !== null) events.push({ kind: "step", step: state.step, restored: false });
      return { state, events };
    }
    case "failed":
    case "returned": {
      retire(t.kind);
      // A cue cut short before it could be seen doesn't count as shown.
      const short = g.cue !== null && g.cue.ran < GUIDE.seen;
      const cut = short && g.cue!.stage > 0;
      const left: GuidanceState = cut ? { ...g, shown: (g.cue!.stage - 1) as Reached["shown"] } : g;
      const reached = left.step === null ? left.reached : { ...left.reached, [left.step]: reachedOf(left) };
      const kept = step === null ? undefined : reached[step];
      // A side path's guide cut short comes again, on the same step; one pending stays pending there.
      const revealed = short && g.cue!.stage === 0 ? g.cue!.run!.guide : g.reveal;
      const base = { ...left, life: after.step, step, reached, cue: null, reveal: step === g.step ? revealed : null };
      const state: GuidanceState = kept ? { ...base, ...kept, notBefore: kept.clock + timing.grace } : { ...base, clock: 0, shown: 0, delay: 0, postponed: false, notBefore: timing.grace };
      events.push({ kind: "step", step, restored: kept !== undefined });
      return { state, events };
    }
    default:
      return { state: g, events };
  }
}

const setOut = (module: LevelModule, { route, speed }: { route: Route; speed: number }): GuideRun => {
  const def = module.guidance?.guides.find((d) => d.id === route.guide);
  return startRun(route, speed, def ? guideTurns(def) : null);
};

/** What the runtime tells guidance each frame. */
export interface GuidanceInput {
  /** The guidance step for the world now (`stepFor`). */
  step: Id | null;
  /** The current step's discoveries that hold now (`discoveriesAt`). */
  found: readonly DiscoveryDef[];
  /** Where Elli's feet are. */
  elli: Spot;
  /** Failed tries at the current objective's encounter, which move the guide on. */
  tries: number;
  /** Whether the stir can start now (`stirOpen` and `targetOpen`). */
  stirReady: () => boolean;
  /** The route the guide can run now (`routeFor`, given `targetOpen`), or null while it can't. */
  route: (guide: Id) => { route: Route; speed: number } | null;
  /** Whether the target still offers something (`targetOpen`): a running cue that leads to it ends once it doesn't. */
  targetReady: () => boolean;
  /** Whether a guide can be drawn, as one whose model loaded. */
  available: (guide: Id) => boolean;
  /** What stands in a running guide's way, which it keeps clear of (`guideWay`). Nothing, where it isn't given. */
  way?: GuideWay;
}

/**
 * Guidance one frame on, with play standing at `w`. Only active seconds count, so while play is held
 * nothing moves. A change of guidance step is progress. Each new discovery counts once; the first in
 * a stage that would otherwise let the pending cue come within `postpone` seconds holds it until then.
 * One cue runs at a time. The repeat is the last: after it nothing more is due.
 */
export function advance(g: GuidanceState, w: Watch, input: GuidanceInput, module: LevelModule, timing: GuidanceTiming): GuidanceStep {
  const events: GuidanceEvent[] = [];
  const dt = Math.max(0, w.active - g.active);
  let s: GuidanceState = { ...g, active: w.active };
  if (!running(w)) return { state: s, events };
  // A transition missed, or the step changed by what the level knows: progress either way.
  if (w.step !== s.life || input.step !== s.step) {
    if (s.cue) events.push({ kind: "retired", cue: s.cue, why: w.step !== s.life ? "obsolete" : "progress" });
    s = fresh(s, input.step, w.step);
    events.push({ kind: "step", step: s.step, restored: false });
  }
  const stepDef = module.guidance?.steps.find((x) => x.id === s.step);
  if (!stepDef) return { state: s, events };
  s.clock += dt;
  const move = Math.min(dt, GUIDE.step);
  // The cue running: on, or done.
  if (s.cue) {
    const cue = s.cue;
    if (!isCurrent(cue.made, w)) {
      events.push({ kind: "retired", cue, why: "obsolete" });
      s.cue = null;
    } else if (!input.targetReady()) {
      // Its target offers nothing now, as a door just opened: it leads nowhere.
      events.push({ kind: "retired", cue, why: "target" });
      s.cue = null;
    } else if (cue.kind === "stir") {
      const ran = cue.ran + move;
      if (ran >= GUIDE.stir) {
        events.push({ kind: "finished", cue });
        s.cue = null;
      } else s.cue = { ...cue, ran };
    } else {
      const run = stepRun(cue.run!, move, input.elli, input.way);
      if (!run) {
        events.push({ kind: "finished", cue });
        s.cue = null;
      } else s.cue = { ...cue, ran: cue.ran + move, run };
    }
  }
  // Discoveries: each once, and the first in a stage that brings the pending cue near postpones it.
  for (const d of input.found) {
    if (s.found.includes(d.id)) continue;
    s.found = [...s.found, d.id];
    events.push({ kind: "found", id: d.id });
    const due = dueAt(s, timing);
    if (!s.postponed && due !== null && s.clock + timing.postpone > due) {
      const by = s.clock + timing.postpone - due;
      s.delay += by;
      s.postponed = true;
      events.push({ kind: "postponed", by });
    }
    if (d.reveals !== undefined && input.available(d.reveals)) {
      s.reveal = d.reveals;
      s.revealFrom = s.clock + (d.after ?? 0);
    }
  }
  // A revealed guide runs as soon as nothing else does, it is time, any grace is over and its way can be seen.
  if (s.reveal !== null && !s.cue && s.clock >= Math.max(s.notBefore, s.revealFrom)) {
    const ready = input.route(s.reveal);
    if (ready) {
      s.cue = { kind: "guide", stage: 0, step: stepDef.id, made: cueFor(w), ran: 0, run: setOut(module, ready) };
      s.reveal = null;
      events.push({ kind: "started", cue: s.cue });
    }
  }
  // The next cue, once it is due, nothing else runs, and it can start where she can see it.
  const due = dueAt(s, timing);
  if (!s.cue && due !== null && s.clock >= due) {
    const stage = (s.shown + 1) as 1 | 2 | 3;
    let cue: Cue | null = null;
    if (stage === 1 || stirsAlone(stepDef)) {
      if (input.stirReady()) cue = { kind: "stir", stage, step: stepDef.id, made: cueFor(w), ran: 0 };
    } else {
      const guide = guideFor(stepDef, stage === 3, input.tries, input.available);
      const ready = guide === null ? null : input.route(guide);
      if (ready) cue = { kind: "guide", stage, step: stepDef.id, made: cueFor(w), ran: 0, run: setOut(module, ready) };
      else if (guide === null) {
        // No permitted guide can be drawn: the clue and the stir remain.
        s = { ...s, shown: stage, postponed: false };
        events.push({ kind: "skipped", stage });
      }
    }
    if (cue) {
      // A guide that leads now stands in for any revealed one still waiting.
      s = { ...s, cue, shown: stage, postponed: false, reveal: cue.kind === "guide" ? null : s.reveal };
      events.push({ kind: "started", cue });
    } else if (s.shown < stage && stage < 3 && s.clock >= passedAt(s, timing)) {
      // Not seen by the time the next is due: passed over, so it can't hold the next back.
      s = { ...s, shown: stage, postponed: false };
      events.push({ kind: "skipped", stage: stage as 1 | 2 });
    }
  }
  return { state: s, events };
}

/**
 * What guidance reads each frame from the playthrough `state` as play shows it, with Elli's feet at
 * `elli` and the rooms in `closed` closed: the step, its discoveries holding now, the tries at its
 * encounter, and whether each cue can start, its target rechecked against the world as it stands.
 */
export function inputFor(module: LevelModule, state: LevelState, elli: Place, closed: ReadonlySet<Id> = new Set(), sees?: Sees, missing: ReadonlySet<Id> = new Set(), way?: GuideWay): GuidanceInput {
  const step = stepFor(module, state);
  const goal = objective(module, state);
  const open = () => step !== null && targetOpen(module, state, step, closed);
  return {
    step: step?.id ?? null,
    found: step ? discoveriesAt(step, state, elli) : [],
    elli,
    tries: goal === null ? 0 : (state.kept.tries[goal] ?? 0),
    stirReady: () => open() && stirOpen(module, state, step!, elli, closed, sees),
    route: (id) => {
      const guide = module.guidance?.guides.find((x) => x.id === id);
      if (!guide || missing.has(id) || !open()) return null;
      const route = routeFor(module, state, guide, elli, closed, sees);
      return route && { route, speed: guide.speed };
    },
    targetReady: open,
    available: (id) => !missing.has(id),
    ...(way && { way }),
  };
}

/** One page's guidance for a level: its state, and a log of what it did with the clock it did it at, for checks. */
export interface Guidance {
  readonly state: GuidanceState;
  readonly log: readonly (GuidanceEvent & { clock: number; active: number })[];
  /** Follows a lifecycle transition, with `level` the playthrough as play shows it after it. */
  transition(t: Transition, after: Watch, level: LevelState): GuidanceEvent[];
  /** One frame on, with what the player `sees`, by default what Elli could, the guides whose figures are `missing`, and what stands in a guide's `way`. */
  frame(w: Watch, level: LevelState, elli: Place, closed?: ReadonlySet<Id>, sees?: Sees, missing?: ReadonlySet<Id>, way?: GuideWay): GuidanceEvent[];
}

/** Guidance for `module`, before any playthrough begins. */
export function createGuidance(module: LevelModule): Guidance {
  const timing = timingOf(module);
  let state = QUIET;
  const log: (GuidanceEvent & { clock: number; active: number })[] = [];
  const keep = (step: GuidanceStep) => {
    state = step.state;
    for (const e of step.events) log.push({ ...e, clock: state.clock, active: state.active });
    if (log.length > 400) log.splice(0, log.length - 400);
    return step.events;
  };
  return {
    get state() {
      return state;
    },
    log,
    transition: (t, after, level) => keep(follow(state, t, after, stepFor(module, level)?.id ?? null, timing)),
    frame: (w, level, elli, closed = new Set(), sees, missing, way) => keep(advance(state, w, inputFor(module, level, elli, closed, sees, missing, way), module, timing)),
  };
}
