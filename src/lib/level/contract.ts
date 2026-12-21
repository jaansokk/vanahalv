// The level module: one playable level as a hand-authored TypeScript module on the runtime's shared
// primitives. A module is data and behaviour. The data names every location, actor, object,
// interaction, hazard, checkpoint and ending by a stable id. The behaviour is plain functions that
// read the state and return what changes, never changing it themselves. The state is plain,
// serialisable data, so a checkpoint and a save are copies of it. See ./README.md.

import type { View } from "../controls";

/** The level format this runtime reads. A module names the format it was written for. */
export const LEVEL_FORMAT = 1;

/**
 * A stable identity within a level: lowercase letters, digits and single hyphens, starting with a
 * letter, such as `store-hut`. Name a thing by what it is, never by an episode or scene number, so
 * the id survives a change to the source's numbering or the level's order.
 */
export type Id = string;

/** A key into the module's strings, such as `bell-rings`. */
export type TextKey = string;

/** A JSON value: what the state may hold, so that a save is `JSON.stringify` of it. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A level's own facts, such as which way a vane points: its bespoke state. */
export type Facts = { [key: string]: Json };

export type { View };

/**
 * A point on the ground, in metres: x to the east, z towards the isometric camera, and `y` the height
 * of the ground it stands on, 0 by default. The side view keeps Elli on the lane at z = 0.
 */
export interface Spot {
  x: number;
  z: number;
  y?: number;
}

/** A spot in a location. */
export interface Place extends Spot {
  location: Id;
}

/** An axis-aligned rectangle on the ground: from `x[0]` to `x[1]` and `z[0]` to `z[1]`. */
export interface Area {
  x: readonly [number, number];
  z: readonly [number, number];
}

/** A box of rough geometry, centred at `at`, with `size` its width (x), height (y) and depth (z). */
export interface Box {
  at: readonly [number, number, number];
  size: readonly [number, number, number];
  /** A CSS colour. */
  colour?: string;
}

/**
 * A place Elli can be: a yard, a room, a lane. Where locations overlap, as a room in a yard, the
 * smaller one holds. Its view is the camera's while Elli is in it, so walking between two locations
 * with different views changes the camera, and walking back changes it back.
 */
export interface LocationDef {
  id: Id;
  name: TextKey;
  kind: "exterior" | "interior";
  view: View;
  area: Area;
}

/** A horizontal direction along an axis, as the way a slope falls. */
export type Downhill = "+x" | "-x" | "+z" | "-z";

/** A box tilted so that its top falls towards `down` by `degrees`, more than 0 and at most 60. */
export interface Slope {
  down: Downhill;
  degrees: number;
}

/**
 * Static rough geometry: a wall, a floor, a roof. Traversal terrain is optional and shape by shape:
 * water to wade, swim and dive in, edges to catch, and slopes to walk or slide down. See ./README.md.
 */
export interface ShapeDef extends Box {
  id: Id;
  /** Whether it blocks movement. True by default, and false for water. */
  solid?: boolean;
  /** Locations from inside which it is hidden, such as a room's roof and the walls facing the camera. */
  hiddenFrom?: readonly Id[];
  /** A body of water, whose top is the surface. Not solid: put solid ground under it. */
  water?: boolean;
  /**
   * Its top can be caught by jumping into reach: a ledge's edges, which Elli hangs against, or a
   * branch, which she hangs under. Only solid, untilted shapes. Nothing else can be caught.
   */
  grip?: "ledge" | "branch";
  /** Tilts the box about its centre, so its top falls one way: a slope. Walkable unless slippery. */
  slope?: Slope;
  /** Standing on it starts a slide downhill. Only with a slope. */
  slippery?: boolean;
}

/**
 * A model from an asset catalogue: `library:ID` for a model of the asset library
 * (`assets/library/manifest.v1.json`).
 */
export type AssetRef = string;

/** A figure that stands in the level. */
export interface ActorDef {
  id: Id;
  name: TextKey;
  /** A figure of the asset library: `library:ID`. */
  asset: AssetRef;
  location: Id;
  at: Spot;
  /** Its height in metres, 1.6 by default. */
  height?: number;
}

