// Records what happens in play and sends it, for a player who said yes. Nothing is recorded, kept or
// sent before that, nor after a no. Play never waits for it: `tell` writes to a list and returns, one
// request goes at a time, and whatever fails is tried again later or let go. It throws nothing.
// The page's own recorder, with its storage and clock, is ../../analytics.ts.

import type { Told } from "../journey/dream";
import type { Id } from "../level/contract";
import type { Lifecycle } from "../level/lifecycle";
import { dreamData, tellTransition, type Device, type EventName, type GameEvent, type PageFacts, type Tell } from "./events";
import { bounded, dropQueues, keepAnswer, keepForget, keepQueue, readAnswer, readForget, takeQueues, type Answer, type KeptStore } from "./kept";

export const VERSION = 1;
export const EVENTS_A_BATCH = 100;
/** Under the service's 64 KiB, and the browser's own bound on what a closing page may send. */
export const MOST_BYTES = 60_000;
export const EVERY_MS = 30_000;
const GIVES_UP_MS = 30_000;
const FIRST_WAIT_MS = 1000;
const LONGEST_WAIT_MS = 300_000;
/** What is recorded is written to the device this long after, so that several at once are written once. */
const KEEPS_AFTER_MS = 1000;

export interface Around {
  store: KeptStore | null;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Where the service is, such as `/api/analytics`. */
  url: string;
  /** The game's release. */
  build: string;
  /** Milliseconds since the page loaded, and the device's own time. */
  at: () => number;
  now: () => number;
  randomId: () => string;
  /** From 0 to 1, to spread out what is tried again. */
  random: () => number;
  device: () => Promise<Device>;
}

export interface Recorder {
  readonly answer: Answer | null;
  /** The ID that what is recorded now is stored under: the dream's, or the page load's outside one. Null before a yes. */
  readonly session: string | null;
  /** Whether the service takes events: null until it has answered, as while offline. */
  readonly taken: boolean | null;
  /** The page is up, in `level` or at the camp, and `dream` says which dream is under way. */
  open(facts: PageFacts, level: { id: Id; revision: number } | null, dream: () => string | null): void;
  /** Which level is loading, for what a dream tells before the page is up. */
  at(level: { id: Id; revision: number } | null): void;
  /** The player's answer: a yes starts it, and a no deletes what this dream has sent. */
  say(answer: Answer): void;
  /** Takes over an answer given on another page or tab. */
  refresh(): void;
  tell: Tell;
  /** What Elli could do now, told once for each thing. */
  offered(act: string): void;
  /** A step of the dream. */
  dream(told: Told): void;
  /** Tells what a playthrough goes through. Returns a function that stops it. */
  follow(life: Lifecycle): () => void;
  /** Sends what waits. `closing` is the page's last chance. */
  send(closing?: boolean): Promise<void>;
  /** Tells `listener` when the answer or the service changes. */
  subscribe(listener: () => void): () => void;
}

