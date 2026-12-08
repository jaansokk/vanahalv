// How a quest ended, and the walk it took, for the ending screen. Pure, so it can be tested.
//
// The service ends a quest on the first tale that fits the goal, or when the player has used their
// last jump, and a match on that jump counts as reaching the goal. It says how it ended in words
// only, so the client reads which ending it was from the final scene's meter and the jump count.

import type { SceneSpec } from "./sceneSpec";

/** Reaching the goal, running out of jumps, or any other end, such as leaving the quest. */
export type Ending = "goal" | "out_of_jumps" | "ended";

export interface Jumps {
  /** Jumps taken so far: the final scene's index. */
  used: number;
  cap: number;
}

/** One tale of the walk, as the recap lists it. */
export interface Visit {
  index: number;
  place: string;
  archiveRef: string;
}

/**
 * Which ending the service chose. A tale that fits the goal is at distance zero on the meter, which
 * the service sends from the second scene on, and it is checked first, as the service checks it.
 */
export function endingOf(distance: number | null | undefined, jumps: Jumps | null): Ending {
  if (distance === 0) return "goal";
  if (jumps && jumps.used >= jumps.cap) return "out_of_jumps";
  return "ended";
}

/**
 * Adds the scene at `index` to the walk. A scene seen again, after a pick, replaces its own entry,
 * and a walk that starts over at an earlier index drops what came after it.
 */
export function recordVisit(walk: readonly Visit[], index: number, spec: SceneSpec): Visit[] {
  const visit = { index, place: spec.episode.place_en, archiveRef: spec.episode.archive_ref };
  return [...walk.filter((v) => v.index < index), visit];
}