/** A thing in the level: a model of the asset library or rough boxes, one or the other. */
export interface ObjectDef {
  id: Id;
  name: TextKey;
  /** A library model, `library:ID`, scaled to `size`. */
  asset?: AssetRef;
  /** Its size in metres at its largest, for a library model: 0.4 by default. */
  size?: number;
  /** Rough boxes, placed relative to its spot and turned with it. */
  boxes?: readonly Box[];
  location: Id;
  at: Spot;
  /** Its turn about the vertical in degrees: 0 faces +z, 90 faces +x. */
  yaw?: number;
  /** The state it starts in, such as `closed`: `rest` by default. Level behaviour changes it. */
  state?: string;
  /** Whether Elli can pick it up and carry it. She carries one thing at a time. */
  carry?: boolean;
  /** The states in which it blocks movement, for boxes. */
  solidIn?: readonly string[];
  /** The states in which it isn't shown. */
  hiddenIn?: readonly string[];
}

/** What an interaction is with: an actor, an object, or a place. */
export type Target = { actor: Id } | { object: Id } | { place: Place };

/**
 * Something Elli can do with Interact. The runtime offers the nearest interaction in reach, from
 * the location its target stands in, so nothing is reached through a wall.
 */
export interface InteractionDef {
  id: Id;
  target: Target;
  /** What the prompt says, such as "Turn the vane". */
  prompt: TextKey;
  /** How near Elli must stand, in metres on the ground: 1.2 by default. */
  reach?: number;
  /** Whether it is offered now. Always, by default. A spent mechanism withdraws its prompt. */
  offered?: (ctx: LevelContext) => boolean;
  /** What happens. Reads the context and returns what changes. */
  act: (ctx: LevelContext) => Outcome;
}

/**
 * Where an attempt fails, such as the bottom of a ditch: Elli's feet in `area` and, when `below` is
 * set, lower than it. The runtime shows why, then restores the last checkpoint.
 */
export interface HazardDef {
  id: Id;
  area: Area;
  below?: number;
  /** Why the attempt failed. */
  fail: TextKey;
  /** Whether it catches now. Always, by default. */
  active?: (ctx: LevelContext) => boolean;
}

/**
 * Where Elli's pace is set for her while her feet are in `area`: in `pursuit` she runs whenever she
 * moves, and in `stealth` she moves slowly and can't run. Nothing about it is saved: `active` reads
 * the state, like a hazard's, so a chase can start once the level sets a fact.
 */
export interface PaceDef {
  id: Id;
  area: Area;
  pace: "pursuit" | "stealth";
  /** Whether it holds now. Always, by default. */
  active?: (ctx: LevelContext) => boolean;
}

/**
 * A safe place to return to. Reaching `reach` saves here, as before a risk; an outcome can also
 * save here, as after a solved step. Restoring puts Elli on `at` with the world as it was saved.
 */
export interface CheckpointDef {
  id: Id;
  location: Id;
  at: Spot;
  reach?: Area;
}

/** A way the level ends. Reaching one completes the level. */
export interface EndingDef {
  id: Id;
  text: TextKey;
}

/**
 * Something that can differ between playthroughs and stays fixed within one, so a resume can't
 * change a puzzle. The runtime itself reads `time` (a time of day) and `weather`; a level reads its
 * own from the context.
 */
export interface VariationDef {
  id: Id;
  scope: "playthrough";
  options: readonly string[];
  default: string;
}

/** An earlier revision whose saves this revision still restores, with an optional upgrade. */
export interface Restore {
  from: number;
  upgrade?: (world: WorldState) => WorldState;
}

