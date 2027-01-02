// What is recorded of play, when and how it is sent. The service, the storage and the clock are stand-ins.
import { describe, expect, it, vi } from "vitest";
import { createLifecycle } from "../level/lifecycle";
import { browserOf, deviceOf, modelOf, systemOf } from "./device";
import type { FrameSample, GameEvent } from "./events";
import { createFrameSampler, LATER_MS } from "./frames";
import { ANSWER_KEY, bounded, keepAnswer, keepPutOff, MOST_WAITING, QUEUE_KEY, readAnswer, readPutOff, type KeptStore } from "./kept";
import { createRecorder, type Around } from "./recorder";

function memory(from?: Map<string, string>): KeptStore & { all: Map<string, string>; full: boolean } {
  const all = new Map(from);
  return {
    all,
    full: false,
    get length() {
      return all.size;
    },
    key: (i) => [...all.keys()][i] ?? null,
    getItem: (k) => all.get(k) ?? null,
    setItem(k, v) {
      if (this.full) throw new DOMException("full", "QuotaExceededError");
      all.set(k, v);
    },
    removeItem: (k) => void all.delete(k),
  };
}

type Call = { method: string; url: string; events: GameEvent[] };
/** A service that answers each batch with the next of `answers`, then 200. */
function service(answers: (number | "offline")[] = [], on: number | "offline" = 200) {
  const calls: Call[] = [];
  let status = on;
  let deletes: number | "offline" = 200;
  const fetch: Around["fetch"] = async (url, init) => {
    const method = init?.method ?? "GET";
    const events = method === "POST" ? (JSON.parse(String(init!.body)) as { events: GameEvent[] }).events : [];
    calls.push({ method, url, events });
    const answer = method === "GET" ? status : method === "POST" ? (answers.shift() ?? 200) : deletes;
    if (answer === "offline") throw new TypeError("offline");
    return new Response(JSON.stringify(method === "GET" ? { on: true } : { results: [] }), { status: answer });
  };
  return { fetch, calls, sent: () => calls.flatMap((c) => c.events), turn: (to: number | "offline") => (status = to), turnDeletes: (to: number | "offline") => (deletes = to) };
}
const deletions = (calls: Call[]) => calls.filter((c) => c.method === "DELETE").map((c) => c.url.split("/").at(-1));
const posts = (calls: Call[]) => calls.filter((c) => c.method === "POST");
const queued = (store: ReturnType<typeof memory>) => [...store.all].filter(([k]) => k.startsWith(QUEUE_KEY)).flatMap(([, v]) => JSON.parse(v) as GameEvent[]);

const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

function setUp(given: Partial<Around> & { answers?: (number | "offline")[]; on?: number | "offline" } = {}) {
  const store = given.store === undefined ? memory() : (given.store as ReturnType<typeof memory>);
  const to = service(given.answers, given.on);
  const clock = { at: 0, now: Date.parse("2026-12-31T12:00:00Z") };
  let ids = 0;
  const around: Around = {
    store,
    fetch: to.fetch,
    url: "/api/analytics",
    build: "dev",
    at: () => clock.at,
    now: () => clock.now + clock.at,
    randomId: () => `id-${ids++}-${given.build ?? ""}`,
    random: () => 0.5,
    device: () => deviceOf({ userAgent: "Mozilla/5.0 (iPhone)" }, { width: 393, height: 852 }, 3),
    ...given,
  };
  around.fetch = to.fetch;
  around.store = store;
  const recorder = createRecorder(around);
  return { recorder, store, clock, ...to };
}
const CAMP = { screen: "camp", touch: true, language: "et" } as const;
const names = (events: GameEvent[]) => events.map((e) => e.event);

