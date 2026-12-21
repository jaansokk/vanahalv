// A playthrough of a level, as pure functions of its state: starting it, what Interact offers,
// acting, reaching a checkpoint, failing an attempt, and saving and restoring the last safe state.
// The state is frozen plain data, and each step returns a new state with the events it caused, for
// the runtime to show. See ./README.md.

import {
  LEVEL_FORMAT,
  type Facts,
  type Id,
  type Json,
  type KeptState,
  type LevelContext,
  type LevelModule,
  type LevelSave,
  type LevelState,
  type ObjectChange,
  type ObjectState,
  type Outcome,
  type HazardDef,
  type PaceDef,
  type Place,
  type ShapeDef,
  type Spot,
  type Target,
  type TextKey,
  type WorldState,
} from "./contract";
import { DEFAULT_REACH, checkpointsAt, inArea, nearestOffer, type Placed } from "./place";

/** What a step caused, for the runtime to show. */
export type LevelEvent =
  | { kind: "said"; text: TextKey }
  | { kind: "took"; object: Id }
  | { kind: "put"; object: Id }
  | { kind: "solved"; id: Id }
  | { kind: "saved"; checkpoint: Id }
  | { kind: "failed"; by: Id; text: TextKey }
  | { kind: "restored"; checkpoint: Id }
  | { kind: "ended"; ending: Id }
  | { kind: "ignored"; reason: "not-offered" | "ended" }
  /** A module's behaviour threw or named something the level doesn't have. Nothing changed for it. */
  | { kind: "error"; message: string };

export interface Step {
  state: LevelState;
  events: LevelEvent[];
}

/** The runtime's own prompts, which a module's strings don't hold: picking up and putting down. */
export const TAKE: TextKey = "@take";
export const PUT: TextKey = "@put";

