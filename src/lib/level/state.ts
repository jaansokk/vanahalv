// A playthrough of a level, as pure functions of its state: starting it, what Interact offers,
// acting, reaching a checkpoint, failing an attempt, and saving and restoring the last safe state.
// The state is frozen plain data, and each step returns a new state with the events it caused, for
// the runtime to show. See ./README.md.

import {
  InteractionDef,
  LEVEL_FORMAT,
  type ArrivalDef,
  type BookDef,
  type CompanionChange,
  type CompanionState,
  type FailText,
  type FailureKind,
  type Facts,
  type Id,
  type Json,
  type KeptState,
  type LevelContext,
  type Area,
  type LevelModule,
  type LevelSave,
  type LevelState,
  type ObjectChange,
  type ObjectState,
  type Outcome,
  type HazardDef,
  type PaceDef,
  type Place,
  type Rest,
  type ShapeDef,
  type Spot,
  type SweepReading,
  type Enactment,
  type Target,
  type TextKey,
  type View,
  type StaysDef,
  type WorldState,
} from "./contract";
import type { Moment } from "../timeOfDay";
import type { Flat } from "../traversal/body";
import { inside, waterAt } from "../traversal/terrain";
import { lightAt } from "./light";
import { DEFAULT_REACH, checkpointsAt, groundDistance, inArea, type Placed } from "./place";
import { booksSeen, choose, clearReach, liftable, objectSolids, reachOf, reachPoint, spotFor, worldTerrain, type Safe } from "./reach";
import { readSweeps, stillSweeps, type Sweeps } from "./sweeps";

/** What a step caused, for the runtime to show. */
export type LevelEvent =
  | { kind: "said"; text: TextKey }
  | { kind: "took"; object: Id }
  | { kind: "put"; object: Id }
  /** She let go of what she carried, as in water too deep to stand in, and it is back where it rests (`letGo`). */
  | { kind: "slipped"; object: Id }
  | { kind: "solved"; id: Id }
  | { kind: "saved"; checkpoint: Id }
  /**
   * A failed attempt: by what, why, how it shows, whether the player has failed it before, and the
   * encounter Elli was in. A `consequence` carries the world to show before the restore.
   */
  | { kind: "failed"; by: Id; text: FailText; as: FailureKind; repeat: boolean; encounter: Id | null; shown?: WorldState }
  | { kind: "restored"; checkpoint: Id }
  | { kind: "ended"; ending: Id }
  /** A companion came back, at `from` if the level says where, or left. */
  | { kind: "joined"; companion: Id; from?: Place }
  | { kind: "left"; companion: Id }
  /** A book to read. Nothing has changed: `seePage` keeps each page as it comes up, and `finishBook` applies what the end of it does. */
  | { kind: "opened"; book: Id }
  /** A moment to stage first. Nothing has changed: `commitStaged` applies the rest as it ends. */
  | { kind: "staged"; staged: Staged }
  | { kind: "ignored"; reason: "not-offered" | "ended" }
  /** A module's behaviour threw or named something the level doesn't have. Nothing changed for it. */
  | { kind: "error"; message: string };

export interface Step {
  state: LevelState;
  events: LevelEvent[];
}

/** An outcome held back while its moment is staged: what takes effect as the moment ends, and what caused it. */
export interface Staged {
  moment: Id;
  by: Id;
  at: Place | null;
  outcome: Omit<Outcome, "stage">;
  /** The arrival it came of, which counts as happened only once the outcome applies. */
  arrival?: Id;
  /** The book whose end it came of, which counts as read only once the outcome applies. */
  book?: Id;
}

/** Where each companion in the level stands now, which only play knows: where one told to wait waits, and what a rule that asks for one is told (`LevelContext.companion`). */
export type Stands = Readonly<Record<Id, Place>>;

/** The runtime's own prompts, which a module's strings don't hold: picking up, putting down and reading a book. */
export const TAKE: TextKey = "@take";
export const PUT: TextKey = "@put";
export const READ: TextKey = "@read";
/** Putting down what she carries, beside a book she needs her hands for. */
export const PUT_TO_READ: TextKey = "@put-to-read";
/** The runtime's line for a thing she let go of to swim, which names it. */
export const SLIPPED: TextKey = "@slipped";

/** Something Interact can do now. */
export interface Offer extends Placed {
  /** An interaction's id, or `take:OBJECT`, `put:OBJECT` or `read:OBJECT` for the runtime's own. */
  id: string;
  kind: "level" | "take" | "put" | "read";
  prompt: TextKey;
  /** The object a runtime prompt names, or null. */
  name: TextKey | null;
  /** The object it is about, whose own boxes don't hide it: the one taken or put down, or an interaction's target. */
  object?: Id;
  /** The sweep it is with. Its `place` is then the nearest point of that to Elli, once `offerAt` has asked where she stands. */
  sweep?: Id;
  /** Whether it gives away or spends what Elli carries, or leaves: see `InteractionDef.consequential`. */
  consequential?: boolean;
  /** Ground she must stand on for it: see `InteractionDef.from`. */
  from?: Area;
  /** Where a press has her walk to first: see `InteractionDef.stands`. */
  stands?: Spot;
}

/**
 * Whether `value` is plain JSON, which a save can hold: no functions, no undefined, finite
 * numbers, and nothing that contains itself.
 */
export function isJson(value: unknown): value is Json {
  return plain(value, new Set());
}

function plain(value: unknown, open: Set<object>): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || open.has(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return false;
  open.add(value);
  const ok = Object.values(value).every((v) => plain(v, open));
  open.delete(value);
  return ok;
}

function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) freeze(v);
  }
  return value;
}

/** The context a module's behaviour reads, with Elli at `at`, for an interaction where the sweeps are now, and where the companions stand, for what may ask for them. */
export function contextOf(state: LevelState, at: Place | null, sweeps: Readonly<Record<Id, SweepReading>> = {}, stands: Stands = {}): LevelContext {
  const solved = new Set(state.world.solved);
  const companion = (id: Id) => ((state.world.companions?.[id]?.doing ?? "away") === "away" ? null : (stands[id] ?? null));
  return Object.freeze({ world: state.world, kept: state.kept, variation: state.variation, at, solved: (id: Id) => solved.has(id), sweep: (id: Id) => sweeps[id] ?? null, companion });
}

/** The world as the module lays it out, before its variations are set up. */
export function initialWorld(module: LevelModule): WorldState {
  const objects: Record<Id, ObjectState> = {};
  for (const o of module.objects ?? []) {
    const place: Place = { location: o.location, x: o.at.x, z: o.at.z };
    if (o.at.y !== undefined) place.y = o.at.y;
    objects[o.id] = { place, state: o.state ?? "rest", yaw: o.yaw ?? 0 };
  }
  const world: WorldState = { carrying: null, objects, solved: [], facts: structuredClone(module.facts ?? {}), ending: null };
  if (module.companions?.length) {
    world.companions = Object.fromEntries(
      module.companions.map((c): [Id, CompanionState] => [c.id, c.starts === "waiting" && c.waits ? { doing: "waiting", place: { ...c.waits }, ...(c.stays && { stays: { ...c.stays } }) } : { doing: c.starts ?? "following" }]),
    );
  }
  return world;
}

export type Chosen = { ok: true; variation: Record<Id, string> } | { ok: false; message: string };

/**
 * Each variation's option: the one chosen in `choices`, or else, for a `time` that follows the
 * player's local time, `local` when it is one of the options, or else its default.
 */