describe("before a yes, and after a no", () => {
  it("records, keeps and sends nothing until the player says yes", async () => {
    const { recorder, store, calls } = setUp();
    recorder.open(CAMP, null, () => null);
    recorder.tell("acted", { act: "knock" });
    await settle();
    await recorder.send(true);
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
    expect(store.all.size).toBe(0);
  });

  it("begins with the page once the player has said yes, and keeps the answer", async () => {
    const { recorder, store, sent } = setUp();
    recorder.open(CAMP, null, () => null);
    await settle();
    recorder.say("yes");
    await settle();
    await recorder.send();
    expect(names(sent())).toEqual(["page"]);
    expect(sent()[0]!.data).toEqual({ ...CAMP, system: "ios", browser: "other", model: null, width: 393, height: 852, ratio: 300 });
    expect(readAnswer(store)).toBe("yes");
  });

  it("stops at a no, lets go of what waits, and has this dream's events deleted", async () => {
    const { recorder, store, calls } = setUp();
    recorder.open(CAMP, null, () => "a-dream");
    await settle();
    expect(recorder.session).toBeNull();
    recorder.say("yes");
    expect(recorder.session).toBe("a-dream");
    recorder.tell("acted", { act: "knock" });
    recorder.say("no");
    recorder.tell("acted", { act: "knock" });
    await settle();
    await recorder.send(true);
    expect([...store.all.keys()]).toEqual([ANSWER_KEY]);
    const last = calls.filter((c) => c.method === "DELETE").map((c) => c.url);
    expect(last).toHaveLength(2);
    expect(last).toContain("/api/analytics/sessions/a-dream");
    expect(calls.at(-1)!.method).toBe("DELETE");
  });

  it("follows an answer given in another tab", async () => {
    const { recorder, store, sent } = setUp();
    recorder.open(CAMP, null, () => null);
    await settle();
    keepAnswer(store, "yes");
    recorder.refresh();
    await settle();
    await recorder.send();
    expect(names(sent())).toEqual(["page"]);
    keepAnswer(store, "no");
    recorder.tell("acted", { act: "knock" });
    recorder.refresh();
    recorder.tell("acted", { act: "knock" });
    await settle();
    await recorder.send(true);
    expect(names(sent())).toEqual(["page"]);
    expect([...store.all.keys()]).toEqual([ANSWER_KEY]);
  });

  it("doesn't go back to an old yes where the device can't keep the no", async () => {
    const { recorder, store } = setUp();
    recorder.say("yes");
    await settle();
    store.full = true;
    recorder.say("no");
    recorder.refresh();
    expect(recorder.answer).toBe("no");
    // The next page asks again, rather than taking the yes.
    expect(readAnswer(store)).toBeNull();
    store.full = false;
    await recorder.send();
    expect(readAnswer(store)).toBe("no");
  });

  it("has everything deleted where the device keeps nothing at all", async () => {
    const { recorder, calls } = setUp({ store: null });
    recorder.open(CAMP, null, () => "a-dream");
    recorder.say("yes");
    await settle();
    recorder.say("no");
    await settle();
    expect(deletions(calls)).toHaveLength(2);
    expect(deletions(calls)).toContain("a-dream");
  });

  it("asks for the deletion again until the service has heard, also where it takes no more", async () => {
    const { recorder, store, calls, turnDeletes } = setUp();
    recorder.open(CAMP, null, () => "a-dream");
    recorder.say("yes");
    await settle();
    turnDeletes("offline");
    recorder.say("no");
    await settle();
    await recorder.send();
    expect(deletions(calls)).toHaveLength(2);
    // The page was closed, and the next one finds collection switched off.
    const next = setUp({ store: memory(store.all), on: 404, build: "next" });
    await settle();
    expect(deletions(next.calls)).toContain("a-dream");
    turnDeletes(200);
    await recorder.send();
    expect(deletions(calls)).toContain("a-dream");
    const asked = calls.length;
    await recorder.send();
    expect(calls).toHaveLength(asked);
  });

  it("deletes the page loads before their dream, those of an earlier page too, so that nothing on its way is left", async () => {
    const store = memory();
    const first = setUp({ store, on: "offline", answers: ["offline"], build: "first" });
    first.recorder.open(CAMP, null, () => "a-dream");
    first.recorder.say("yes");
    await settle();
    await first.recorder.send(true);
    const earlier = queued(store)[0]!.page;
    const { recorder, calls } = setUp({ store, on: "offline", build: "second" });
    recorder.open(CAMP, null, () => "a-dream");
    await settle();
    recorder.say("no");
    await settle();
    expect(deletions(calls)).toContain(earlier);
    expect(deletions(calls).at(-1)).toBe("a-dream");
  });

  it("sends what follows a new yes only once the old is deleted, and as another page load", async () => {
    const { recorder, calls, sent, turnDeletes } = setUp();
    recorder.open(CAMP, null, () => "a-dream");
    recorder.say("yes");
    await settle();
    const before = sent()[0]!.page;
    turnDeletes("offline");
    recorder.say("no");
    await settle();
    recorder.say("yes");
    await settle();
    await recorder.send();
    await recorder.send(true);
    await settle();
    expect(sent()).toHaveLength(1);
    turnDeletes(200);
    await recorder.send();
    expect(sent()).toHaveLength(2);
    expect(sent()[1]!.page).not.toBe(before);
    expect(calls.map((c) => c.method).lastIndexOf("DELETE")).toBeLessThan(calls.map((c) => c.method).lastIndexOf("POST"));
  });

  it("tells two dreams begun on one page as two page loads, each from its own beginning", async () => {
    const { recorder, clock, sent } = setUp();
    recorder.open(CAMP, null, () => null);
    recorder.say("yes");
    await settle();
    clock.at = 5000;
    recorder.dream({ kind: "dream-left", dream: "one", path: "wit" } as never);
    clock.at = 9000;
    recorder.dream({ kind: "dream-began", dream: "two", path: "wit" } as never);
    await settle();
    await recorder.send();
    const [one, two] = ["one", "two"].map((d) => sent().filter((e) => e.dream === d));
    expect(one!.map((e) => [e.event, e.at])).toEqual([["dream-left", 5000]]);
    expect(two!.map((e) => [e.event, e.at])).toEqual([["dream-began", 0], ["page", 0]]);
    expect(two![0]!.page).not.toBe(one![0]!.page);
  });

  it("closes the question even where the page's storage refuses", () => {
    const refuses = () => {
      throw new DOMException("no", "SecurityError");
    };
    expect(readPutOff(refuses)).toBe(false);
    expect(() => keepPutOff(refuses)).not.toThrow();
    expect(() => keepPutOff(() => ({ setItem: refuses }))).not.toThrow();
    expect(readPutOff(() => ({ getItem: () => "yes" }))).toBe(true);
  });

  it("asks anew when more is kept than was agreed to", () => {
    const store = memory();
    keepAnswer(store, "yes");
    expect(readAnswer(store)).toBe("yes");
    store.setItem(ANSWER_KEY, JSON.stringify({ version: 0, answer: "yes" }));
    expect(readAnswer(store)).toBeNull();
    store.setItem(ANSWER_KEY, "{");
    expect(readAnswer(store)).toBeNull();
  });
});