/** A level. */
export interface LevelModule {
  /** The level format it was written for: `LEVEL_FORMAT`. */
  format: typeof LEVEL_FORMAT;
  /** The level's id, which is also its file's name: `ID.level.ts`. */
  id: Id;
  /** A whole number from 1, raised when a change could break a save. */
  revision: number;
  restores?: readonly Restore[];
  title: TextKey;
  /** The languages its strings cover. The first is the default, which every other falls back to. */
  languages: readonly string[];
  /** Each language's strings, by key. */
  strings: Readonly<Record<string, Readonly<Record<TextKey, string>>>>;
  variations?: readonly VariationDef[];
  locations: readonly LocationDef[];
  shapes?: readonly ShapeDef[];
  actors?: readonly ActorDef[];
  objects?: readonly ObjectDef[];
  interactions?: readonly InteractionDef[];
  hazards?: readonly HazardDef[];
  /** Areas that set Elli's pace: pursuit or stealth. */
  paces?: readonly PaceDef[];
  checkpoints: readonly CheckpointDef[];
  /** The checkpoint a playthrough starts at. */
  start: Id;
  endings: readonly EndingDef[];
  /** The level's own facts as a playthrough starts. */
  facts?: Facts;
  /**
   * Sets up a playthrough once its variations are chosen, such as turning a pennant to the
   * playthrough's wind. Only its `facts`, `objects` and `solve` apply.
   */
  begin?: (ctx: LevelContext) => Outcome;
}

/** Where an object is now, its state and its turn. */
export interface ObjectState {
  place: Place | "carried" | "gone";
  state: string;
  yaw: number;
}

/** The world: what a checkpoint restores. */
export interface WorldState {
  /** The object Elli carries, or null. */
  carrying: Id | null;
  objects: Record<Id, ObjectState>;
  /** The work solved, by id, in the order it was solved. */
  solved: Id[];
  facts: Facts;
  /** The ending reached, which completes the level, or null. */
  ending: Id | null;
}

/** What a checkpoint doesn't restore: the evidence of play, kept across restores. */
export interface KeptState {
  /** Failed attempts, by the hazard or interaction that failed them. */
  attempts: Record<Id, number>;
  /** How many times a checkpoint was restored after a failure. */
  restored: number;
}

/** A playthrough. */
export interface LevelState {
  level: Id;
  revision: number;
  /** The option chosen for each variation, fixed for the playthrough. */
  variation: Record<Id, string>;
  /** The last checkpoint reached. */
  checkpoint: Id;
  /** The world as it was at that checkpoint. */
  saved: WorldState;
  /** The world now. */
  world: WorldState;
  kept: KeptState;
}

/**
 * The last safe state of a playthrough, as plain data, for local saves to store and restore. It
 * holds the world at the last checkpoint, never the world between checkpoints.
 */
export interface LevelSave {
  format: typeof LEVEL_FORMAT;
  level: Id;
  revision: number;
  variation: Record<Id, string>;
  checkpoint: Id;
  world: WorldState;
  kept: KeptState;
}

/**
 * What a level's behaviour reads. The state is frozen: behaviour returns an `Outcome` instead of
 * changing it.
 */
export interface LevelContext {
  readonly world: WorldState;
  readonly kept: KeptState;
  readonly variation: Readonly<Record<Id, string>>;
  /** Where Elli stands as she acts, or null in `begin` and the checks. */
  readonly at: Place | null;
  /** Whether the work `id` is solved. */
  solved(id: Id): boolean;
}

/** What an object becomes: any of its place, its state and its turn. */
export interface ObjectChange {
  place?: Place | "carried" | "gone";
  state?: string;
  yaw?: number;
}

/**
 * What an interaction does. Its parts apply in this order: facts, objects, solved work, the line
 * to say, the ending, then the checkpoint to save at. `fail` overrides the rest: it records a failed
 * attempt and restores the last checkpoint. An object placed anywhere other than in Elli's hands is
 * no longer carried.
 */
export interface Outcome {
  /** A line to show, the visible response. */
  say?: TextKey;
  /** Facts to set, merged over the current ones. */
  facts?: Facts;
  objects?: Readonly<Record<Id, ObjectChange>>;
  /** Work to mark solved, such as an encounter's id. */
  solve?: Id;
  /** A checkpoint to save at once the change is made. */
  checkpoint?: Id;
  /** Why the attempt failed. */
  fail?: TextKey;
  /** The ending reached. */
  end?: Id;
}

/** Checks a module's types where it is written, and returns it unchanged. */
export function defineLevel(module: LevelModule): LevelModule {
  return module;
}