export function chooseVariation(module: LevelModule, choices: Readonly<Record<string, string>> = {}, local: string | null = null): Chosen {
  const variations = module.variations ?? [];
  for (const id of Object.keys(choices)) {
    if (!variations.some((v) => v.id === id)) return { ok: false, message: `${module.id} has no variation "${id}".` };
  }
  const variation: Record<Id, string> = {};
  for (const v of variations) {
    const option = choices[v.id] ?? (v.localTime && local !== null && v.options.includes(local) ? local : v.default);
    if (!v.options.includes(option)) {
      return { ok: false, message: `${module.id} doesn't support "${option}" for its variation "${v.id}": choose ${v.options.join(", ")}.` };
    }
    variation[v.id] = option;
  }
  return { ok: true, variation };
}

export type Started = { ok: true; state: LevelState } | { ok: false; message: string };

/**
 * A new playthrough at the module's start, with each variation set to `choices` or its default, or
 * for a time that follows it, the player's `local` time of day (../daylight.ts `playerTimeOfDay`).
 */
export function startLevel(module: LevelModule, choices: Readonly<Record<string, string>> = {}, local: string | null = null): Started {
  const chosen = chooseVariation(module, choices, local);
  if (!chosen.ok) return chosen;
  let world = initialWorld(module);
  const kept: KeptState = { attempts: {}, restored: 0, tries: {}, passages: [] };
  const base: LevelState = { level: module.id, revision: module.revision, variation: chosen.variation, checkpoint: module.start, saved: world, world, kept };
  if (module.begin) {
    let outcome: Outcome;
    try {
      outcome = module.begin(contextOf(freeze(base), null));
    } catch (e) {
      return { ok: false, message: `${module.id} couldn't set up the playthrough: ${String(e)}` };
    }
    const events: LevelEvent[] = [];
    world = change(module, world, { facts: outcome.facts, objects: outcome.objects, companions: outcome.companions, solve: outcome.solve }, null, events);
    const error = events.find((e) => e.kind === "error");
    if (error) return { ok: false, message: `${module.id} couldn't set up the playthrough: ${error.message}` };
  }
  return { ok: true, state: freeze(remember(module, { ...base, saved: world, world })) };
}

/**
 * Keeps the passages `state` enacts among those the player has seen, so a later restore leaves
 * them listed: a passage seen is something the player knows, like a failed attempt.
 */
export function remember(module: LevelModule, state: LevelState): LevelState {
  const seen = state.kept.passages;
  const fresh = (module.passages ?? []).filter((p) => !seen.includes(p.id) && p.after !== undefined && enactedBy(p.after, state)).map((p) => p.id);
  return fresh.length === 0 ? state : { ...state, kept: { ...state.kept, passages: [...seen, ...fresh] } };
}

/** Whether the action `after` names is in the state: its work solved, its ending reached, or its failure kept. */
export function enactedBy(after: Enactment, state: LevelState): boolean {
  if ("solved" in after) return state.world.solved.includes(after.solved);
  if ("ending" in after) return state.world.ending === after.ending;
  return (state.kept.attempts[after.failed] ?? 0) > 0;
}

/** The encounter Elli's feet at `feet` stand in, the first in the level's order, or null. */
export function encounterAt(module: LevelModule, feet: Spot): Id | null {
  return module.encounters?.find((e) => inArea(e.area, feet))?.id ?? null;
}

/** The current objective: the first encounter not yet solved, in the level's order, or null once none is left or the level has ended. */
export function objective(module: LevelModule, state: LevelState): Id | null {
  if (state.world.ending !== null) return null;
  return module.encounters?.find((e) => !state.world.solved.includes(e.id))?.id ?? null;
}

/** Where a target stands now, or null where it can't be reached, as an object carried or gone. */
export function targetPlace(module: LevelModule, world: WorldState, target: Target): Place | null {
  if ("place" in target) return target.place;
  if ("actor" in target) {
    const a = module.actors?.find((x) => x.id === target.actor);
    return a ? { location: a.location, ...a.at } : null;
  }
  if ("sweep" in target) {
    // Where it first lies, halfway along: where it is now, only play knows (./sweeps.ts).
    const s = module.sweeps?.find((x) => x.id === target.sweep);
    const way = ((s?.from ?? 0) * Math.PI) / 180;
    return s ? { location: s.location, x: s.root.x + (Math.sin(way) * s.length) / 2, y: s.floor ?? 0, z: s.root.z + (Math.cos(way) * s.length) / 2 } : null;
  }
  const place = world.objects[target.object]?.place;
  return place && typeof place === "object" ? place : null;
}

/** Whether a module's check holds, a check that throws holding as false. */
function holds(check: () => boolean): boolean {
  try {
    return check() === true;
  } catch {
    return false;
  }
}

const offered = new WeakMap<LevelModule, WeakMap<LevelState, Offer[]>>();

/**
 * Everything Interact can do now, wherever Elli stands: the level's interactions, then reading a book,
 * taking and putting down. A book asks for both her hands, so it is offered only while they are empty.
 * Putting down has no place here: `offerAt` finds where. Read once per state, or, in a level with
 * sweeps or companions, each time it is asked with where they are now. Without `sweeps` they are taken as
 * lying still, and without `stands` nobody knows where a companion is.
 */
export function offers(module: LevelModule, state: LevelState, sweeps?: Sweeps, stands?: Stands): Offer[] {
  if ((sweeps && module.sweeps?.length) || (stands && module.companions?.length)) return listOffers(module, state, sweeps, stands);
  let byState = offered.get(module);
  if (!byState) offered.set(module, (byState = new WeakMap()));
  let list = byState.get(state);
  if (!list) byState.set(state, (list = listOffers(module, state)));
  return list;
}

function listOffers(module: LevelModule, state: LevelState, sweeps: Sweeps = stillSweeps(module, state), stands?: Stands): Offer[] {
  if (state.world.ending !== null) return [];
  const swept = readSweeps(module, sweeps, null);
  const ctx = contextOf(state, null, swept, stands);
  const list: Offer[] = [];
  for (const i of module.interactions ?? []) {
    const place = targetPlace(module, state.world, i.target);
    // Only a sweep that lies still can be reached for.
    if ("sweep" in i.target && !swept[i.target.sweep]?.resting) continue;
    if (!place || (i.offered && !holds(() => i.offered!(ctx)))) continue;
    const offer: Offer = { id: i.id, kind: "level", prompt: i.prompt, name: null, place, reach: i.reach ?? DEFAULT_REACH };
    if ("object" in i.target) offer.object = i.target.object;
    if ("sweep" in i.target) offer.sweep = i.target.sweep;
    if (i.consequential === true) offer.consequential = true;
    if (i.from) offer.from = i.from;
    if (i.stands) offer.stands = i.stands;
    list.push(offer);
  }
  const carrying = state.world.carrying;
  if (carrying === null) for (const { object, place } of booksSeen(module, state.world)) list.push({ id: `read:${object}`, kind: "read", prompt: READ, name: null, place, reach: DEFAULT_REACH, object });
  for (const o of module.objects ?? []) {
    const place = state.world.objects[o.id]?.place;
    // Only what she can see: a thing hidden in its state isn't offered.
    if (!o.carry || carrying !== null || !place || typeof place !== "object" || o.hiddenIn?.includes(state.world.objects[o.id]!.state)) continue;
    list.push({ id: `take:${o.id}`, kind: "take", prompt: TAKE, name: o.name, place, reach: DEFAULT_REACH, object: o.id });
  }
  const carried = carrying === null ? undefined : module.objects?.find((o) => o.id === carrying);
  if (carrying !== null && !(carried?.keeps && holds(() => carried.keeps!(ctx)))) {
    const name = carried?.name ?? carrying;
    list.push({ id: `put:${carrying}`, kind: "put", prompt: PUT, name, place: null, reach: 0, object: carrying });
  }
  return list;
}