describe("a playthrough", () => {
  it("is told step by step, with the dream, the level and the time of each", async () => {
    const { recorder, clock, sent } = setUp();
    const life = createLifecycle();
    recorder.open({ ...CAMP, screen: "level" }, { id: "mjp01100", revision: 1 }, () => "a-dream");
    recorder.say("yes");
    recorder.follow(life);
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "lake", ending: null });
    clock.at = 4200;
    life.emit({ kind: "checkpoint", checkpoint: "over", objective: null });
    await settle();
    await recorder.send();
    const events = sent().filter((e) => e.event !== "page");
    expect(events.map((e) => [e.event, e.at, e.dream, e.level, e.revision])).toEqual([
      ["begin", 0, "a-dream", "mjp01100", 1],
      ["checkpoint", 4200, "a-dream", "mjp01100", 1],
    ]);
    expect(events[1]!.data).toEqual({ checkpoint: "over", objective: null });
    expect(new Set(sent().map((e) => e.n)).size).toBe(sent().length);
  });

  it("begins as it was where the player says yes before playing on, and as joined later", async () => {
    const early = setUp();
    const life = createLifecycle();
    early.recorder.follow(life);
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "lake", ending: null });
    life.emit({ kind: "hold", why: "menu" });
    early.recorder.say("yes");
    life.emit({ kind: "release", why: "menu" });
    await settle();
    await early.recorder.send();
    expect(early.sent().map((e) => [e.event, (e.data as { how?: string }).how])).toEqual([["begin", "new"], ["hold", undefined], ["release", undefined]]);

    const late = setUp();
    const other = createLifecycle();
    late.recorder.follow(other);
    other.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "lake", ending: null });
    other.emit({ kind: "checkpoint", checkpoint: "over", objective: "house" });
    other.emit({ kind: "hold", why: "menu" });
    late.recorder.say("yes");
    await settle();
    await late.recorder.send();
    expect(late.sent().map((e) => e.data)).toEqual([{ how: "joined", checkpoint: "over", objective: "house", ending: null }, { why: "menu" }]);
  });

  it("isn't told of what held play before the yes, and counts as new only if nothing was played", async () => {
    const held = (life: ReturnType<typeof createLifecycle>) => {
      life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "lake", ending: null });
      for (const why of ["menu", "hidden"] as const) {
        life.emit({ kind: "hold", why });
        life.emit({ kind: "release", why });
      }
    };
    for (const [seconds, how] of [[0, "new"], [12, "joined"]] as const) {
      const { recorder, sent } = setUp();
      const life = createLifecycle();
      recorder.follow(life);
      held(life);
      life.tick(seconds);
      life.emit({ kind: "hold", why: "menu" });
      recorder.say("yes");
      await settle();
      await recorder.send();
      expect(sent().map((e) => e.data)).toEqual([{ how, checkpoint: "start", objective: "lake", ending: null }, { why: "menu" }]);
    }
  });

  it("tells of loading as the other holds: once, and that it is over", async () => {
    const { recorder, sent } = setUp();
    recorder.say("yes");
    const life = createLifecycle();
    recorder.follow(life);
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "lake", ending: null });
    for (const kind of ["hold", "hold", "release"] as const) life.emit({ kind, why: "loading" });
    await settle();
    await recorder.send();
    expect(sent().map((e) => [e.event, e.data])).toEqual([
      ["begin", { how: "new", checkpoint: "start", objective: "lake", ending: null }],
      ["hold", { why: "loading" }],
      ["release", { why: "loading" }],
    ]);
  });

  it("isn't told twice when React runs an effect twice", async () => {
    const { recorder, sent } = setUp();
    recorder.say("yes");
    const life = createLifecycle();
    const stop = recorder.follow(life);
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: null, ending: null });
    stop();
    recorder.follow(life);
    await settle();
    await recorder.send();
    expect(names(sent())).toEqual(["begin"]);
  });

  it("tells an offer once in a page load", async () => {
    const { recorder, sent } = setUp();
    recorder.say("yes");
    for (const act of ["knock", "read:book", "knock"]) recorder.offered(act);
    await settle();
    await recorder.send();
    expect(sent().map((e) => (e.data as { act: string }).act)).toEqual(["knock", "read:book"]);
  });
});

