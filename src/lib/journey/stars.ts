// What the camp shows of a dream, worked out from what is kept: which screen it is, and its stars. Pure,
// so it can be tested without a sky.

import type { Id } from "../level/contract";
import type { Line } from "../level/scenes";
import { nextOf, offeredPaths, promisedOf, walkOf, type Dream, type Kept } from "./dream";
import { COLLECTION, type Collection, type Path, type Telling } from "./paths";

/** A telling as a star: played, the next one, further ahead, the promised one, or the promised one once it is reached. */
export interface Star {
  id: Id;
  kind: "done" | "next" | "ahead" | "promised" | "reached";
  /** The level's title once it has been played, the path's name at the promised one before that, or null. */
  name: Line | null;
}

export function starsOf(dream: Dream, collection: Collection = COLLECTION): Star[] {
  const next = nextOf(dream, collection);
  const last = promisedOf(dream, collection);
  const path = collection.paths.find((p) => p.id === dream.path)?.name ?? null;
  return walkOf(dream, collection).map((t) => {
    const done = dream.done.includes(t.id);
    if (t === last) return { id: t.id, kind: done ? "reached" : "promised", name: done ? t.title : path };
    return { id: t.id, kind: done ? "done" : t === next ? "next" : "ahead", name: done ? t.title : null };
  });
}

/** What the camp shows. */
export type Camp =
  /** No dream is under way: the paths to choose from. */
  | { show: "paths"; paths: Path[] }
  /** A path has been picked and nothing played yet: what it promises. */
  | { show: "promise"; dream: Dream; promised: Telling; next: Telling }
  /** Between two levels, or with one left unfinished. */
  | { show: "between"; dream: Dream; next: Telling; unfinished: boolean; last: boolean }
  /** The dream is over: what can be played once more, and the paths that lead to something new. */
  | { show: "over"; dream: Dream; played: Telling[]; paths: Path[] };

export function campOf(kept: Kept, collection: Collection = COLLECTION): Camp {
  const { dream } = kept;
  const promised = dream && promisedOf(dream, collection);
  if (!dream || !promised) return { show: "paths", paths: offeredPaths({ ...kept, dream: null }, collection) };
  const next = nextOf(dream, collection);
  if (!next) return { show: "over", dream, played: walkOf(dream, collection), paths: offeredPaths(kept, collection) };
  if (dream.done.length === 0 && dream.begun === null) return { show: "promise", dream, promised, next };
  return { show: "between", dream, next, unfinished: dream.begun === next.id, last: next === promised };
}
