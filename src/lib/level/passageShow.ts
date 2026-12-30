// The passages just acted out, one at a time on the screen: when each comes up, how long it stays and
// what puts it by. It keeps its own time, so that nothing it is held for uses that time up.
import type { Id } from "./contract";

/** How long play goes on by itself before the passage of what just happened shows, so that it is seen first, in milliseconds. */
export const PASSAGE_AFTER_MS = 2500;
/** How long a passage stays at least with the next one waiting. */
export const PASSAGE_LEAST_MS = 6000;
/** How long one has shown for it not to come back once put by: it would seem to be said twice. The menu keeps it. */
export const PASSAGE_SEEN_MS = 2500;

/** What passages are held for. */
export interface Held {
  putBy: boolean;
  staged: boolean;
  paused: boolean;
}

export interface PassageShow {
  /** What a step does to those waiting, the one shown first among them. */
  change(next: (waiting: readonly Id[]) => readonly Id[]): void;
  /** Shows one at once, in place of any other shown or waiting: the words of what a staged moment shows now. The moment doesn't put it by. */
  speak(id: Id): void;
  /**
   * `putBy`: a book is read or the ending shows, which it would cover. It shows again after, unless it
   * had its time already. `staged`: so while a moment is staged, but for what that moment itself has
   * spoken. `paused`: the menu is open, and it only waits. What a moment has spoken then goes on at once.
   */
  hold(by: Held): void;
  /** The player has closed the one shown. */
  close(): void;
  /** None shown and none waiting, as in a new playthrough, or on leaving the level. */
  clear(): void;
}

/** `on` hears which passage shows now, or null, and `stays` says how long one takes to read, in milliseconds. */
export function createPassageShow(on: (shown: Id | null) => void, stays: (id: Id) => number): PassageShow {
  let waiting: readonly Id[] = [];
  /** How long the first has shown so far, and since when it has now, while it does. */
  let seen = 0;
  let since: number | null = null;
  let held: Held = { putBy: false, staged: false, paused: false };
  /** The one a moment has spoken, until another takes its place or another moment begins without it on the screen. */
  let spoken: Id | null = null;
  const covered = (by: Held): boolean => by.putBy || (by.staged && waiting[0] !== spoken);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const halt = () => {
    clearTimeout(timer);
    if (since !== null) seen += performance.now() - since;
    since = null;
  };
  const drop = () => {
    waiting = waiting.slice(1);
    seen = 0;
  };
  /** Shows the first, at once or after a while. */
  const go = (atOnce: boolean) => {
    const first = waiting[0];
    if (first === undefined || covered(held) || held.paused) return on(null);
    if (!atOnce) {
      on(null);
      timer = setTimeout(() => go(true), PASSAGE_AFTER_MS);
      return;
    }
    since = performance.now();
    on(first);
    timer = setTimeout(next, Math.max(0, (waiting.length > 1 ? PASSAGE_LEAST_MS : stays(first)) - seen));
  };
  function next() {
    halt();
    drop();
    go(true);
  }

  return {
    change(by) {
      const then = by(waiting);
      if (then.length === waiting.length && then.every((id, i) => id === waiting[i])) return;
      const first = then[0] === waiting[0];
      waiting = then;
      // One whose time hasn't come yet comes when it would have.
      if (first && since === null) return;
      halt();
      if (!first) seen = 0;
      go(first);
    },
    speak(id) {
      halt();
      waiting = [id];
      seen = 0;
      spoken = id;
      if (held.paused) return;
      since = performance.now();
      on(id);
      timer = setTimeout(next, stays(id));
    },
    hold(by) {
      if (by.putBy === held.putBy && by.staged === held.staged && by.paused === held.paused) return;
      if (by.staged && !held.staged && since === null) spoken = null;
      // It goes on over the moment it was spoken in.
      if (since !== null && waiting[0] === spoken && !by.putBy && !by.paused) {
        held = by;
        return;
      }
      halt();
      if (covered(by) && !covered(held) && waiting.length > 0 && seen >= PASSAGE_SEEN_MS) drop();
      const resumes = held.paused && waiting[0] === spoken;
      held = by;
      go(resumes);
    },
    close() {
      if (since !== null) next();
    },
    clear() {
      halt();
      waiting = [];
      seen = 0;
      spoken = null;
      on(null);
    },
  };
}
