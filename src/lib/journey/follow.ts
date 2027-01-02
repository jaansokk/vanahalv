// The dream as the page keeps it: each change is written to the device at once and told on `window`,
// for whatever follows a dream. Nothing here makes a request.

import type { Id } from "../level/contract";
import type { SaveStore } from "../level/saves";
import { endLevel, enterLevel, playAgain, readKept, writeKept, type Changed, type Kept, type Told } from "./dream";
import { TELLINGS } from "./paths";

/** The event each of a dream's steps dispatches on `window`, with a `Told` as its detail. */
export const DREAM_EVENT = "vanahalv:dream";

/** A random name for a dream. `crypto.randomUUID` is missing where the page isn't served securely, as over a local network. */
export const dreamId = (): string => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));

/** Keeps a change and tells what happened. Says what is kept now, and whether the device took it. */
export function commit(store: SaveStore | null, { kept, told }: Changed): { kept: Kept; written: boolean } {
  const written = writeKept(store, kept);
  for (const detail of told) window.dispatchEvent(new CustomEvent<Told>(DREAM_EVENT, { detail }));
  return { kept, written };
}

/** `level` opens in the dream: whether it starts afresh. */
export function levelOpens(store: SaveStore | null, level: Id): boolean {
  const change = enterLevel(readKept(store), level);
  if (change.told.length > 0) commit(store, change);
  return change.afresh;
}

/** `level`, finished in the dream, starts once more on its own page, from its ending. */
export function levelAgain(store: SaveStore | null, level: Id): void {
  const kept = readKept(store);
  const telling = TELLINGS.find((t) => t.level === level && kept.dream?.done.includes(t.id));
  if (!telling) return;
  commit(store, enterLevel(playAgain(kept, telling.id).kept, level));
}

/** `level` has come to its end `ending` in the dream. */
export function levelEnds(store: SaveStore | null, level: Id, ending: Id): void {
  const change = endLevel(readKept(store), level, ending);
  if (change.told.length > 0) commit(store, change);
}
