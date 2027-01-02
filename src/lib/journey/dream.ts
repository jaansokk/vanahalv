// A dream: one of the camp's paths, walked through its tellings one level after another. It is kept on
// the device beside the levels' own saves, so a reload, or the next evening, goes on where it was. It
// keeps the order it began with, whatever a later release adds to the paths. Each change is a pure
// function of what is kept, and says what happened, for whoever follows a dream. Nothing is sent
// anywhere. See ../../../_specs/game-client.md, The camp and its dreams.

import type { Id } from "../level/contract";
import type { SaveStore } from "../level/saves";
import { COLLECTION, openPaths, tellingOf, type Collection, type Path, type Telling } from "./paths";

/** The version of the record, raised whenever its shape changes in a way an older game can't read. */
export const DREAM_VERSION = 1;
/** Where it is kept, under the browser's local storage. */
export const DREAM_KEY = "vanahalv:dream";

export interface Dream {
  /** A random name for this one dream, which says nothing about the player. */
  id: string;
  path: Id;
  /** The tellings it goes through, as they were when it began. */
  order: readonly Id[];
  /** Those whose level has come to its end, in the order they did. */
  done: readonly Id[];
  /**
   * The telling whose level has been opened for this dream: opening it again goes on with the
   * playthrough under way. Any other starts afresh, whatever an earlier dream left in its save.
   */
  begun: Id | null;
  /**
   * The telling whose finished level the player has chosen to play once more, or null. It stands apart
   * from the level the dream is at, which waits where it was left.
   */
  again: Id | null;
  /** Whether the level of `again` has been opened for that, so that opening it once more goes on with it. */
  againBegun: boolean;
  /** The ending each finished telling last came to, by the telling's id. An older game kept none. */
  endings: Readonly<Record<Id, Id>>;
}

/** What the device keeps. */
export interface Kept {
  version: typeof DREAM_VERSION;
  /** The dream under way, or the last one, once it is over. Null before the first and once a player has let one go. */
  dream: Dream | null;
  /** The levels the player has come to the end of in any dream, by the level's own id, so that a placeholder never counts as the level that takes its place. */
  seen: readonly Id[];
}

export const NOTHING: Kept = { version: DREAM_VERSION, dream: null, seen: [] };

/** What happened to a dream, with the path and the place in its order, from 1. */
export type Told =
  | { kind: "dream-began" | "dream-ended" | "dream-left"; dream: string; path: Id }
  | { kind: "level-began" | "level-ended"; dream: string; path: Id; telling: Id; level: Id; place: number };

/** What is kept after a change, and what happened, in order. */
export interface Changed {
  kept: Kept;
  told: readonly Told[];
}

const same = (kept: Kept): Changed => ({ kept, told: [] });

const isIds = (v: unknown): v is Id[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isIdOrNull = (v: unknown): v is Id | null => v === null || typeof v === "string";
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The dream as kept, or null where it can't be read. What an older game didn't keep yet is filled in. */
function dreamFrom(v: unknown): Dream | null {
  if (!isRecord(v)) return null;
  const { id, path, order, done, begun, again } = v;
  if (typeof id !== "string" || typeof path !== "string" || !isIds(order) || !isIds(done) || !isIdOrNull(begun) || !isIdOrNull(again)) return null;
  // It played one once more only when all had been played, under the one name for what is begun.
  const older = typeof v.againBegun !== "boolean";
  const replayed = older && again !== null && begun === again;
  const endings = isRecord(v.endings) ? Object.fromEntries(Object.entries(v.endings).filter((e): e is [Id, Id] => typeof e[1] === "string")) : {};
  return { id, path, order, done, begun: replayed ? null : begun, again, againBegun: older ? replayed : v.againBegun === true, endings };
}

/** What the device keeps, or nothing where it has none, refuses, or holds what this game can't read. */
export function readKept(store: SaveStore | null): Kept {
  try {
    const raw = store?.getItem(DREAM_KEY) ?? null;
    const data: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof data !== "object" || data === null) return NOTHING;
    const { version, dream, seen } = data as Record<string, unknown>;
    if (version !== DREAM_VERSION || !isIds(seen)) return NOTHING;
    return { version, seen, dream: dreamFrom(dream) };
  } catch {
    return NOTHING;
  }
}

/** Keeps it, and says whether the device did. */
export function writeKept(store: SaveStore | null, kept: Kept): boolean {
  if (!store) return false;
  try {
    store.setItem(DREAM_KEY, JSON.stringify(kept));
    return true;
  } catch {
    return false;
  }
}

/** The dream's tellings that there still are, in its order: one taken out since it began is passed over. */
export const walkOf = (dream: Dream, collection: Collection = COLLECTION): Telling[] => dream.order.flatMap((id) => tellingOf(id, collection) ?? []);