/** How Elli stands as Interact is asked what it means: the way she faces, the offer shown now, and what is safe to set a thing on. */
export interface Stance {
  /** The way she faces, a unit direction on the ground, or null for no way in particular. */
  facing?: Flat | null;
  /** The offer shown now, which stays until another is clearly nearer. */
  current?: string | null;
  /** Whether a spot is safe to set a thing on: out of every active hazard, by default. */
  safe?: Safe;
  /** Offers play holds back, as those that lead into a room that can't be entered (./doors.ts `closedOff`). */
  withheld?: (offer: Offer) => boolean;
  /**
   * Whether she stands on the ground, where a figure smaller than the grown Elli may rise on her toes
   * for a target a little above her reach (./reach.ts `TIPTOE`), and where she can stop to read a
   * book: true unless play says she is in the air or in water.
   */
  standing?: boolean;
  /** What she put down to read, if she just did: while a book is in her reach, picking it up again isn't offered, or the next press would undo the last. */
  laid?: Id | null;
  /**
   * Whether she swims or dives. She swims with empty hands and keeps them so: nothing is offered to
   * pick up, since she would have to let go of it at once.
   */
  swimming?: boolean;
  /** Where the level's sweeps are now: taken as lying still without it. */
  sweeps?: Sweeps;
  /** Where the companions stand now: known of none without it. */
  stands?: Stands;
}

/**
 * The interaction whose prompt stays in sight in `location` as things are (`InteractionDef.waits`),
 * whether or not a press would do it now, or null.
 */
export function waitingIn(module: LevelModule, state: LevelState, location: Id): InteractionDef | null {
  if (state.world.ending !== null) return null;
  const waits = (module.interactions ?? []).filter((i) => {
    const { target } = i;
    return i.waits === true && "sweep" in target && module.sweeps?.some((s) => s.id === target.sweep && s.location === location);
  });
  if (waits.length === 0) return null;
  const ctx = contextOf(state, null, readSweeps(module, stillSweeps(module, state), null));
  return waits.find((i) => !i.offered || holds(() => i.offered!(ctx))) ?? null;
}

/**
 * The offers with each sweep's at the nearest point of its body to Elli at `at`, and without those for
 * one about to go: a hand that set out for it now might come too late.
 */
export function offersNear(module: LevelModule, state: LevelState, at: Place, sweeps?: Sweeps, stands?: Stands): Offer[] {
  const list = offers(module, state, sweeps, stands);
  if (!list.some((o) => o.sweep !== undefined)) return list;
  const swept = readSweeps(module, sweeps ?? stillSweeps(module, state), at);
  return list.flatMap((o) => {
    if (o.sweep === undefined) return [o];
    const { near, telling } = swept[o.sweep]!;
    return telling || !near ? [] : [{ ...o, place: { location: near.location, x: near.x, y: near.y, z: near.z } }];
  });
}

/** What is in her reach at `at` as it is, of which Interact means one (`offerAt`). */
export function inReachAt(module: LevelModule, state: LevelState, at: Place, stance: Stance = {}, list = offersNear(module, state, at, stance.sweeps, stance.stands)): (Offer & { place: Place })[] {
  const terrain = worldTerrain(module, state.world);
  const feet = { x: at.x, y: at.y ?? 0, z: at.z };
  // A solid thing too wide for her to put down and take again isn't hers to pick up.
  const tooWide = (o: Offer) => {
    const object = o.kind === "take" ? module.objects?.find((d) => d.id === o.object) : undefined;
    return object !== undefined && !liftable(object, state.world.objects[object.id]?.state);
  };
  const standing = stance.standing ?? true;
  return list.filter(
    (o): o is Offer & { place: Place } =>
      o.place !== null &&
      (!o.from || inArea(o.from, at)) &&
      !stance.withheld?.(o) &&
      !(stance.swimming === true && o.kind === "take") &&
      !(o.kind === "read" && (stance.swimming === true || !standing)) &&
      !tooWide(o) &&
      within(terrain, standsUp(feet, o.stands), o.place, o.reach, standing, o.kind === "put" ? undefined : o.object),
  );
}

/** From below where she is to stand for it, as at the foot of some steps, how high she reaches is asked from up there: she walks up first. */
const standsUp = (feet: { x: number; y: number; z: number }, stands: Spot | undefined): typeof feet => (stands?.y !== undefined && stands.y > feet.y ? { ...feet, y: stands.y } : feet);

const within = (terrain: ReturnType<typeof worldTerrain>, feet: { x: number; y: number; z: number }, place: Place, reach: number, standing: boolean, object?: Id) =>
  groundDistance(place, feet) <= reachOf(reach) && clearReach(terrain, feet, reachPoint(place), new Set(object ? [object] : []), standing);

/**
 * What Interact means with Elli at `at` now, from the state as it is. Of the targets within their
 * reach on the ground, with nothing solid between her shoulders and the target, and not too high or
 * low, the nearest, a target she faces counting nearer (./reach.ts `choose`). With none and something
 * in her hands, putting it down, at the spot it would go, or nothing where it can't be put down safely.
 * An offer's reach is the grown Elli's, as written: Elli stands as near as her own arm asks
 * (./reach.ts `reachOf`), and, standing, may rise on her toes for it (`TIPTOE`). Swimming, she is
 * offered nothing to pick up, and she reads only standing on the ground. With her hands full beside a
 * book, putting down what she carries says that it is to read. What she `keeps` now isn't put down.
 */
export function offerAt(module: LevelModule, state: LevelState, at: Place, stance: Stance = {}): Offer | null {
  const list = offersNear(module, state, at, stance.sweeps, stance.stands);
  const feet = { x: at.x, y: at.y ?? 0, z: at.z };
  const facing = stance.facing ?? null;
  const withheld = stance.withheld;
  const standing = stance.standing ?? true;
  const inReach = inReachAt(module, state, at, stance, list);
  const reads = inReach.some((o) => o.kind === "read");
  const chosen = choose(reads && stance.laid ? inReach.filter((o) => o.id !== `take:${stance.laid}`) : inReach, at, facing, stance.current ?? null);
  if (chosen) return chosen;
  const put = list.find((o) => o.kind === "put");
  const object = put && module.objects?.find((o) => o.id === put.object);
  if (!put || !object) return null;
  const safe = stance.safe ?? ((p) => hazardAt(module, state, p) === null);
  const spot = spotFor(module, state.world, feet, facing, object, safe);
  if (!spot) return null;
  // Her hands are full beside a book she could read: the prompt says what putting this down is for.
  const toRead = standing && booksSeen(module, state.world).some((b) => within(worldTerrain(module, state.world), feet, b.place, DEFAULT_REACH, standing, b.object) && !withheld?.({ id: `read:${b.object}`, kind: "read", prompt: READ, name: null, place: b.place, reach: DEFAULT_REACH, object: b.object }));
  return { ...put, place: spot, ...(toRead ? { prompt: PUT_TO_READ } : {}) };
}

/**
 * Applies `changes` to `world`, noting in `events` what it couldn't. Elli carries one object at a
 * time, and the world keeps where she picked it up from (`WorldState.pickedUp`) for as long as she
 * carries it.
 */
