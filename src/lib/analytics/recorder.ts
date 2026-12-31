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
  /** The queue this page load keeps on the device. It is never sent. */
  const queue = around.randomId();
  let page = around.randomId();
  /** When `page` began, which is another time than the page load's once the ID has changed. */
  let since = 0;
  /** The last dream that `page` told of. */
  let dreamt: string | null = null;
  let n = 0;
  let lost = 0;
  let facts: PageFacts | null = null;
  let pageTold: string | null = null;
  let level: { id: Id; revision: number } | null = null;
  let dreamNow: () => string | null = () => null;
  let waiting: GameEvent[] = [];
  /** The requests under way, and the events in them. */
  const requests = new Set<AbortController>();
  const underWay = new Set<string>();
  /** The sessions to delete that this page knows of, also where the device can't keep them, and those the service has deleted. */
  const withdrawn = new Set<string>();
  const deleted = new Set<string>();
  let most = EVENTS_A_BATCH;
  let wait = 0;
  let notBefore = 0;
  /** Whether the device still has to keep the answer. */
  let unkept = false;
  const seen = new Set<string>();
  const followed = new Map<Lifecycle, number>();
  const listeners = new Set<() => void>();
  const recording = () => answer === "yes" && taken !== false;
  const changed = () => listeners.forEach((l) => l());
  let keeping: ReturnType<typeof setTimeout> | null = null;
  const keep = () => {
    if (keeping !== null) clearTimeout(keeping);
    keeping = null;
    keepQueue(store, queue, waiting);
  };

  /** From now on the service is told of another page load, which nothing links to the one before. */
  const turnPage = () => {
    page = around.randomId();
    since = around.at();
    dreamt = null;
    n = 0;
    seen.clear();
  };

  const record = (event: EventName, data: unknown, dream: string | null, where = level) => {
    if (!recording()) return;
    // A page load at the camp can see one dream left and another begun.
    if (dream !== null && dreamt !== null && dream !== dreamt) {
      turnPage();
      dreamt = dream;
      tellPage(dream);
    }
    dreamt = dream ?? dreamt;
    // As JSON has it, without what is undefined.
    waiting.push({ id: around.randomId(), dream, page, n: n++, at: Math.max(0, Math.round(around.at() - since)), time: new Date(around.now()).toISOString(), build: around.build, level: where?.id ?? null, revision: where?.revision ?? null, event, data });
    const fits = bounded(waiting, around.now());
    waiting = fits.events;
    lost += fits.lost;
    keeping ??= setTimeout(keep, KEEPS_AFTER_MS);
  };
  const tell: Tell = (event, data) => record(event, data, dreamNow());

  const tellPage = (dream = dreamNow()) => {
    if (!facts || !recording() || pageTold === page) return;
    pageTold = page;
    const [about, mine, where] = [facts, page, level];
    void around.device().then((device) => {
      if (page === mine) record("page", { ...about, ...device }, dream, where);
    });
  };

  /**
   * What `life` has gone through and nobody has been told. Where nothing has been played since it
   * began, it is told as it began, and otherwise as joined where it stands. Either way only what holds
   * play now is told, and nothing of what came before.
   */
  const catchUp = (life: Lifecycle) => {
    const told = followed.get(life) ?? 0;
    followed.set(life, life.log.length);
    const missed = life.log.slice(told);
    if (missed.length === 0) return;
    // Only its listener was gone for a moment, as when React runs an effect twice.
    if (told > 0) return missed.forEach((t) => tellTransition(tell, t));
    const latest = [...life.log].reverse();
    const last = latest.find((t) => t.kind !== "hold" && t.kind !== "release");
    if (last?.kind === "begin" && life.watch.active === 0) tellTransition(tell, last);
    else {
      const where = latest.find((t) => "checkpoint" in t);
      if (!where || !("checkpoint" in where) || life.watch.ended) return;
      tell("begin", { how: "joined", checkpoint: where.checkpoint, objective: life.watch.objective, ending: null });
    }
    for (const why of life.watch.held) tell("hold", { why });
  };

  const takeOver = () => {
    const taken = takeQueues(store, queue, waiting, around.now());
    waiting = taken.events;
    lost += taken.lost;
  };

  const start = () => {
    takeOver();
    tellPage();
    for (const life of followed.keys()) catchUp(life);
    void send();
  };

  const stop = () => {
    for (const request of requests) request.abort();
    waiting = [];
    lost = 0;
    keep();
    dropQueues(store);
    // Another page load to the service, should the player say yes again.
    turnPage();
    for (const life of followed.keys()) followed.set(life, 0);
  };

  /** Stops, and has what this page and its dream have sent deleted. */
  const withdraw = () => {
    // The page loads first: the service then refuses what is still on its way from them, and the dream goes whole.
    const dream = dreamNow();
    const sessions = [...new Set([page, ...waiting.map((e) => e.page), ...(dream ? [dream] : [])])];
    stop();
    for (const session of sessions) {
      deleted.delete(session);
      withdrawn.add(session);
    }
    keepForget(store, [...readForget(store), ...sessions]);
    void forget();
  };

  const toForget = () => [...new Set([...readForget(store), ...withdrawn])].filter((session) => !deleted.has(session));

  /** Asks for the deletions that are still due. What fails is asked again with the next round, or on the next page load. */
  const forgetOnce = async () => {
    for (let session = toForget()[0]; session !== undefined; session = toForget()[0]) {
      const reply = await request(`/sessions/${session}`, { method: "DELETE", keepalive: true });
      // An ID that the service can't read is none of its sessions.
      if (!reply?.ok && reply?.status !== 422) return;
      deleted.add(session);
      withdrawn.delete(session);
      keepForget(store, readForget(store).filter((s) => s !== session));
    }
  };
  let forgetting: Promise<void> | null = null;
  const forget = (): Promise<void> => (forgetting ??= forgetOnce().finally(() => (forgetting = null)));

  /** One request, given up after a while. Null where nothing answered. */
  const request = async (path: string, init: RequestInit = {}, mine = new AbortController()): Promise<Response | null> => {
    const timer = setTimeout(() => mine.abort(), GIVES_UP_MS);
    try {
      return await around.fetch(around.url + path, { ...init, signal: mine.signal });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  /** As many of the oldest as one request takes. */
  const batch = (): GameEvent[] => {
    const chosen: GameEvent[] = [];
    let bytes = 0;
    for (const e of waiting.filter((e) => !underWay.has(e.id)).slice(0, most)) {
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
    if (unkept) unkept = answer !== null && !keepAnswer(store, answer);
    if (toForget().length > 0) {
      const asked = forget();
      // What a new yes brought waits until the old is gone, which would take it along.
      if (closing) return keep();
      await asked;
      if (toForget().length > 0) return;
    }
    if (!recording()) return;
    if (taken === null && !closing) return ask();
    if (!closing && (underWay.size > 0 || around.now() < notBefore)) return;
    const fits = bounded(waiting, around.now());
    waiting = fits.events;
    lost += fits.lost;
    if (lost > 0) {
      const count = lost;
      lost = 0;
      tell("lost", { count });
    }
    keep();
    // A page that closes sends what isn't on its way already.
    const events = batch();
    if (events.length === 0) return;
    const mine = new AbortController();
    requests.add(mine);
    for (const e of events) underWay.add(e.id);
    // Kept alive, since the page may close at any time. One request is under the browser's bound on that.
    const reply = await request("/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: VERSION, events }), keepalive: true }, mine);
    requests.delete(mine);
    for (const e of events) underWay.delete(e.id);
    // The player said no meanwhile.
    if (mine.signal.aborted && !waiting.includes(events[0]!)) return;
    const status = reply?.status ?? 0;
    const asked = reply?.headers.get("Retry-After") ?? null;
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
  /** Sends at a checkpoint or an ending, once everything that comes with it has been told. */
  const sendSoon = () => queueMicrotask(() => void send());

  /** Asks the service whether it takes events. Offline it is asked again as something is sent, and what is recorded waits. */
  const askOnce = async () => {
    const reply = await request("");
    if (!reply || reply.status >= 500 || reply.status === 429) return;
    // A page that isn't JSON is no service of ours.
    const said = reply.ok ? await reply.json().catch(() => null) : null;
    taken = (said as { on?: unknown } | null)?.on === true;
    if (!taken) {
      waiting = [];
      dropQueues(store);
    }
    changed();
    if (taken) void send();
  };
  let asking: Promise<void> | null = null;
  const ask = (): Promise<void> => (asking ??= askOnce().finally(() => (asking = null)));
  if (answer === "yes") takeOver();
  void ask();
  // Also where no more is taken in, what was sent before can be deleted.
  void forget();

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
      // What the device keeps is no newer than an answer it couldn't keep.
      const now = unkept ? null : readAnswer(store);
      if (now === null || now === answer) return;
      const was = answer;
      answer = now;
      if (now === "yes") start();
      else if (was === "yes") withdraw();
      changed();
    },
    say(said) {
      if (said === answer) return;
      const was = answer;
      answer = said;
      unkept = !keepAnswer(store, said);
      if (said === "yes") start();
      else if (was === "yes") withdraw();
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
      if (told.kind.endsWith("ended") || told.kind === "dream-left") sendSoon();
    },
    follow(life) {
      if (!followed.has(life)) followed.set(life, 0);
      if (recording()) catchUp(life);
      const stopIt = life.subscribe((t) => {
        if (!recording()) return;
        followed.set(life, life.log.length);
        tellTransition(tell, t);
        if (t.kind === "checkpoint" || t.kind === "ended") sendSoon();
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