/** The telling whose level comes next, or null once all have been played. */
export const nextOf = (dream: Dream, collection: Collection = COLLECTION): Telling | null => walkOf(dream, collection).find((t) => !dream.done.includes(t.id)) ?? null;

/** The telling its path promised: the last of its order. */
export const promisedOf = (dream: Dream, collection: Collection = COLLECTION): Telling | null => walkOf(dream, collection).at(-1) ?? null;

/** The paths worth offering: before the first dream all of them, and after one those that lead to a level the player hasn't finished. */
export const offeredPaths = (kept: Kept, collection: Collection = COLLECTION): Path[] =>
  openPaths(collection).filter((p) => kept.dream === null || p.order.some((id) => !kept.seen.includes(tellingOf(id, collection)!.level)));

/** Begins a dream along `path`, in place of the one before. `id` is its random name. */
export function beginDream(kept: Kept, path: Path, id: string, collection: Collection = COLLECTION): Changed {
  const dream: Dream = { id, path: path.id, order: path.order, done: [], begun: null, again: null, againBegun: false, endings: {} };
  return { kept: { ...kept, dream }, told: [...leaveDream(kept, collection).told, { kind: "dream-began", dream: id, path: path.id }] };
}

/** Lets the dream go, so that the camp offers every path. What has been finished stays known. */
export function leaveDream(kept: Kept, collection: Collection = COLLECTION): Changed {
  const { dream } = kept;
  if (!dream) return same(kept);
  const under = nextOf(dream, collection) !== null;
  return { kept: { ...kept, dream: null }, told: under ? [{ kind: "dream-left", dream: dream.id, path: dream.path }] : [] };
}

/** Chooses `telling`, which has been finished, to be played once more from its start. What the dream is at waits where it was. */
export function playAgain(kept: Kept, telling: Id): Changed {
  const { dream } = kept;
  if (!dream?.done.includes(telling)) return same(kept);
  return same({ ...kept, dream: { ...dream, again: telling, againBegun: false } });
}

/** The ending `telling` last came to in the dream, or null where it hasn't, or an older game didn't keep which. */
export const endingOf = (dream: Dream, telling: Id): Id | null => (dream.done.includes(telling) ? (dream.endings[telling] ?? null) : null);

/** The telling being played once more, or null. */
const againOf = (dream: Dream, collection: Collection): Telling | null => (dream.again === null ? null : tellingOf(dream.again, collection));

const levelTold = (kind: "level-began" | "level-ended", dream: Dream, { id, level }: Telling): Told => ({ kind, dream: dream.id, path: dream.path, telling: id, level, place: dream.order.indexOf(id) + 1 });

/**
 * `level` opens in the dream. `afresh` says that it starts from its beginning: the first time it is
 * opened for this dream, or to be played once more. A reload goes on with it, and so does a level the
 * dream isn't at, as one the browser's Back leads to: that shows what its save holds.
 */
export function enterLevel(kept: Kept, level: Id, collection: Collection = COLLECTION): Changed & { afresh: boolean } {
  const { dream } = kept;
  if (!dream) return { ...same(kept), afresh: false };
  const again = againOf(dream, collection);
  if (again?.level === level && !dream.againBegun) return { kept: { ...kept, dream: { ...dream, againBegun: true } }, told: [levelTold("level-began", dream, again)], afresh: true };
  const at = nextOf(dream, collection);
  if (at?.level !== level || dream.begun === at.id) return { ...same(kept), afresh: false };
  return { kept: { ...kept, dream: { ...dream, begun: at.id } }, told: [levelTold("level-began", dream, at)], afresh: true };
}

/**
 * `level` has come to its end `ending`. Only the one the dream is at counts, or the one played once
 * more, once it has been opened, and each only once.
 */
export function endLevel(kept: Kept, level: Id, ending: Id, collection: Collection = COLLECTION): Changed {
  const { dream } = kept;
  if (!dream) return same(kept);
  const again = againOf(dream, collection);
  if (again?.level === level && dream.againBegun) {
    return { kept: { ...kept, dream: { ...dream, again: null, againBegun: false, endings: { ...dream.endings, [again.id]: ending } } }, told: [levelTold("level-ended", dream, again)] };
  }
  const at = nextOf(dream, collection);
  if (at?.level !== level || dream.begun !== at.id) return same(kept);
  const next: Dream = { ...dream, begun: null, done: [...dream.done, at.id], endings: { ...dream.endings, [at.id]: ending } };
  const seen = kept.seen.includes(level) ? kept.seen : [...kept.seen, level];
  const over = nextOf(next, collection) === null;
  return {
    kept: { ...kept, dream: next, seen },
    told: [levelTold("level-ended", dream, at), ...(over ? [{ kind: "dream-ended" as const, dream: dream.id, path: dream.path }] : [])],
  };
}