function changeObjects(module: LevelModule, world: WorldState, changes: Readonly<Record<Id, ObjectChange>>, at: Place | null, events: LevelEvent[]): WorldState {
  const objects = { ...world.objects };
  let carrying = world.carrying;
  let pickedUp = world.pickedUp;
  const known = (p: ObjectChange["place"]) => p === undefined || typeof p === "string" || module.locations.some((l) => l.id === p.location);
  // What a save can hold, so a playthrough never keeps a change it couldn't restore.
  const sound = (c: ObjectChange) =>
    (c.place === undefined || c.place === "carried" || c.place === "gone" || isPlace(c.place)) &&
    (c.state === undefined || typeof c.state === "string") &&
    (c.yaw === undefined || Number.isFinite(c.yaw));
  for (const [id, c] of Object.entries(changes)) {
    const was = objects[id];
    if (!was) {
      events.push({ kind: "error", message: `There is no object "${id}".` });
      continue;
    }
    if (!sound(c)) {
      events.push({ kind: "error", message: `"${id}" can't take a change a save couldn't hold: ${JSON.stringify(c)}.` });
      continue;
    }
    if (!known(c.place)) {
      events.push({ kind: "error", message: `"${id}" can't go to an unknown location.` });
      continue;
    }
    if (c.place === "carried" && carrying !== null && carrying !== id) {
      if (!at) {
        events.push({ kind: "error", message: `Elli can't take "${id}" while she carries "${carrying}".` });
        continue;
      }
      objects[carrying] = { ...objects[carrying]!, place: at };
    }
    objects[id] = { place: c.place ?? was.place, state: c.state ?? was.state, yaw: c.yaw ?? was.yaw };
    if (c.place === "carried") {
      // Taken from where it rested, as it was there. One already in her hands keeps the place it came from.
      if (typeof was.place === "object") pickedUp = { place: was.place, state: was.state, yaw: was.yaw };
      else if (carrying !== id) pickedUp = undefined;
      carrying = id;
    } else if (c.place !== undefined && carrying === id) carrying = null;
  }
  const { pickedUp: _, ...rest } = world;
  return carrying !== null && pickedUp ? { ...rest, objects, carrying, pickedUp } : { ...rest, objects, carrying };
}

const DOINGS = ["following", "waiting", "away"];

/** Whether `v` says how one that waits stays, as a save can hold it. */
export const isStays = (v: unknown): v is StaysDef =>
  isRecord(v) &&
  (v.sit === undefined || (isRecord(v.sit) && [v.sit.x, v.sit.y, v.sit.z, v.sit.yaw].every(Number.isFinite))) &&
  (v.does === undefined || typeof v.does === "string") &&
  (v.yaw === undefined || Number.isFinite(v.yaw)) &&
  (v.sit !== undefined || v.does !== undefined);

/**
 * Applies `changes` to what companions do, noting in `events` who came back, who left and what it
 * couldn't. One told to wait waits at the place given, or where `stands` says it is.
 */
function changeCompanions(module: LevelModule, world: WorldState, changes: Readonly<Record<Id, CompanionChange>>, stands: Stands | undefined, events: LevelEvent[]): WorldState {
  const companions = { ...world.companions };
  const sound = (p: Place | undefined) => p === undefined || (isPlace(p) && module.locations.some((l) => l.id === p.location));
  for (const [id, c] of Object.entries(changes)) {
    const was = companions[id];
    if (!was) {
      events.push({ kind: "error", message: `There is no companion "${id}".` });
      continue;
    }
    if (!DOINGS.includes(c.doing) || !sound(c.place) || !sound(c.from)) {
      events.push({ kind: "error", message: `"${id}" can't be told ${JSON.stringify(c)}: a companion is "following", "waiting" or "away", at places the level has.` });
      continue;
    }
    if (c.stays !== undefined && !(c.doing === "waiting" && isStays(c.stays))) {
      events.push({ kind: "error", message: `"${id}" can't stay as ${JSON.stringify(c.stays)}: one that waits sits, or does one of its movements, or one it does on a seat.` });
      continue;
    }
    // One that already waits stays at its place, unless it is given another. One that comes back waits
    // where it comes in, or where a staged moment that brought it in has left it.
    const place = c.doing !== "waiting" ? undefined : (c.place ?? (was.doing === "waiting" ? was.place : undefined) ?? stands?.[id] ?? (was.doing === "away" ? c.from : undefined));
    companions[id] = { doing: c.doing, ...(place && { place: { ...place } }), ...(c.stays && { stays: { ...c.stays } }) };
    if (was.doing === "away" && c.doing !== "away") events.push(c.from ? { kind: "joined", companion: id, from: { ...c.from } } : { kind: "joined", companion: id });
    else if (was.doing !== "away" && c.doing === "away") events.push({ kind: "left", companion: id });
  }
  return { ...world, companions };
}

/** Applies an outcome's facts, objects, companions and solved work. */
function change(module: LevelModule, world: WorldState, outcome: Pick<Outcome, "facts" | "objects" | "companions" | "solve">, at: Place | null, events: LevelEvent[], stands?: Stands): WorldState {
  let next = world;
  if (outcome.facts && !isJson(outcome.facts)) events.push({ kind: "error", message: "The facts must be plain JSON, which a save can hold." });
  else if (outcome.facts) next = { ...next, facts: { ...next.facts, ...outcome.facts } as Facts };
  if (outcome.objects) next = changeObjects(module, next, outcome.objects, at, events);
  if (outcome.companions) next = changeCompanions(module, next, outcome.companions, stands, events);
  if (outcome.solve !== undefined && !next.solved.includes(outcome.solve)) {
    next = { ...next, solved: [...next.solved, outcome.solve] };
    events.push({ kind: "solved", id: outcome.solve });
  }
  return next;
}

const ignored = (state: LevelState, reason: "not-offered" | "ended"): Step => ({ state, events: [{ kind: "ignored", reason }] });

/**
 * Interact with the offer `id`, Elli standing at `at`. Putting down sets the object at `put`, the
 * spot `offerAt` found, or else where she stands. A book only says it is opened: reading it is play's
 * (./reading.ts), which tells `seePage` and `finishBook` as she goes. An offer that isn't open now, as a spent mechanism
 * or a second press, changes nothing. An interaction with a door changes only doors, facts, solved
 * work and what is said: an ending, a save, a failure, a staged moment or a change to anything else is
 * refused. `stands` says where the companions are, for one told to wait there and for a rule that asks,
 * and `sweeps` where the level's sweeps are, taken as lying still without it.
 */
export function interact(module: LevelModule, state: LevelState, id: string, at: Place, put?: Place, stands?: Stands, sweeps?: Sweeps): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const offer = offers(module, state, sweeps, stands).find((o) => o.id === id);
  if (!offer) return ignored(state, "not-offered");
  if (offer.kind === "read") return { state, events: [{ kind: "opened", book: offer.object! }] };
  if (offer.kind !== "level") {
    const events: LevelEvent[] = [];
    const object = id.slice(id.indexOf(":") + 1);
    const world = changeObjects(module, state.world, { [object]: { place: offer.kind === "take" ? "carried" : (put ?? at) } }, at, events);
    events.push(offer.kind === "take" ? { kind: "took", object } : { kind: "put", object });
    return { state: freeze({ ...state, world }), events };
  }
  const def = module.interactions!.find((i) => i.id === id)!;
  let outcome: Outcome;
  try {
    outcome = def.act(contextOf(state, at, module.sweeps?.length ? readSweeps(module, sweeps ?? stillSweeps(module, state), at) : undefined, stands));
  } catch (e) {
    return { state, events: [{ kind: "error", message: `${def.id} failed: ${String(e)}` }] };
  }
  const door = "object" in def.target && isDoor(module, def.target.object);
  const refused = door ? doorRefuses(module, outcome) : [];
  if (refused.length === 0) return applyOutcome(module, state, outcome, at, def.id, stands);
  // A doorway ends, saves, fails and spends nothing: those parts change nothing, and the rest applies.
  const objects = outcome.objects && Object.fromEntries(Object.entries(outcome.objects).filter(([o]) => isDoor(module, o)));
  const step = applyOutcome(module, state, { ...outcome, objects, companions: undefined, stage: undefined, end: undefined, checkpoint: undefined, fail: undefined, as: undefined }, at, def.id);
  step.events.push({ kind: "error", message: `${def.id} is a door's, which can't ${refused.join(", ")}: that part changes nothing.` });
  return step;
}