/** Something Interact can do now. */
export interface Offer extends Placed {
  /** An interaction's id, or `take:OBJECT` or `put:OBJECT` for the runtime's own. */
  id: string;
  kind: "level" | "take" | "put";
  prompt: TextKey;
  /** The object a runtime prompt names, or null. */
  name: TextKey | null;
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

/** The context a module's behaviour reads, with Elli at `at`. */
export function contextOf(state: LevelState, at: Place | null): LevelContext {
  const solved = new Set(state.world.solved);
  return Object.freeze({ world: state.world, kept: state.kept, variation: state.variation, at, solved: (id: Id) => solved.has(id) });
}

/** The world as the module lays it out, before its variations are set up. */
export function initialWorld(module: LevelModule): WorldState {
  const objects: Record<Id, ObjectState> = {};
  for (const o of module.objects ?? []) {
    const place: Place = { location: o.location, x: o.at.x, z: o.at.z };
    if (o.at.y !== undefined) place.y = o.at.y;
    objects[o.id] = { place, state: o.state ?? "rest", yaw: o.yaw ?? 0 };
  }
  return { carrying: null, objects, solved: [], facts: structuredClone(module.facts ?? {}), ending: null };
}

export type Chosen = { ok: true; variation: Record<Id, string> } | { ok: false; message: string };

/** Each variation's option: the one chosen in `choices`, or its default. */
export function chooseVariation(module: LevelModule, choices: Readonly<Record<string, string>> = {}): Chosen {
  const variations = module.variations ?? [];
  for (const id of Object.keys(choices)) {
    if (!variations.some((v) => v.id === id)) return { ok: false, message: `${module.id} has no variation "${id}".` };
  }
  const variation: Record<Id, string> = {};
  for (const v of variations) {
    const option = choices[v.id] ?? v.default;
    if (!v.options.includes(option)) {
      return { ok: false, message: `${module.id} doesn't support "${option}" for its variation "${v.id}": choose ${v.options.join(", ")}.` };
    }
    variation[v.id] = option;
  }
  return { ok: true, variation };
}

export type Started = { ok: true; state: LevelState } | { ok: false; message: string };

/** A new playthrough at the module's start, with each variation set to `choices` or its default. */
export function startLevel(module: LevelModule, choices: Readonly<Record<string, string>> = {}): Started {
  const chosen = chooseVariation(module, choices);
  if (!chosen.ok) return chosen;
  let world = initialWorld(module);
  const kept: KeptState = { attempts: {}, restored: 0 };
  const base: LevelState = { level: module.id, revision: module.revision, variation: chosen.variation, checkpoint: module.start, saved: world, world, kept };
  if (module.begin) {
    let outcome: Outcome;
    try {
      outcome = module.begin(contextOf(freeze(base), null));
    } catch (e) {
      return { ok: false, message: `${module.id} couldn't set up the playthrough: ${String(e)}` };
    }
    const events: LevelEvent[] = [];
    world = change(module, world, { facts: outcome.facts, objects: outcome.objects, solve: outcome.solve }, null, events);
    const error = events.find((e) => e.kind === "error");
    if (error) return { ok: false, message: `${module.id} couldn't set up the playthrough: ${error.message}` };
  }
  return { ok: true, state: freeze({ ...base, saved: world, world }) };
}

/** Where a target stands now, or null where it can't be reached, as an object carried or gone. */
function targetPlace(module: LevelModule, world: WorldState, target: Target): Place | null {
  if ("place" in target) return target.place;
  if ("actor" in target) {
    const a = module.actors?.find((x) => x.id === target.actor);
    return a ? { location: a.location, ...a.at } : null;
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

/** Everything Interact can do now, wherever Elli stands: the level's interactions, then taking and putting down. */
export function offers(module: LevelModule, state: LevelState): Offer[] {
  if (state.world.ending !== null) return [];
  const ctx = contextOf(state, null);
  const list: Offer[] = [];
  for (const i of module.interactions ?? []) {
    const place = targetPlace(module, state.world, i.target);
    if (!place || (i.offered && !holds(() => i.offered!(ctx)))) continue;
    list.push({ id: i.id, kind: "level", prompt: i.prompt, name: null, place, reach: i.reach ?? DEFAULT_REACH });
  }
  const carrying = state.world.carrying;
  for (const o of module.objects ?? []) {
    const place = state.world.objects[o.id]?.place;
    if (!o.carry || carrying !== null || !place || typeof place !== "object") continue;
    list.push({ id: `take:${o.id}`, kind: "take", prompt: TAKE, name: o.name, place, reach: DEFAULT_REACH });
  }
  if (carrying !== null) {
    const name = module.objects?.find((o) => o.id === carrying)?.name ?? carrying;
    list.push({ id: `put:${carrying}`, kind: "put", prompt: PUT, name, place: null, reach: 0 });
  }
  return list;
}

/** Applies `changes` to `world`, noting in `events` what it couldn't. Elli carries one object at a time. */
function changeObjects(module: LevelModule, world: WorldState, changes: Readonly<Record<Id, ObjectChange>>, at: Place | null, events: LevelEvent[]): WorldState {
  const objects = { ...world.objects };
  let carrying = world.carrying;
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
    if (c.place === "carried") carrying = id;
    else if (c.place !== undefined && carrying === id) carrying = null;
  }
  return { ...world, objects, carrying };
}

/** Applies an outcome's facts, objects and solved work. */
function change(module: LevelModule, world: WorldState, outcome: Pick<Outcome, "facts" | "objects" | "solve">, at: Place | null, events: LevelEvent[]): WorldState {
  let next = world;
  if (outcome.facts && !isJson(outcome.facts)) events.push({ kind: "error", message: "The facts must be plain JSON, which a save can hold." });
  else if (outcome.facts) next = { ...next, facts: { ...next.facts, ...outcome.facts } as Facts };
  if (outcome.objects) next = changeObjects(module, next, outcome.objects, at, events);
  if (outcome.solve !== undefined && !next.solved.includes(outcome.solve)) {
    next = { ...next, solved: [...next.solved, outcome.solve] };
    events.push({ kind: "solved", id: outcome.solve });
  }
  return next;
}

const ignored = (state: LevelState, reason: "not-offered" | "ended"): Step => ({ state, events: [{ kind: "ignored", reason }] });

/**
 * Interact with the offer `id`, Elli standing at `at`. An offer that isn't open now, as a spent
 * mechanism or a second press, changes nothing.
 */
export function interact(module: LevelModule, state: LevelState, id: string, at: Place): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const offer = offers(module, state).find((o) => o.id === id);
  if (!offer) return ignored(state, "not-offered");
  if (offer.kind !== "level") {
    const events: LevelEvent[] = [];
    const object = id.slice(id.indexOf(":") + 1);
    const world = changeObjects(module, state.world, { [object]: { place: offer.kind === "take" ? "carried" : at } }, at, events);
    events.push(offer.kind === "take" ? { kind: "took", object } : { kind: "put", object });
    return { state: freeze({ ...state, world }), events };
  }
  const def = module.interactions!.find((i) => i.id === id)!;
  let outcome: Outcome;
  try {
    outcome = def.act(contextOf(state, at));
  } catch (e) {
    return { state, events: [{ kind: "error", message: `${def.id} failed: ${String(e)}` }] };
  }
  return applyOutcome(module, state, outcome, at, def.id);
}

/** Applies what an interaction did. `by` names it, for a failed attempt. */
export function applyOutcome(module: LevelModule, state: LevelState, outcome: Outcome, at: Place | null, by: Id): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  if (outcome.fail !== undefined) return failAttempt(state, by, outcome.fail);
  const events: LevelEvent[] = [];
  let world = change(module, state.world, outcome, at, events);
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
  return { state: freeze(next), events };
}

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
 * A failed attempt, by the hazard or interaction `by`: the last checkpoint's world comes back, and
 * the attempt is kept.
 */