describe("sending", () => {
  it("keeps what couldn't be sent, waits longer each time, and sends it once the service answers", async () => {
    const { recorder, store, clock, calls } = setUp({ answers: [503, "offline"] });
    recorder.say("yes");
    await settle();
    recorder.tell("acted", { act: "knock" });
    await recorder.send();
    await recorder.send();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
    expect([...store.all.keys()].some((k) => k.startsWith(QUEUE_KEY))).toBe(true);
    clock.at += 1001;
    await recorder.send();
    clock.at += 1001;
    await recorder.send();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(2);
    clock.at += 1000;
    await recorder.send();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(3);
    expect([...store.all.keys()].some((k) => k.startsWith(QUEUE_KEY))).toBe(false);
  });

  it("takes over what an earlier page load left", async () => {
    const store = memory();
    const first = setUp({ store, on: "offline", answers: ["offline"], build: "first" });
    first.recorder.say("yes");
    first.recorder.tell("acted", { act: "knock" });
    await settle();
    await first.recorder.send(true);
    const second = setUp({ store, build: "second" });
    await settle();
    expect(second.sent().map((e) => e.data)).toEqual([{ act: "knock" }]);
  });

  it("keeps an earlier page load's events where it can't send or keep them itself", async () => {
    const store = memory();
    const first = setUp({ store, on: "offline", answers: ["offline"], build: "first" });
    first.recorder.say("yes");
    first.recorder.tell("acted", { act: "knock" });
    await settle();
    await first.recorder.send(true);
    for (const on of ["offline", 503] as const) {
      for (const full of [false, true]) {
        const now = memory(store.all);
        now.full = full;
        setUp({ store: now, on, build: "second" });
        await settle();
        expect(queued(now)).toHaveLength(1);
      }
    }
    // A week later they are let go, and only their number is told.
    const late = setUp({ store: memory(store.all), build: "late", now: () => Date.parse("2027-01-07T13:00:00Z") });
    await settle();
    expect(late.sent().map((e) => [e.event, e.data])).toEqual([["lost", { count: 1 }]]);
  });

  it("sends at a checkpoint and at an ending, with what comes at the same time", async () => {
    const { recorder, calls } = setUp();
    recorder.say("yes");
    await settle();
    const life = createLifecycle();
    recorder.follow(life);
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: null, ending: null });
    recorder.tell("acted", { act: "knock" });
    await settle();
    expect(posts(calls)).toHaveLength(0);
    life.emit({ kind: "checkpoint", checkpoint: "over", objective: null });
    recorder.tell("acted", { act: "read:book" });
    await settle();
    expect(posts(calls).map((c) => names(c.events))).toEqual([["begin", "acted", "checkpoint", "acted"]]);
    life.emit({ kind: "ended", ending: "home" });
    await settle();
    expect(posts(calls)).toHaveLength(2);
  });

  it("doesn't send again, as the page closes, what is on its way", async () => {
    const { recorder, calls } = setUp();
    recorder.say("yes");
    await settle();
    recorder.tell("acted", { act: "knock" });
    void recorder.send();
    recorder.tell("acted", { act: "read:book" });
    void recorder.send(true);
    void recorder.send(true);
    await settle();
    expect(posts(calls).map((c) => c.events.map((e) => (e.data as { act: string }).act))).toEqual([["knock"], ["read:book"]]);
  });

  it("asks again where the service never answers", async () => {
    vi.useFakeTimers();
    try {
      let asked = 0;
      const never: Around["fetch"] = (_, init) => {
        asked++;
        return new Promise((_, no) => init?.signal?.addEventListener("abort", () => no(new DOMException("", "AbortError"))));
      };
      const recorder = createRecorder({ store: memory(), fetch: never, url: "/a", build: "dev", at: () => 0, now: () => 0, randomId: () => "id", random: () => 0, device: () => new Promise(() => {}) });
      recorder.say("yes");
      await vi.advanceTimersByTimeAsync(29_000);
      expect(asked).toBe(1);
      await vi.advanceTimersByTimeAsync(2000);
      void recorder.send();
      expect(asked).toBe(2);
      expect(recorder.taken).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks again after having been offline, and records meanwhile", async () => {
    const { recorder, turn, sent } = setUp({ on: "offline" });
    recorder.say("yes");
    await settle();
    expect(recorder.taken).toBeNull();
    recorder.tell("acted", { act: "knock" });
    turn(200);
    await recorder.send();
    await settle();
    expect(names(sent())).toEqual(["acted"]);
  });

  it("records nothing where the service is off", async () => {
    const { recorder, store, calls } = setUp({ on: 404 });
    recorder.say("yes");
    recorder.tell("acted", { act: "knock" });
    await settle();
    recorder.tell("acted", { act: "knock" });
    await recorder.send(true);
    expect(recorder.taken).toBe(false);
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
    expect([...store.all.keys()]).toEqual([ANSWER_KEY]);
  });

  it("sends at most a hundred at a time, and all of them", async () => {
    const { recorder, calls, sent } = setUp();
    recorder.say("yes");
    await settle();
    for (let i = 0; i < 250; i++) recorder.tell("acted", { act: `knock-${i}` });
    await recorder.send();
    expect(calls.filter((c) => c.method === "POST").map((c) => c.events.length)).toEqual([100, 100, 50]);
    expect(new Set(sent().map((e) => e.id)).size).toBe(250);
  });

  it("lets go of frame samples first, then of the oldest, and of what has waited a week", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    const event = (n: number, name: GameEvent["event"], days = 0) => ({ n, event: name, time: new Date(now - days * 86_400_000).toISOString() }) as GameEvent;
    const many = Array.from({ length: MOST_WAITING + 2 }, (_, n) => event(n, n === 5 ? "frames" : "acted"));
    const kept = bounded(many, now);
    expect([kept.events.length, kept.lost, kept.events[0]!.n]).toEqual([MOST_WAITING, 2, 1]);
    expect(kept.events.some((e) => e.event === "frames")).toBe(false);
    expect(bounded([event(0, "acted", 8), event(1, "acted", 6)], now).events.map((e) => e.n)).toEqual([1]);
  });
});