/** Whether `object` is a door, listed in a room's `doors`. */
const isDoor = (module: LevelModule, object: Id) => module.locations.some((l) => l.doors?.includes(object) === true);

/** What a door's interaction mustn't do that `outcome` does: end the level, save, fail, stage a moment, or change anything but doors. */
function doorRefuses(module: LevelModule, outcome: Outcome): string[] {
  const refused: string[] = [];
  if (outcome.end !== undefined) refused.push("end the level");
  if (outcome.checkpoint !== undefined) refused.push("save");
  if (outcome.fail !== undefined) refused.push("fail");
  if (outcome.stage !== undefined) refused.push("stage a moment");
  if (Object.keys(outcome.objects ?? {}).some((o) => !isDoor(module, o)) || Object.keys(outcome.companions ?? {}).length > 0) refused.push("change anything but doors");
  return refused;
}

/**
 * Applies what an interaction, an arrival or a book's end did. `by` names it, for a failed attempt. An outcome
 * that stages a moment changes nothing yet: its `staged` event carries it, for `commitStaged`.
 */
export function applyOutcome(module: LevelModule, state: LevelState, outcome: Outcome, at: Place | null, by: Id, stands?: Stands): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  if (outcome.stage !== undefined) {
    const { stage, ...rest } = outcome;
    if (module.moments?.some((m) => m.id === stage)) return { state, events: [{ kind: "staged", staged: { moment: stage, by, at, outcome: rest } }] };
    // Nothing to stage, so what it does happens at once.
    const step = applyOutcome(module, state, rest, at, by, stands);
    step.events.push({ kind: "error", message: `There is no moment "${stage}".` });
    return step;
  }
  if (outcome.fail !== undefined) {
    const as = isFailureKind(outcome.as) ? outcome.as : "slip";
    // A consequence shows what the decision did before the restore, and nothing of it is kept.
    const shown = as === "consequence" ? change(module, state.world, outcome, at, [], stands) : undefined;
    const step = failAttempt(state, by, outcome.fail, { as, encounter: at ? encounterAt(module, at) : null, shown, module });
    if (outcome.as !== undefined && !isFailureKind(outcome.as)) step.events.push({ kind: "error", message: `${by} failed as ${JSON.stringify(outcome.as)}, which isn't a kind of failure: it shows as a slip.` });
    return step;
  }
  const events: LevelEvent[] = [];
  let world = change(module, state.world, outcome, at, events, stands);
  if (outcome.say !== undefined) events.push({ kind: "said", text: outcome.say });
  let next: LevelState = { ...state, world };
  if (outcome.end !== undefined) {
    if (module.endings.some((e) => e.id === outcome.end)) {
      world = { ...world, ending: outcome.end };
      // A completed level is a safe state, so a save keeps the completion.
      next = { ...next, world, saved: world };
      events.push({ kind: "ended", ending: outcome.end });
    } else {
      events.push({ kind: "error", message: `There is no ending "${outcome.end}".` });
    }
  }
  if (outcome.checkpoint !== undefined) {
    if (module.checkpoints.some((c) => c.id === outcome.checkpoint)) {
      next = { ...next, checkpoint: outcome.checkpoint, saved: world };
      events.push({ kind: "saved", checkpoint: outcome.checkpoint });
    } else {
      events.push({ kind: "error", message: `There is no checkpoint "${outcome.checkpoint}".` });
    }
  }
  return { state: freeze(remember(module, next)), events };
}

/** The state once the arrival `id` has happened. */
const withArrival = (state: LevelState, id: Id): LevelState => ({ ...state, world: { ...state.world, arrived: [...(state.world.arrived ?? []), id] } });

/** The same, but for one that happens every time. */
const noted = (module: LevelModule, state: LevelState, id: Id): LevelState => (module.arrivals?.find((a) => a.id === id)?.again ? state : withArrival(state, id));

/** What Elli hangs from: the shape, for how many seconds, and whether she keeps to one place on it. */
export interface HangsFrom {
  shape: Id;
  time: number;
  still: boolean;
}

/** How long she hangs from a grip before an arrival that names it happens, in seconds, her swing settling meanwhile, unless it says how long. A trial value. */
export const HANGS_S = 0.8;

/** For how many seconds of play each arrival with an `after` has been due, by id. */
export type Due = Readonly<Record<Id, number>>;

/** Whether an arrival could happen with Elli's feet at `at` now, but for the time it waits. */
function dueNow(state: LevelState, at: Place, standing: boolean, hanging: HangsFrom | null, stands?: Stands): (a: ArrivalDef) => boolean {
  const ctx = contextOf(state, at, undefined, stands);
  const holdsOn = (a: ArrivalDef) => a.hangs === undefined || (hanging?.shape === a.hangs && hanging.still && hanging.time >= (a.hangsFor ?? HANGS_S));
  return (a) => !state.world.arrived?.includes(a.id) && inArea(a.area, at) && (standing || a.landed !== true) && holdsOn(a) && (!a.active || holds(() => a.active!(ctx)));
}

/** How long each arrival with an `after` has been due once `dt` more seconds of play have passed with Elli at `at`: none that isn't due any more. */
export function dueFor(module: LevelModule, state: LevelState, at: Place, standing: boolean, before: Due, dt: number, stands?: Stands): Due {
  const wait = module.arrivals?.filter((a) => a.after !== undefined) ?? [];
  if (state.world.ending !== null || wait.length === 0) return {};
  return Object.fromEntries(wait.filter(dueNow(state, at, standing, null, stands)).map((a) => [a.id, (before[a.id] ?? 0) + dt]));
}

/**
 * The first arrival that happens with Elli's feet at `at` now, `standing` saying whether they are on
 * the ground, `hanging` what she hangs from, or null, `stands` where the companions are and `due` for
 * how long those that wait a while have been due (`dueFor`). One that waits for them is asked again
 * for as long as she is there.
 */
export function arrivalAt(module: LevelModule, state: LevelState, at: Place, standing: boolean, hanging: HangsFrom | null = null, stands?: Stands, due: Due = {}): ArrivalDef | null {
  if (state.world.ending !== null || !module.arrivals?.length) return null;
  const now = dueNow(state, at, standing, hanging, stands);
  return module.arrivals.find((a) => (a.after === undefined || (due[a.id] ?? 0) >= a.after) && now(a)) ?? null;
}

/**
 * The arrival `id` happens, Elli's feet at `at`: its outcome applies and the world records it, so it
 * never happens again in this world, unless it says `again`. A restore from before it brings back the world without it. One
 * that failed the attempt can happen again, since the checkpoint's world is from before it.
 */