export function failAttempt(state: LevelState, by: Id, text: TextKey): Step {
  if (state.world.ending !== null) return ignored(state, "ended");
  const kept: KeptState = { attempts: { ...state.kept.attempts, [by]: (state.kept.attempts[by] ?? 0) + 1 }, restored: state.kept.restored + 1 };
  return {
    state: freeze({ ...state, world: state.saved, kept }),
    events: [
      { kind: "failed", by, text },
      { kind: "restored", checkpoint: state.checkpoint },
    ],
  };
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
export type Footing = { kind: "fail"; by: string; text: TextKey } | { kind: "safe"; entered: Id[]; inside: ReadonlySet<Id> };

/**
 * What Elli's feet at `feet` mean, `inside` holding the checkpoint areas she stood in before: a
 * hazard or a fall out of the level fails the attempt, and otherwise she may have walked into a
 * checkpoint. A failure comes first, so a checkpoint never saves the step that failed.
 */
export function footing(module: LevelModule, state: LevelState, feet: Place, inside: ReadonlySet<Id>): Footing {
  const y = feet.y ?? 0;
  const hazard = hazardAt(module, state, { x: feet.x, y, z: feet.z });
  if (hazard) return { kind: "fail", by: hazard.id, text: hazard.fail };
  if (state.world.ending === null && y < fallLimit(module)) return { kind: "fail", by: FELL, text: FELL };
  const here = new Set(checkpointsAt(module, feet));
  return { kind: "safe", entered: [...here].filter((id) => !inside.has(id)), inside: here };
}

/** What Interact acts on with Elli at `at` now: the nearest offer in reach, from the state as it is. */
export function offerAt(module: LevelModule, state: LevelState, at: Place): Offer | null {
  return nearestOffer(offers(module, state), at);
}

/** The hazard that catches Elli's feet at `feet` now, or null. */
export function hazardAt(module: LevelModule, state: LevelState, feet: Required<Pick<Place, "x" | "y" | "z">>): HazardDef | null {
  if (state.world.ending !== null) return null;
  const ctx = contextOf(state, null);
  const catches = (h: HazardDef) => inArea(h.area, feet) && (h.below === undefined || feet.y < h.below) && (!h.active || holds(() => h.active!(ctx)));
  return module.hazards?.find(catches) ?? null;
}

/** The pace set for Elli with her feet at `feet` now, the first that holds, or null. */
export function paceAt(module: LevelModule, state: LevelState, feet: Spot): PaceDef["pace"] | null {
  if (state.world.ending !== null || !module.paces?.length) return null;
  const ctx = contextOf(state, null);
  return module.paces.find((p) => inArea(p.area, feet) && (!p.active || holds(() => p.active!(ctx))))?.pace ?? null;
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
  if (!Array.isArray(v.solved) || !v.solved.every((s) => typeof s === "string")) return false;
  return Object.values(v.objects).every(
    (o) => isRecord(o) && (o.place === "carried" || o.place === "gone" || isPlace(o.place)) && typeof o.state === "string" && Number.isFinite(o.yaw),
  );
}

const isKept = (v: unknown): v is KeptState => isRecord(v) && isRecord(v.attempts) && Object.values(v.attempts).every(isCount) && isCount(v.restored);

/** What in `world` the module doesn't know, or null. */
function unknownIn(module: LevelModule, world: WorldState): string | null {
  const ids = new Set((module.objects ?? []).map((o) => o.id));
  for (const id of Object.keys(world.objects)) if (!ids.has(id)) return `the object "${id}"`;
  for (const id of ids) if (!(id in world.objects)) return `no state for the object "${id}"`;
  const locations = new Set(module.locations.map((l) => l.id));
  for (const [id, o] of Object.entries(world.objects)) if (typeof o.place === "object" && !locations.has(o.place.location)) return `the location "${o.place.location}" of "${id}"`;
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
  if (typeof save.checkpoint !== "string" || !isRecord(save.variation) || !isWorld(save.world) || !isKept(save.kept)) {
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
  const state: LevelState = { level: module.id, revision: module.revision, variation: chosen.variation, checkpoint: save.checkpoint, saved: world, world, kept: save.kept };
  return { ok: true, state: freeze(state) };
}