describe("frame samples", () => {
  const run = (frames: [ms: number, count: number, location: string | null][]) => {
    const told: FrameSample[] = [];
    const sampler = createFrameSampler((s) => told.push(s));
    let now = 0;
    for (const [ms, count, location] of frames) for (let i = 0; i < count; i++) sampler.frame((now += ms), location);
    return told;
  };

  it("take the first five seconds of a location, and five more once a minute has been played in it", () => {
    const told = run([[20, 251, "lake"], [100, 700, "lake"]]);
    expect(told.map((s) => [s.location, s.after, s.ms])).toEqual([["lake", 0, 5000], ["lake", 60, 5000]]);
    expect(told[0]!.counts).toEqual([0, 250, 0, 0, 0, 0, 0]);
    expect(told[1]!.counts).toEqual([0, 0, 0, 0, 0, 50, 0]);
    expect(LATER_MS).toBe(60_000);
  });

  it("don't count a stop as a slow frame, and are cut short by leaving", () => {
    const told = run([[10, 101, "lake"], [5000, 1, null], [10, 101, "lake"], [10, 5, "house"]]);
    expect(told).toEqual([{ location: "lake", after: 0, ms: 2000, counts: [200, 0, 0, 0, 0, 0, 0], worst: 10 }]);
  });
});