export function arrive(module: LevelModule, state: LevelState, id: Id, at: Place, stands?: Stands): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const def = module.arrivals?.find((a) => a.id === id);
  if (!def || state.world.arrived?.includes(id)) return { state, events: [] };
  let outcome: Outcome;
  try {
    outcome = def.act(contextOf(state, at, undefined, stands));
  } catch (e) {
    // It counts as happened, or it would throw again at every frame she stands there.
    return { state: freeze(withArrival(state, id)), events: [{ kind: "error", message: `${id} failed: ${String(e)}` }] };
  }
  const step = applyOutcome(module, noted(module, state, id), outcome, at, id, stands);
  const staged = step.events.find((e) => e.kind === "staged");
  return staged ? { state, events: [{ kind: "staged", staged: { ...staged.staged, arrival: id } }] } : step;
}

/** What a staged moment's outcome does as the moment ends, all of it at once. */
export function commitStaged(module: LevelModule, state: LevelState, staged: Staged, stands?: Stands): Step {
  const arrived = staged.arrival === undefined ? state : noted(module, state, staged.arrival);
  return applyOutcome(module, staged.book === undefined ? arrived : withRead(arrived, staged.book), staged.outcome, staged.at, staged.by, stands);
}

/** The state once the book `id` has been read to its end. */
const withRead = (state: LevelState, id: Id): LevelState => ({ ...state, world: { ...state.world, read: [...(state.world.read ?? []), id] } });

/** The book that is the object `id`, or null. */
export const bookOf = (module: LevelModule, id: Id): BookDef | null => module.books?.find((b) => b.object === id) ?? null;

/** The state once the passage `id` has come up in full on its page: kept among those seen, as one acted out is, so nothing takes it back. */
export function seePage(module: LevelModule, state: LevelState, id: Id): LevelState {
  if (state.kept.passages.includes(id) || !module.passages?.some((p) => p.id === id)) return state;
  return freeze({ ...state, kept: { ...state.kept, passages: [...state.kept.passages, id] } });
}

/** Whether the player has seen every page of `book`, in whatever sittings. */
export const seenThrough = (book: BookDef, state: LevelState): boolean => book.passages.every((id) => state.kept.passages.includes(id));

/**
 * Elli, her feet at `at`, has put the book `id` back. Once the player has seen every page of it, the
 * world records it as read and what its end does applies, once: a restore from before it brings back
 * the world without it, and then putting it back does it again. Before the last page, or read already,
 * nothing changes. An end that failed the attempt can come again, as an arrival's can.
 */
export function finishBook(module: LevelModule, state: LevelState, id: Id, at: Place, stands?: Stands): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const book = bookOf(module, id);
  if (!book || state.world.read?.includes(id) || !seenThrough(book, state)) return { state, events: [] };
  let outcome: Outcome;
  try {
    outcome = book.read?.(contextOf(state, at, undefined, stands)) ?? {};
  } catch (e) {
    // It counts as read, as an arrival that throws counts as happened.
    return { state: freeze(withRead(state, id)), events: [{ kind: "error", message: `${id} failed once read: ${String(e)}` }] };
  }
  const step = applyOutcome(module, withRead(state, id), outcome, at, id, stands);
  const staged = step.events.find((e) => e.kind === "staged");
  return staged ? { state, events: [{ kind: "staged", staged: { ...staged.staged, book: id } }] } : step;
}

/** The state once Elli has read the book `id` to its last page in one go and put it back, and any moment its end stages is over: for looking ahead, as ./roomLight.ts does. */
export function readThrough(module: LevelModule, state: LevelState, id: Id, at: Place, stands?: Stands): Step {
  const seen = (bookOf(module, id)?.passages ?? []).reduce((now, page) => seePage(module, now, page), state);
  const step = finishBook(module, seen, id, at, stands);
  const staged = step.events.find((e) => e.kind === "staged");
  return staged ? commitStaged(module, seen, staged.staged, stands) : step;
}

/**
 * Whether `object` can rest at `rest` in the world as it is now, and be picked up again there: in a
 * location the level has, in a state it is seen in, out of water and of every hazard that holds now,
 * and not inside a solid object, as a gate that has since swung shut over the spot. The level's
 * shapes don't move, so one the spot lies in was there when she took the thing, as the post a hook
 * is set into.
 */
function restsAt(module: LevelModule, state: LevelState, object: Id, rest: Rest): boolean {
  if (!module.locations.some((l) => l.id === rest.place.location)) return false;
  if (module.objects?.find((o) => o.id === object)?.hiddenIn?.includes(rest.state)) return false;
  const base = { x: rest.place.x, y: rest.place.y ?? 0, z: rest.place.z };
  if (waterAt(worldTerrain(module, state.world), { ...base, y: base.y + 0.02 }) !== null || hazardAt(module, state, base) !== null) return false;
  // A little above where its base rests, so the top it stands on doesn't count as holding it in.
  const within = { ...base, y: base.y + REST_CLEAR };
  return !objectSolids(module, state.world).some((s) => inside(s, within));
}

/** How far above a thing's base it is asked whether something solid has closed over where it rests. */
const REST_CLEAR = 0.05;

/**
 * Elli lets go of what she carries, as when she comes into water too deep to stand in with her hands
 * full: she swims with empty hands, and nothing is lost. The thing goes back to the place she last
 * picked it up from, in the state and the turn it had there (`WorldState.pickedUp`), so she can
 * fetch it again. Where that place no longer holds it (`restsAt`), or the world doesn't say where it
 * came from, as in a save made before it was kept, it goes where the playthrough first had it; and
 * failing that too, onto the last checkpoint, where she can always return, as she carried it.
 * Nothing changes with empty hands or once the level has ended.
 */
export function letGo(module: LevelModule, state: LevelState): Step {
  const object = state.world.carrying;
  if (object === null || state.world.ending !== null) return { state, events: [] };
  const held = state.world.objects[object]!;
  // The thing itself is in her hands, so the world it must rest in is the one without it.
  const first = startLevel(module, state.variation);
  const begun = first.ok ? first.state.world.objects[object] : undefined;
  const rests: (Rest | undefined)[] = [state.world.pickedUp, begun && typeof begun.place === "object" ? { place: begun.place, state: begun.state, yaw: begun.yaw } : undefined];
  const rest = rests.find((r): r is Rest => r !== undefined && restsAt(module, state, object, r)) ?? { place: checkpointPlace(module, state.checkpoint), state: held.state, yaw: held.yaw };
  const { pickedUp: _, ...world } = state.world;
  const next: WorldState = { ...world, carrying: null, objects: { ...world.objects, [object]: { place: rest.place, state: rest.state, yaw: rest.yaw } } };
  return { state: freeze({ ...state, world: next }), events: [{ kind: "slipped", object }] };
}

const FAILURES: readonly FailureKind[] = ["slip", "capture", "consequence", "dead-end"];
/** Whether `v` is a kind of failure. */
export const isFailureKind = (v: unknown): v is FailureKind => FAILURES.includes(v as FailureKind);

/**
 * Saves at checkpoint `id`, which Elli has walked into. Walking into the checkpoint already saved,
 * with nothing changed since, saves nothing.
 */
export function reach(module: LevelModule, state: LevelState, id: Id): Step {
  if (state.world.ending !== null) return { state, events: [] };
  if (!module.checkpoints.some((c) => c.id === id)) return { state, events: [{ kind: "error", message: `There is no checkpoint "${id}".` }] };
  if (state.checkpoint === id && state.saved === state.world) return { state, events: [] };
  return { state: freeze({ ...state, checkpoint: id, saved: state.world }), events: [{ kind: "saved", checkpoint: id }] };
}

/**
 * How a failure shows, the encounter Elli was in, for a consequence the world to show first, and the
 * level, so the passages the failure enacts are kept among those seen.
 */
export interface FailureHow {
  as?: FailureKind;
  encounter?: Id | null;
  shown?: WorldState;
  module?: LevelModule;
}

