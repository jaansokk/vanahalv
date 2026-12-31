// What the device keeps for analytics: the player's answer, and the events not sent yet. Each page
// load has a queue of its own, so two tabs never write over each other's, and the next page load
// takes over what an earlier one left. Pure but for the storage it is given.

import type { GameEvent } from "./events";

/** The parts of `Storage` it uses. */
export type KeptStore = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export type Answer = "yes" | "no";

/** Raised when more is kept than the question says, so that everybody is asked anew. */
export const ASKED_VERSION = 1;
export const ANSWER_KEY = "vanahalv:analytics";
export const QUEUE_KEY = "vanahalv:analytics-events:";
/** Sessions whose events are to be deleted, until the service has heard. */
export const FORGET_KEY = "vanahalv:analytics-forget";
/** At most this many events wait, and for this long. */
export const MOST_WAITING = 2000;
export const WAITS_MS = 7 * 86_400_000;

/** Runs `use`, or gives `otherwise` where the storage refuses, as in some private windows. */
function tried<T>(use: () => T, otherwise: T): T {
  try {
    return use();
  } catch {
    return otherwise;
  }
}

export const readAnswer = (store: KeptStore | null): Answer | null =>
  tried(() => {
    const kept = JSON.parse(store?.getItem(ANSWER_KEY) ?? "null") as { version?: unknown; answer?: unknown } | null;
    return kept?.version === ASKED_VERSION && (kept.answer === "yes" || kept.answer === "no") ? kept.answer : null;
  }, null);

export const keepAnswer = (store: KeptStore | null, answer: Answer): boolean =>
  tried(() => {
    store?.setItem(ANSWER_KEY, JSON.stringify({ version: ASKED_VERSION, answer }));
    return store !== null;
  }, false);

const queues = (store: KeptStore): string[] => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k): k is string => k?.startsWith(QUEUE_KEY) === true);

/** Keeps a page load's queue, or none of it once it is empty. */
export const keepQueue = (store: KeptStore | null, page: string, events: readonly GameEvent[]): void =>
  tried(() => {
    if (events.length === 0) store?.removeItem(QUEUE_KEY + page);
    else store?.setItem(QUEUE_KEY + page, JSON.stringify(events));
  }, undefined);

/** What earlier page loads left to send, which is then this one's to keep. */
export const takeQueues = (store: KeptStore | null): GameEvent[] =>
  tried(() => {
    if (!store) return [];
    const keys = queues(store);
    const events = keys.flatMap((k) => tried(() => JSON.parse(store.getItem(k) ?? "[]") as GameEvent[], []));
    for (const k of keys) store.removeItem(k);
    return Array.isArray(events) ? events.filter((e) => typeof e?.id === "string" && typeof e.time === "string") : [];
  }, []);

export const dropQueues = (store: KeptStore | null): void =>
  tried(() => {
    if (store) for (const k of queues(store)) store.removeItem(k);
  }, undefined);

export const readForget = (store: KeptStore | null): string[] =>
  tried(() => {
    const kept: unknown = JSON.parse(store?.getItem(FORGET_KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((x): x is string => typeof x === "string") : [];
  }, []);

export const keepForget = (store: KeptStore | null, sessions: readonly string[]): void =>
  tried(() => {
    if (sessions.length === 0) store?.removeItem(FORGET_KEY);
    else store?.setItem(FORGET_KEY, JSON.stringify([...new Set(sessions)]));
  }, undefined);

/** `events` without those that waited too long, and with no more than may wait: frame samples go first, then the oldest. Says how many went. */
export function bounded(events: readonly GameEvent[], now: number): { events: GameEvent[]; lost: number } {
  let kept = events.filter((e) => now - Date.parse(e.time) <= WAITS_MS);
  let over = kept.length - MOST_WAITING;
  if (over > 0) {
    kept = kept.filter((e) => e.event !== "frames" || over-- <= 0);
    if (kept.length > MOST_WAITING) kept = kept.slice(kept.length - MOST_WAITING);
  }
  return { events: kept, lost: events.length - kept.length };
}