describe("the device", () => {
  const PIXEL = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Safari/605.1.15";

  it("is told by the browser's own name for itself", () => {
    expect([systemOf({ userAgent: PIXEL }), browserOf({ userAgent: PIXEL })]).toEqual(["android", "chrome"]);
    expect([systemOf({ userAgent: IPHONE }), browserOf({ userAgent: IPHONE })]).toEqual(["ios", "safari"]);
    expect([systemOf({ userAgent: MAC }), systemOf({ userAgent: MAC, maxTouchPoints: 5 })]).toEqual(["mac", "ios"]);
    expect(browserOf({ userAgent: `${PIXEL} EdgA/143.0` })).toBe("edge");
  });

  it("has a model only where the browser gives one that the service takes", async () => {
    const asked = (model: string) => modelOf({ userAgent: PIXEL, userAgentData: { getHighEntropyValues: () => Promise.resolve({ model }) } });
    expect(await asked("Pixel 9 Pro")).toBe("Pixel 9 Pro");
    expect(await asked("")).toBeNull();
    expect(await asked("<b>")).toBeNull();
    expect(await modelOf({ userAgent: IPHONE })).toBeNull();
    expect(await modelOf({ userAgent: PIXEL, userAgentData: { getHighEntropyValues: () => new Promise(() => {}) } }, 5)).toBeNull();
  });
});