/**
 * A failed attempt, by the hazard, interaction, arrival, mover or sweep `by`: the last checkpoint's world comes
 * back at once, and the attempt is kept, by what failed it and by the encounter Elli was in. Whether it
 * is a repeat, the same failure met before, says how a dead end shows.
 */
export function failAttempt(state: LevelState, by: Id, text: FailText, how: FailureHow = {}): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const encounter = how.encounter ?? null;
  const before = state.kept.attempts[by] ?? 0;
  const tries = encounter === null ? state.kept.tries : { ...state.kept.tries, [encounter]: (state.kept.tries[encounter] ?? 0) + 1 };
  const kept: KeptState = { ...state.kept, attempts: { ...state.kept.attempts, [by]: before + 1 }, restored: state.kept.restored + 1, tries };
  const failed: LevelEvent = { kind: "failed", by, text, as: how.as ?? "slip", repeat: before > 0, encounter, ...(how.shown ? { shown: how.shown } : {}) };
  const next: LevelState = { ...state, world: state.saved, kept };
  return { state: freeze(how.module ? remember(how.module, next) : next), events: [failed, { kind: "restored", checkpoint: state.checkpoint }] };
}

/** Stages `moment` before the attempt fails: as it ends, the failure `by` caused applies as `failAttempt` would have it. */
export function failStaged(state: LevelState, by: Id, text: FailText, moment: Id, at: Place, as: FailureKind): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  return { state, events: [{ kind: "staged", staged: { moment, by, at, outcome: { fail: text, as } } }] };
}

/**
 * The world play shows as `step` takes effect on `before`: the step's own, or for a failure what it
 * shows until Elli is put back, its consequence or else the world it failed in. The step's own is
 * then the checkpoint's, which shows only once she is.
 */
export function worldShown(before: WorldState, step: Step): WorldState {
  const failed = step.events.find((e) => e.kind === "failed");
  return failed ? (failed.shown ?? before) : step.state.world;
}

/**
 * Goes back to the last checkpoint because the player chose to, as when a step can't be won from
 * where they stand. Its world comes back as a failure would bring it, and nothing is counted.
 */
export function returnToCheckpoint(state: LevelState): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  return { state: freeze({ ...state, world: state.saved }), events: [{ kind: "restored", checkpoint: state.checkpoint }] };
}

/** How far below a level's lowest shape Elli has fallen out of it. */
export const FALL_DEPTH = 2;
/** What fails an attempt when Elli falls out of a level, and the runtime's text for it. */
export const FELL = "@fell";

const fallLimits = new WeakMap<LevelModule, number>();

/** The height below which Elli has fallen out of `module`: `FALL_DEPTH` under its lowest shape. */
export function fallLimit(module: LevelModule): number {
  let limit = fallLimits.get(module);
  if (limit === undefined) {
    limit = Math.min(0, ...(module.shapes ?? []).map(bottomOf)) - FALL_DEPTH;
    fallLimits.set(module, limit);
  }
  return limit;
}

/** The height of a shape's lowest corner, tilted if it is a slope. */
function bottomOf(s: ShapeDef): number {
  if (!s.slope) return s.at[1] - s.size[1] / 2;
  const a = (s.slope.degrees * Math.PI) / 180;
  const along = s.slope.down === "+x" || s.slope.down === "-x" ? s.size[0] : s.size[2];
  return s.at[1] - (s.size[1] / 2) * Math.cos(a) - (along / 2) * Math.sin(a);
}

/** What Elli's footing means this frame: a failed attempt, or the checkpoint areas she stands in. */
export type Footing = { kind: "fail"; by: string; text: FailText; as: FailureKind; stage?: Id } | { kind: "safe"; entered: Id[]; inside: ReadonlySet<Id> };

/**
 * What Elli's feet at `feet` mean, `inside` holding the checkpoint areas she stood in before: a
 * hazard or a fall out of the level fails the attempt, and otherwise she may have walked into a
 * checkpoint. A failure comes first, so a checkpoint never saves the step that failed.
 */
export function footing(module: LevelModule, state: LevelState, feet: Place, inside: ReadonlySet<Id>): Footing {
  const y = feet.y ?? 0;
  const hazard = hazardAt(module, state, { x: feet.x, y, z: feet.z });
  if (hazard) return { kind: "fail", by: hazard.id, text: hazard.fail, as: isFailureKind(hazard.as) ? hazard.as : "slip", ...(hazard.stage ? { stage: hazard.stage } : {}) };
  if (state.world.ending === null && y < fallLimit(module)) return { kind: "fail", by: FELL, text: FELL, as: "slip" };
  const here = new Set(checkpointsAt(module, feet));
  return { kind: "safe", entered: [...here].filter((id) => !inside.has(id)), inside: here };
}

const live = new WeakMap<LevelState, HazardDef[]>();

/** The hazards that can fail an attempt in `state`: all but those whose `active` check doesn't hold now. Read once per state. */
export function hazardsNow(module: LevelModule, state: LevelState): HazardDef[] {
  let list = live.get(state);
  if (!list) {
    const ctx = contextOf(state, null);
    list = (module.hazards ?? []).filter((h) => !h.active || holds(() => h.active!(ctx)));
    live.set(state, list);
  }
  return list;
}

/** The hazard that catches Elli's feet at `feet` now, or null. */
export function hazardAt(module: LevelModule, state: LevelState, feet: Required<Pick<Place, "x" | "y" | "z">>): HazardDef | null {
  if (state.world.ending !== null) return null;
  return hazardsNow(module, state).find((h) => inArea(h.area, feet) && (h.below === undefined || feet.y < h.below)) ?? null;
}

/** The pace set for Elli with her feet at `feet` now, the first that holds, or null. */
export function paceAt(module: LevelModule, state: LevelState, feet: Spot): PaceDef["pace"] | null {
  if (state.world.ending !== null || !module.paces?.length) return null;
  const ctx = contextOf(state, null);
  return module.paces.find((p) => inArea(p.area, feet) && (!p.active || holds(() => p.active!(ctx))))?.pace ?? null;
}

/** Where play restarts at a state's checkpoint: Elli's place, the location the camera follows and its view, and the light. */
export interface RestartPoint {
  place: Place;
  location: Id;
  view: View;
  light: Moment;
}

/**
 * Where play restarts for `state`, after a failure, a return or a resume: on its checkpoint, in that
 * checkpoint's location and view, under the light designed for it: the playthrough's time and
 * weather, changed by the level's lights that hold there (./light.ts).
 */
export function restartPoint(module: LevelModule, state: LevelState): RestartPoint {
  const place = checkpointPlace(module, state.checkpoint);
  const view = module.locations.find((l) => l.id === place.location)!.view;
  const { time, weather } = lightAt(module, state, place);
  return { place, location: place.location, view, light: { time, weather } };
}

/** Where checkpoint `id` puts Elli. */
export function checkpointPlace(module: LevelModule, id: Id): Place {
  const c = module.checkpoints.find((x) => x.id === id);
  if (!c) throw new Error(`There is no checkpoint "${id}".`);
  return { location: c.location, ...c.at };
}

/** The playthrough's last safe state, as plain data to store. */
export function snapshot(state: LevelState): LevelSave {
  return { format: LEVEL_FORMAT, level: state.level, revision: state.revision, variation: state.variation, checkpoint: state.checkpoint, world: state.saved, kept: state.kept };
}

/** Why a save didn't restore. */
export type RestoreFailure = "malformed" | "other-level" | "unsupported-format" | "unsupported-revision" | "unknown-reference" | "bad-variation";