export function createRecorder(around: Around): Recorder {
  const { store } = around;
  let answer = readAnswer(store);
  let taken: boolean | null = null;
  let page = around.randomId();
  let n = 0;
  let lost = 0;
  let facts: PageFacts | null = null;
  let pageTold: string | null = null;
  let level: { id: Id; revision: number } | null = null;
  let dreamNow: () => string | null = () => null;
  let waiting: GameEvent[] = [];
  let sending: AbortController | null = null;
  let most = EVENTS_A_BATCH;
  let wait = 0;
  let notBefore = 0;
  const seen = new Set<string>();
  const followed = new Map<Lifecycle, number>();
  const listeners = new Set<() => void>();
  const recording = () => answer === "yes" && taken !== false;
  const changed = () => listeners.forEach((l) => l());
  let keeping: ReturnType<typeof setTimeout> | null = null;
  const keep = () => {
    if (keeping !== null) clearTimeout(keeping);
    keeping = null;
    keepQueue(store, page, waiting);
  };

  const record = (event: EventName, data: unknown, dream: string | null, where = level) => {
    if (!recording()) return;
    // As JSON has it, without what is undefined.
    waiting.push({ id: around.randomId(), dream, page, n: n++, at: Math.max(0, Math.round(around.at())), time: new Date(around.now()).toISOString(), build: around.build, level: where?.id ?? null, revision: where?.revision ?? null, event, data });
    const fits = bounded(waiting, around.now());
    waiting = fits.events;
    lost += fits.lost;
    keeping ??= setTimeout(keep, KEEPS_AFTER_MS);
  };
  const tell: Tell = (event, data) => record(event, data, dreamNow());

  const tellPage = () => {
    if (!facts || !recording() || pageTold === page) return;
    pageTold = page;
    const [about, mine, dream, where] = [facts, page, dreamNow(), level];
    void around.device().then((device) => {
      if (page === mine) record("page", { ...about, ...device }, dream, where);
    });
  };

  /** What `life` has gone through and nobody has been told: as it was where play hasn't gone on since it began, or else where it stands. */
  const catchUp = (life: Lifecycle) => {
    const told = followed.get(life) ?? 0;
    followed.set(life, life.log.length);
    const missed = life.log.slice(told);
    if (missed.length === 0) return;
    if (told === 0 && missed.some((t) => t.kind !== "begin" && t.kind !== "hold" && t.kind !== "release")) {
      const where = [...life.log].reverse().find((t) => "checkpoint" in t);
      if (!where || !("checkpoint" in where) || life.watch.ended) return;
      tell("begin", { how: "joined", checkpoint: where.checkpoint, objective: life.watch.objective, ending: null });
      for (const why of life.watch.held) tell("hold", { why });
      return;
    }
    for (const t of missed) tellTransition(tell, t);
  };

  const start = () => {
    waiting = [...takeQueues(store), ...waiting];
    tellPage();
    for (const life of followed.keys()) catchUp(life);
    void send();
  };

  const stop = () => {
    sending?.abort();
    sending = null;
    waiting = [];
    keep();
    dropQueues(store);
    // Another page load to the service, should the player say yes again.
    page = around.randomId();
    n = lost = 0;
    seen.clear();
    for (const life of followed.keys()) followed.set(life, 0);
  };

  const forget = async () => {
    for (const session of readForget(store)) {
      try {
        const reply = await around.fetch(`${around.url}/sessions/${session}`, { method: "DELETE" });
        if (!reply.ok) return;
        keepForget(store, readForget(store).filter((s) => s !== session));
      } catch {
        return;
      }
    }
  };

  /** As many of the oldest as one request takes. */
  const batch = (): GameEvent[] => {
    const chosen: GameEvent[] = [];
    let bytes = 0;
    for (const e of waiting.slice(0, most)) {
      // Names are plain letters, so characters are bytes.
      bytes += JSON.stringify(e).length + 1;
      if (chosen.length > 0 && bytes > MOST_BYTES) break;
      chosen.push(e);
    }
    return chosen;
  };

  const later = (asked: string | null) => {
    wait = Math.min(LONGEST_WAIT_MS, Math.max(FIRST_WAIT_MS, wait * 2));
    const seconds = Number(asked);
    notBefore = around.now() + Math.max(wait * (0.5 + around.random()), Number.isFinite(seconds) ? seconds * 1000 : 0);
  };

  const send = async (closing = false): Promise<void> => {
    if (!recording()) return;
    if (taken === null && !closing) return ask();
    if (!closing && (sending || around.now() < notBefore)) return;
    if (lost > 0) {
      const count = lost;
      lost = 0;
      tell("lost", { count });
    }
    const events = batch();
    if (events.length === 0) return;
    keep();
    const mine = new AbortController();
    if (!closing) sending = mine;
    const timer = setTimeout(() => mine.abort(), GIVES_UP_MS);
    let status = 0;
    let asked: string | null = null;
    try {
      const reply = await around.fetch(`${around.url}/events`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: VERSION, events }), keepalive: closing, signal: mine.signal });
      status = reply.status;
      asked = reply.headers.get("Retry-After");
    } catch {
      // Offline, given up or stopped: tried again later.
    } finally {
      clearTimeout(timer);
      if (sending === mine) sending = null;
    }
    // The player said no meanwhile.
    if (mine.signal.aborted && !waiting.includes(events[0]!)) return;
    if (status === 404 || status === 410) {
      taken = false;
      stop();
      changed();
      return;
    }
    if (status === 413 && events.length > 1) {
      most = Math.ceil(events.length / 2);
      return;
    }
    if (status === 0 || status === 408 || status === 429 || status >= 500) return later(asked);
    // Taken, or refused for good: either way it isn't sent again.
    const sent = new Set(events.map((e) => e.id));
    waiting = waiting.filter((e) => !sent.has(e.id));
    keep();
    if (status !== 200) {
      lost += events.length;
      return later(asked);
    }
    wait = notBefore = 0;
    if (!closing && waiting.length > 0) await send();
  };

  /** Asks the service whether it takes events. Offline it is asked again as something is sent, and what is recorded waits. */
  const askOnce = async () => {
    try {
      const reply = await around.fetch(around.url);
      if (reply.status >= 500 || reply.status === 429) return;
      taken = reply.ok && ((await reply.json()) as { on?: unknown }).on === true;
    } catch (error) {
      // A page that isn't JSON is no service of ours.
      if (!(error instanceof SyntaxError)) return;
      taken = false;
    }
    if (!taken) {
      waiting = [];
      dropQueues(store);
    }
    changed();
    if (!taken) return;
    void forget();
    void send();
  };
  let asking: Promise<void> | null = null;
  const ask = (): Promise<void> => (asking ??= askOnce().finally(() => (asking = null)));
  if (answer === "yes") waiting = takeQueues(store);
  void ask();

  return {
    get answer() {
      return answer;
    },
    get session() {
      return recording() ? (dreamNow() ?? page) : null;
    },
    get taken() {
      return taken;
    },
    open(about, where, dream) {
      facts = about;
      level = where;
      dreamNow = dream;
      tellPage();
    },
    at(where) {
      level = where;
    },
    refresh() {
      const now = readAnswer(store);
      if (now === null || now === answer) return;
      answer = now;
      if (now === "yes") start();
      else stop();
      changed();
    },
    say(said) {
      if (said === answer) return;
      const [was, dream] = [answer, dreamNow()];
      const mine = page;
      answer = said;
      keepAnswer(store, said);
      if (said === "yes") start();
      else {
        stop();
        if (was === "yes") {
          keepForget(store, [...readForget(store), mine, ...(dream ? [dream] : [])]);
          void forget();
        }
      }
      changed();
    },
    tell,
    offered(act) {
      if (!recording() || seen.has(act)) return;
      seen.add(act);
      tell("offered", { act });
    },
    dream(told) {
      record(told.kind, dreamData(told), told.dream);
    },
    follow(life) {
      if (!followed.has(life)) followed.set(life, 0);
      if (recording()) catchUp(life);
      const stopIt = life.subscribe((t) => {
        if (!recording()) return;
        followed.set(life, life.log.length);
        tellTransition(tell, t);
      });
      return stopIt;
    },
    send,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
