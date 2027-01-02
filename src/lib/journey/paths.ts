// The tellings a dream can lead through, and the paths the camp offers to them. This is the one list to
// change when a level or a path is added: put the level's telling in TELLINGS, and in the order of each
// path that goes through it. The order is set by hand, and the last telling is the one the path promises.

import type { Id, PassageDef } from "../level/contract";
import type { Line } from "../level/scenes";
import { CLOSINGS as ROOM_FOR_SIX } from "../level/tellings/mjp01006/closings";
import { CLOSINGS as A_SHIRTFUL_OF_FIRE } from "../level/tellings/mjp01007/closings";
import { CLOSINGS as THE_KEYHOLE } from "../level/tellings/mjp01100/closings";
import { THE_FEAST, THE_HOLE, THE_OVEN } from "./promises";

/** A telling that has a level. */
export interface Telling {
  id: Id;
  /** The level that plays it, by its file's name. Another than the telling's own is a placeholder until that is built. */
  level: Id;
  /** What the level is called, in English and Estonian. */
  title: Line;
  /** The passage the camp shows when a path promises this telling. It stops before the telling's decisive moment. */
  promise: PassageDef;
  /** The sentence each of its level's endings closes it with, by the ending's id. The first also stands in for an ending that isn't known. */
  closings: Readonly<Record<Id, Line>>;
}

/** One of the choices at the camp. */
export interface Path {
  id: Id;
  /** What it is called, in English and Estonian. The Estonian was drafted by a model, and the project's owner reviewed it. */
  name: Line;
  /** The tellings it goes through, in order. The last is the one it promises. */
  order: readonly Id[];
}

export const TELLINGS: readonly Telling[] = [
  { id: "mjp01006", level: "mjp01006", title: ["Room for six", "Ruumi kuuele"], promise: THE_HOLE, closings: ROOM_FOR_SIX },
  { id: "mjp01100", level: "mjp01100", title: ["The keyhole", "Lukuauk"], promise: THE_OVEN, closings: THE_KEYHOLE },
  { id: "mjp01007", level: "mjp01007", title: ["A shirtful of fire", "Särgitäis tuld"], promise: THE_FEAST, closings: A_SHIRTFUL_OF_FIRE },
];

export const PATHS: readonly Path[] = [
  { id: "kindness", name: ["Kindness comes back to you", "Heategu tuleb ringiga tagasi"], order: ["mjp01006", "mjp01100", "mjp01007"] },
  { id: "wit", name: ["Wit beats strength", "Nutikus võidab jõu"], order: ["mjp01007", "mjp01006", "mjp01100"] },
  { id: "courage", name: ["Courage to save someone", "Julgus kedagi päästa"], order: ["mjp01100", "mjp01007", "mjp01006"] },
];

/** What a dream is made from: the two lists above, or a test's own. */
export interface Collection {
  tellings: readonly Telling[];
  paths: readonly Path[];
}

export const COLLECTION: Collection = { tellings: TELLINGS, paths: PATHS };

export const tellingOf = (id: Id, { tellings }: Collection = COLLECTION): Telling | null => tellings.find((t) => t.id === id) ?? null;

/**
 * The paths that can be walked, each with only the tellings there are. A telling taken out of the list
 * leaves every order, and takes the path that promises it along.
 */
export function openPaths(collection: Collection = COLLECTION): Path[] {
  const there = (id: Id) => tellingOf(id, collection) !== null;
  return collection.paths.filter((p) => p.order.length > 0 && there(p.order.at(-1)!)).map((p) => ({ ...p, order: p.order.filter(there) }));
}