export type Restored = { ok: true; state: LevelState } | { ok: false; reason: RestoreFailure; message: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0;
const isPlace = (v: unknown): v is Place =>
  isRecord(v) && typeof v.location === "string" && Number.isFinite(v.x) && Number.isFinite(v.z) && (v.y === undefined || Number.isFinite(v.y));

function isWorld(v: unknown): v is WorldState {
  if (!isRecord(v) || !isRecord(v.objects) || !isRecord(v.facts) || !isJson(v.facts)) return false;
  if (!(v.carrying === null || typeof v.carrying === "string") || !(v.ending === null || typeof v.ending === "string")) return false;
  if (v.pickedUp !== undefined && !(isRecord(v.pickedUp) && isPlace(v.pickedUp.place) && typeof v.pickedUp.state === "string" && Number.isFinite(v.pickedUp.yaw))) return false;
  if (!Array.isArray(v.solved) || !v.solved.every((s) => typeof s === "string")) return false;
  if (v.arrived !== undefined && !(Array.isArray(v.arrived) && v.arrived.every((s) => typeof s === "string"))) return false;
  if (v.read !== undefined && !(Array.isArray(v.read) && v.read.every((s) => typeof s === "string"))) return false;
  if (v.companions !== undefined && !(isRecord(v.companions) && Object.values(v.companions).every((c) => isRecord(c) && DOINGS.includes(c.doing as string) && (c.place === undefined || isPlace(c.place)) && (c.stays === undefined || isStays(c.stays))))) return false;
  return Object.values(v.objects).every(
    (o) => isRecord(o) && (o.place === "carried" || o.place === "gone" || isPlace(o.place)) && typeof o.state === "string" && Number.isFinite(o.yaw),
  );
}

const isCounts = (v: unknown): v is Record<string, number> => isRecord(v) && Object.values(v).every(isCount);

/**
 * The kept part of a save, or null if it is broken. Its encounter tries and passages seen may be
 * left out, as in a save made before they were kept, and read as none. Passages and encounters the
 * revision no longer has are dropped, since only the player's list of them is lost.
 */
function readKept(module: LevelModule, v: unknown): KeptState | null {
  if (!isRecord(v) || !isCounts(v.attempts) || !isCount(v.restored)) return null;
  if (v.tries !== undefined && !isCounts(v.tries)) return null;
  if (v.passages !== undefined && !(Array.isArray(v.passages) && v.passages.every((p) => typeof p === "string"))) return null;
  const passages = new Set((module.passages ?? []).map((p) => p.id));
  const encounters = new Set((module.encounters ?? []).map((e) => e.id));
  const tries = Object.fromEntries(Object.entries((v.tries as Record<string, number> | undefined) ?? {}).filter(([id]) => encounters.has(id)));
  return { attempts: v.attempts, restored: v.restored as number, tries, passages: ((v.passages as string[] | undefined) ?? []).filter((id) => passages.has(id)) };
}

/** What in `world` the module doesn't know, or null. */
function unknownIn(module: LevelModule, world: WorldState): string | null {
  const ids = new Set((module.objects ?? []).map((o) => o.id));
  for (const id of Object.keys(world.objects)) if (!ids.has(id)) return `the object "${id}"`;
  for (const id of ids) if (!(id in world.objects)) return `no state for the object "${id}"`;
  const locations = new Set(module.locations.map((l) => l.id));
  for (const [id, o] of Object.entries(world.objects)) if (typeof o.place === "object" && !locations.has(o.place.location)) return `the location "${o.place.location}" of "${id}"`;
  const companions = new Set((module.companions ?? []).map((c) => c.id));
  for (const id of Object.keys(world.companions ?? {})) if (!companions.has(id)) return `the companion "${id}"`;
  for (const id of companions) if (!world.companions || !(id in world.companions)) return `no state for the companion "${id}"`;
  for (const [id, c] of Object.entries(world.companions ?? {})) if (c.place && !locations.has(c.place.location)) return `the location "${c.place.location}" of "${id}"`;
  if (world.pickedUp && !locations.has(world.pickedUp.place.location)) return `the location "${world.pickedUp.place.location}" something was picked up in`;
  if (world.pickedUp && world.carrying === null) return "a place something was picked up from, with empty hands";
  if (world.carrying !== null && world.objects[world.carrying]?.place !== "carried") return `"${world.carrying}" carried but not in hand`;
  for (const [id, o] of Object.entries(world.objects)) if (o.place === "carried" && world.carrying !== id) return `"${id}" in hand but not carried`;
  if (world.ending !== null && !module.endings.some((e) => e.id === world.ending)) return `the ending "${world.ending}"`;
  return null;
}

/**
 * The playthrough a save holds, under this revision of its level. A save from an earlier revision
 * restores only if the module lists that revision in `restores`, through its upgrade. Anything else
 * is refused with the reason, and the caller keeps the save it has.
 */
export function restoreSave(module: LevelModule, data: unknown): Restored {
  const fail = (reason: RestoreFailure, message: string): Restored => ({ ok: false, reason, message });
  let save: unknown;
  try {
    save = structuredClone(data);
  } catch {
    return fail("malformed", "The save isn't plain data.");
  }
  if (!isRecord(save)) return fail("malformed", "The save isn't an object.");
  if (save.format !== LEVEL_FORMAT) return fail("unsupported-format", `The save is in level format ${String(save.format)}; this runtime reads format ${LEVEL_FORMAT}.`);
  if (save.level !== module.id) return fail("other-level", `The save is for "${String(save.level)}", not "${module.id}".`);
  const kept = readKept(module, save.kept);
  if (typeof save.checkpoint !== "string" || !isRecord(save.variation) || !isWorld(save.world) || !kept) {
    return fail("malformed", `The save for "${module.id}" is missing or has broken fields.`);
  }
  let world: WorldState = save.world;
  if (save.revision !== module.revision) {
    const from = module.restores?.find((r) => r.from === save.revision);
    const restorable = (module.restores ?? []).map((r) => r.from);
    if (!from) {
      return fail(
        "unsupported-revision",
        `The save is from revision ${String(save.revision)} of "${module.id}"; revision ${module.revision} restores ${restorable.length ? `saves from revisions ${restorable.join(", ")} and its own` : "only its own saves"}.`,
      );
    }
    try {
      world = from.upgrade ? structuredClone(from.upgrade(freeze(world))) : world;
    } catch (e) {
      return fail("unsupported-revision", `Upgrading the save from revision ${String(save.revision)} of "${module.id}" failed: ${String(e)}`);
    }
    if (!isWorld(world)) return fail("unsupported-revision", `The upgrade from revision ${String(save.revision)} of "${module.id}" made a broken world.`);
  }
  const missing = unknownIn(module, world);
  if (missing) return fail("unknown-reference", `The save names ${missing}, which revision ${module.revision} of "${module.id}" doesn't have.`);
  if (!module.checkpoints.some((c) => c.id === save.checkpoint)) {
    return fail("unknown-reference", `The save's checkpoint "${save.checkpoint}" isn't in revision ${module.revision} of "${module.id}".`);
  }
  // The save must name an option for every variation, so a resume never falls back to a default.
  const saved = save.variation;
  if (!(module.variations ?? []).every((v) => typeof saved[v.id] === "string")) return fail("bad-variation", `The save doesn't set every variation of "${module.id}".`);
  const chosen = chooseVariation(module, saved as Record<string, string>);
  if (!chosen.ok) return fail("bad-variation", chosen.message);
  const state: LevelState = { level: module.id, revision: module.revision, variation: chosen.variation, checkpoint: save.checkpoint, saved: world, world, kept };
  return { ok: true, state: freeze(remember(module, state)) };
}
