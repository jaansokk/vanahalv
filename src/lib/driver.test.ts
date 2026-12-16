import { afterEach, describe, expect, it, vi } from "vitest";
import { MOVE_CALL_TIMEOUT_MS, Superseded, Trouble, fixtureDriver, fromService, liveDriver, type ServiceView } from "./driver";
import { FIXTURE_CAP, FIXTURE_SCENES } from "./fixtures";

describe("liveDriver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fails to start when the service doesn't answer, instead of playing the fixtures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const d = liveDriver();
    expect(d.source).toBe("live");
    await expect(d.start()).rejects.toThrow("Failed to fetch");
  });

  it("fails to start when the service answers with an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 502 })));
    await expect(liveDriver().start()).rejects.toThrow("/sessions: 502 down");
    await expect(liveDriver().start()).rejects.toMatchObject({ kind: "unreachable" });
  });

  it("says the service is resting, and for how long, when it starts no more quests for now", async () => {
    const fetch = vi.fn(async () => resting(1200));
    vi.stubGlobal("fetch", fetch);
    await expect(liveDriver().start()).rejects.toMatchObject({ kind: "resting", wait: 1200 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("says the service is resting when it takes no more calls for a walk, without asking where the walk stands", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockResolvedValueOnce(resting(30));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).rejects.toMatchObject({ kind: "resting", wait: 30 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("says the service is resting when it refuses a call, and then has no more for where the walk stands", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest")))
      .mockResolvedValueOnce(refused(409, "refused"))
      .mockResolvedValueOnce(resting(30));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).rejects.toMatchObject({ kind: "resting", wait: 30 });
  });

  it("fails to start when the service takes the request but never answers", async () => {
    const stalled = (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    vi.stubGlobal("fetch", vi.fn(stalled));
    await expect(liveDriver("/api", 20).start()).rejects.toThrow();
  });

  it("opens one session when started twice at once, as StrictMode does, and plays that session", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(dreamResponse("first")).mockResolvedValue(dreamResponse("other"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    const [a, b] = await Promise.all([d.start(), d.start()]);
    expect(a).toBe(b);
    expect(fetch).toHaveBeenCalledTimes(1);
    await d.goal("kindness");
    expect(fetch.mock.calls[1]?.[0]).toBe("/api/sessions/first/goal");
  });

  it("names itself as the 3D game when it starts a quest", async () => {
    const fetch = vi.fn().mockResolvedValue(dreamResponse("s"));
    vi.stubGlobal("fetch", fetch);
    await liveDriver().start();
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/sessions");
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({ quest: true, client: "3d" });
  });

  it("says which time of day the walk starts in, and nothing else of the player's clock or place", async () => {
    const fetch = vi.fn().mockResolvedValue(dreamResponse("s"));
    vi.stubGlobal("fetch", fetch);
    await liveDriver().start("early-morning");
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({ quest: true, client: "3d", time_of_day: "early-morning" });
  });

  it("starts again after a failed start", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(dreamResponse("s"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await expect(d.start()).rejects.toThrow("Failed to fetch");
    await expect(d.start()).resolves.toMatchObject({ phase: "dream" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("ends a walk with the tales it visited, answers the arrival question, and dreams again afresh", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(dreamResponse("first"))
      .mockResolvedValueOnce(json(sceneView("first", 0, "fx-forest")))
      .mockResolvedValueOnce(json(sceneView("first", 0, "fx-forest", { picks: ["share-yes"] })))
      .mockResolvedValueOnce(json(sceneView("first", 1, "fx-road")))
      .mockResolvedValueOnce(json(goalReached("first", 2, "fx-castle", "Was this it?")))
      .mockResolvedValueOnce(json(goalReached("first", 2, "fx-castle", null)))
      .mockResolvedValueOnce(dreamResponse("second"))
      .mockResolvedValueOnce(json(sceneView("second", 0, "fx-lake")));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.start();
    await d.goal("kindness");
    await d.pick(0, "share-yes");
    await d.exit(0, "follow-fox");
    const over = await d.exit(1, "to-castle");
    expect(over).toMatchObject({ phase: "over", ending: "goal", index: 2, arrival: "Was this it?", jumps: { used: 2, cap: 5 } });
    expect(over.phase === "over" && over.walk.map((v) => v.archiveRef)).toEqual(["INVENTED 1/1 (1)", "INVENTED 2/1 (2)", "INVENTED 4/1 (3)"]);

    const answered = await d.arrive(2, "Close enough", "partly");
    expect(fetch.mock.calls[5]?.[0]).toBe("/api/sessions/first/arrival");
    expect(JSON.parse(fetch.mock.calls[5]?.[1].body)).toEqual({ scene: 2, answer: "Close enough", rating: "partly" });
    expect(answered).toMatchObject({ phase: "over", ending: "goal", arrival: null });
    expect(answered.phase === "over" && answered.recovered).toBeFalsy();

    expect(await d.start()).toMatchObject({ phase: "dream" });
    await d.goal("wit");
    expect(fetch.mock.calls[7]?.[0]).toBe("/api/sessions/second/goal");
  });

  it("drops an arrival answer that comes back after the player dreamt again, and keeps the new quest", async () => {
    let answerArrival: (r: Response) => void = () => {};
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(goalReached("old", 0, "fx-forest", "Was this it?")))
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answerArrival = resolve)))
      .mockResolvedValueOnce(dreamResponse("new"))
      .mockResolvedValueOnce(json(sceneView("new", 0, "fx-lake")));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    const late = d.arrive(0, "Late", "yes");
    expect(await d.start()).toMatchObject({ phase: "dream" });
    answerArrival(json(goalReached("old", 0, "fx-forest", null)));
    await expect(late).rejects.toBeInstanceOf(Superseded);
    const next = await d.goal("kindness");
    expect(fetch.mock.calls[3]?.[0]).toBe("/api/sessions/new/goal");
    expect(next).toMatchObject({ phase: "scene", index: 0 });
  });

  it("drops a failure of a call from the quest before, too", async () => {
    let failArrival: (e: Error) => void = () => {};
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(goalReached("old", 0, "fx-forest", "Was this it?")))
      .mockReturnValueOnce(new Promise<Response>((_resolve, reject) => (failArrival = reject)))
      .mockResolvedValueOnce(dreamResponse("new"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    const late = d.arrive(0, null, null);
    await d.start();
    failArrival(new TypeError("Failed to fetch"));
    await expect(late).rejects.toBeInstanceOf(Superseded);
  });

  it("skips the arrival question with no answer and no rating", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(goalReached("s", 3, "fx-castle", "Was this it?"))).mockResolvedValue(json(goalReached("s", 3, "fx-castle", null)));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    await d.arrive(3, null, null);
    expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({ scene: 3, answer: null, rating: null });
  });
});

describe("liveDriver, leaving a walk from the menu", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const left = (session: string) => json({ ...sceneView(session, 0, "fx-forest"), over: "You left the search.", arrival: { question: "Was this the story you were looking for?" } });

  it("ends the walk under way at the service, and starts the new quest in a new session", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(dreamResponse("first"))
      .mockResolvedValueOnce(json(sceneView("first", 0, "fx-forest")))
      .mockResolvedValueOnce(left("first"))
      .mockResolvedValueOnce(dreamResponse("second"))
      .mockResolvedValueOnce(json(sceneView("second", 0, "fx-lake")));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.start();
    await d.goal("kindness");
    await expect(d.leave()).resolves.toBeUndefined();
    expect(fetch.mock.calls[2]?.[0]).toBe("/api/sessions/first/end");
    expect(fetch.mock.calls[2]?.[1]).toMatchObject({ method: "POST" });
    expect(await d.start()).toMatchObject({ phase: "dream" });
    const next = await d.goal("wit");
    expect(fetch.mock.calls[4]?.[0]).toBe("/api/sessions/second/goal");
    expect(next).toMatchObject({ phase: "scene", index: 0 });
  });

  it("lets the new quest start before the walk it left has ended, and keeps it when the end comes back", async () => {
    let answerEnd: (r: Response) => void = () => {};
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(sceneView("old", 0, "fx-forest")))
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answerEnd = resolve)))
      .mockResolvedValueOnce(dreamResponse("new"))
      .mockResolvedValueOnce(json(sceneView("new", 0, "fx-lake")));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    const leaving = d.leave();
    expect(await d.start()).toMatchObject({ phase: "dream" });
    answerEnd(left("old"));
    await expect(leaving).resolves.toBeUndefined();
    await d.goal("kindness");
    expect(fetch.mock.calls[1]?.[0]).toBe("/api/sessions/old/end");
    expect(fetch.mock.calls[3]?.[0]).toBe("/api/sessions/new/goal");
  });

  it("says why the walk couldn't be ended, for the console, as when the service no longer knows it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(refused(404, "no session 'gone'")));
    await expect(liveDriver().leave()).rejects.toMatchObject({ kind: "lost" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(liveDriver().leave()).rejects.toMatchObject({ kind: "unreachable" });
  });
});

describe("liveDriver, when a call gets no answer to play", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // A driver in the scene at index 1 of session "s", after the scene at index 0.
  async function walking(...answers: (Response | Error)[]) {
    const fetch = vi.fn().mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockResolvedValueOnce(json(sceneView("s", 1, "fx-road")));
    for (const a of answers) {
      if (a instanceof Error) fetch.mockRejectedValueOnce(a);
      else fetch.mockResolvedValueOnce(a);
    }
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    await d.exit(0, "follow-fox");
    return { d, fetch };
  }

  it("ends the walk when it runs out of tales at an exit, with the service's own message and question", async () => {
    const outOfTales = { ...sceneView("s", 1, "fx-road"), over: "This session has run out of tales to follow.", meter: { distance: 2 }, arrival: { question: "Was this the story you were looking for?" } };
    const { d, fetch } = await walking(refused(409, "the session is over: no episode left"), json(outOfTales));
    const over = await d.exit(1, "to-castle");
    expect(fetch.mock.calls[3]?.[0]).toBe("/api/sessions/s");
    expect(over).toMatchObject({ phase: "over", ending: "ended", message: "This session has run out of tales to follow.", index: 1, arrival: "Was this the story you were looking for?" });
    expect(over.phase === "over" && over.walk.map((v) => v.index)).toEqual([0, 1]);
  });

  it("says the walk was lost when the service no longer knows the session, as after a restart", async () => {
    const { d, fetch } = await walking(refused(404, "no session 's'"));
    await expect(d.pick(1, "share-yes")).rejects.toMatchObject({ kind: "lost" });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("says the walk was lost when the session is gone by the time the service is asked", async () => {
    const { d } = await walking(refused(409, "refused"), refused(404, "no session 's'"));
    await expect(d.exit(1, "to-castle")).rejects.toMatchObject({ kind: "lost" });
  });

  it("says the tales can't be reached when no answer comes, or the site can't reach the service", async () => {
    const { d, fetch } = await walking(new TypeError("Failed to fetch"), refused(502, "Bad Gateway"), refused(500, ""), refused(500, ""));
    await expect(d.exit(1, "to-castle")).rejects.toMatchObject({ kind: "unreachable" });
    await expect(d.exit(1, "to-castle")).rejects.toMatchObject({ kind: "unreachable" });
    // The dev server's proxy answers 500 while the service is down, and so does asking it again.
    await expect(d.exit(1, "to-castle")).rejects.toMatchObject({ kind: "unreachable" });
    expect(fetch).toHaveBeenCalledTimes(6);
  });

  it("goes on from the next scene when an exit took hold but its answer was lost", async () => {
    const { d } = await walking(new TypeError("Failed to fetch"), refused(409, "scene 1 is not the current scene, 2"), json(sceneView("s", 2, "fx-castle")));
    await expect(d.exit(1, "to-castle")).rejects.toBeInstanceOf(Trouble);
    const next = await d.exit(1, "to-castle");
    expect(next).toMatchObject({ phase: "scene", index: 2 });
  });

  it("says a refused call failed when the walk is still where it was, so it can be tried again", async () => {
    const { d } = await walking(refused(409, "no option"), json(sceneView("s", 1, "fx-road")));
    await expect(d.pick(1, "share-yes")).rejects.toMatchObject({ kind: "failed" });
  });

  it("says the first tale failed when the goal is refused and the dream is still open", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(dreamResponse("s")).mockResolvedValueOnce(refused(409, "an episode can't be played")).mockResolvedValueOnce(dreamResponse("s"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.start();
    await expect(d.goal("wit")).rejects.toMatchObject({ kind: "failed" });
    expect(fetch.mock.calls[2]?.[0]).toBe("/api/sessions/s");
  });

  it("keeps the ending when an answer about the final tale was already taken, and fails one that wasn't", async () => {
    const asking = goalReached("s", 2, "fx-castle", "Was this it?");
    const answered = goalReached("s", 2, "fx-castle", null);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(asking))
      .mockResolvedValueOnce(refused(409, "there is no arrival question to answer"))
      .mockResolvedValueOnce(json(answered))
      .mockResolvedValueOnce(refused(500, ""))
      .mockResolvedValueOnce(json(asking));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    // The view says the question is closed, and that this answer wasn't the one that closed it.
    await expect(d.arrive(2, "Yes", "yes")).resolves.toMatchObject({ phase: "over", arrival: null, recovered: true });
    await expect(d.arrive(2, "Yes", "yes")).rejects.toMatchObject({ kind: "failed" });
  });

  it("says the tales can't be reached when asking where the walk stands stalls", async () => {
    const stalled = (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    const fetch = vi.fn().mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockResolvedValueOnce(refused(409, "refused")).mockImplementationOnce(stalled);
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 20);
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).rejects.toMatchObject({ kind: "unreachable" });
    expect(fetch.mock.calls[2]?.[0]).toBe("/api/sessions/s");
  });

  it("counts an answer whose body is cut off as no answer, and drops one from a quest the player left", async () => {
    let cut: (e: Error) => void = () => {};
    const cutOff = () => new Response(new ReadableStream({ start: (c) => void (cut = (e) => c.error(e)) }));
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(sceneView("old", 0, "fx-forest")))
      .mockResolvedValueOnce(refused(409, "refused"))
      .mockImplementationOnce(async () => cutOff())
      .mockResolvedValueOnce(refused(409, "refused"))
      .mockImplementationOnce(async () => cutOff())
      .mockResolvedValueOnce(dreamResponse("new"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    const first = d.exit(0, "follow-fox");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    cut(new TypeError("terminated"));
    await expect(first).rejects.toMatchObject({ kind: "unreachable" });
    const late = d.exit(0, "follow-fox");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(5));
    await d.start();
    cut(new TypeError("terminated"));
    await expect(late).rejects.toBeInstanceOf(Superseded);
  });

  it("drops a refused call whose quest the player left while the service was asked", async () => {
    let answerView: (r: Response) => void = () => {};
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(sceneView("old", 0, "fx-forest")))
      .mockResolvedValueOnce(refused(409, "refused"))
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answerView = resolve)))
      .mockResolvedValueOnce(dreamResponse("new"));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver();
    await d.goal("wit");
    const late = d.exit(0, "follow-fox");
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    await d.start();
    answerView(refused(404, "no session 'old'"));
    await expect(late).rejects.toBeInstanceOf(Superseded);
  });
});

describe("liveDriver, when a goal, a pick or an exit takes too long", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // A request the service takes but never answers, until the driver gives up on it.
  const stalled = (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
  // An answer that comes after `ms`, unless the driver gives up first.
  const after = (ms: number, response: () => Response) => (_url: string, init: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => resolve(response()), ms);
      init.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(init.signal?.reason);
      });
    });

  it("waits for a goal or an exit longer than two calls to the model, two minutes each by default", () => {
    // An exit that reaches the goal composes its scene and then asks the dream's question.
    expect(MOVE_CALL_TIMEOUT_MS).toBeGreaterThan(2 * 120_000);
  });

  it("says the tales can't be reached when a goal or an exit gets no answer in time", async () => {
    const fetch = vi.fn().mockImplementationOnce(stalled).mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockImplementationOnce(stalled);
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 10_000, 20);
    await expect(d.goal("wit")).rejects.toMatchObject({ kind: "unreachable" });
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).rejects.toMatchObject({ kind: "unreachable" });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("waits for a slow exit that answers within the ceiling, as when its scene is composed on arrival", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockImplementationOnce(after(40, () => json(sceneView("s", 1, "fx-road"))));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 10, 1_000);
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).resolves.toMatchObject({ phase: "scene", index: 1 });
  });

  it("gives up on a pick sooner, since it never waits for the model", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest"))).mockImplementationOnce(stalled);
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 20, 60_000);
    await d.goal("wit");
    await expect(d.pick(0, "share-yes")).rejects.toMatchObject({ kind: "unreachable" });
  });

  it("goes on from the next scene when an exit that ran out of time took hold after all", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(sceneView("s", 0, "fx-forest")))
      .mockImplementationOnce(stalled)
      .mockResolvedValueOnce(refused(409, "scene 0 is not the current scene, 1"))
      .mockResolvedValueOnce(json(sceneView("s", 1, "fx-road")));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 10_000, 20);
    await d.goal("wit");
    await expect(d.exit(0, "follow-fox")).rejects.toMatchObject({ kind: "unreachable" });
    // Try again: the service refuses the exit it has already taken, and says where the walk stands.
    await expect(d.exit(0, "follow-fox")).resolves.toMatchObject({ phase: "scene", index: 1 });
    expect(fetch.mock.calls[3]?.[0]).toBe("/api/sessions/s");
  });

  it("says the tales can't be reached when the time runs out while a refusal is read", async () => {
    // A refusal whose body is still on its way when the deadline aborts it.
    const stalledRefusal = (_url: string, init: RequestInit) =>
      Promise.resolve(new Response(new ReadableStream({ start: (c) => init.signal?.addEventListener("abort", () => c.error(init.signal?.reason)) }), { status: 409 }));
    const fetch = vi.fn().mockImplementationOnce(stalledRefusal);
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 10_000, 20);
    await expect(d.goal("wit")).rejects.toMatchObject({ kind: "unreachable" });
    // No check of where the walk stands follows, with a fresh deadline of its own.
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives the answer about the final tale no deadline", async () => {
    const asking = goalReached("s", 2, "fx-castle", "Was this it?");
    const fetch = vi.fn().mockResolvedValueOnce(json(asking)).mockImplementationOnce(after(60, () => json(goalReached("s", 2, "fx-castle", null))));
    vi.stubGlobal("fetch", fetch);
    const d = liveDriver("/api", 20, 20);
    await d.goal("wit");
    await expect(d.arrive(2, "Yes", "yes")).resolves.toMatchObject({ phase: "over", arrival: null });
  });
});

function json(body: unknown): Response {
  return new Response(JSON.stringify(body));
}

// The service's refusal, as FastAPI words it.
function refused(status: number, detail: string): Response {
  return new Response(JSON.stringify({ detail }), { status });
}

// The service's answer to a call past one of its limits.
function resting(seconds: number): Response {
  return new Response(JSON.stringify({ detail: "The tales are resting." }), { status: 429, headers: { "Retry-After": String(seconds) } });
}

// An invented dream view, as the service would return it for a new session.
function dreamResponse(session: string): Response {
  return json({ session, over: null, phase: "dream", dream: { reply: "", cards: [] } });
}

// Invented scene views, shaped as the service returns them, around the fixtures' invented scenes.
function sceneView(session: string, index: number, id: string, extra: Partial<ServiceView> = {}): ServiceView {
  return { session, over: null, phase: "scene", index, spec: FIXTURE_SCENES[id]!, picks: [], open_exits: [], walk: { jumps: index, cap: 5 }, ...extra };
}

function goalReached(session: string, index: number, id: string, question: string | null): ServiceView {
  return {
    ...sceneView(session, index, id),
    over: "You reached a tale that fits your goal.",
    meter: { distance: 0, chance: null, trend: "closer", matches: [] },
    arrival: question ? { question } : null,
  };
}

describe("fixtureDriver", () => {
  it("walks the dream, a pick and an exit like the service", async () => {
    const d = fixtureDriver();
    expect((await d.start()).phase).toBe("dream");
    const first = await d.goal("kindness");
    expect(first).toMatchObject({ phase: "scene", index: 0, openExits: [] });
    const picked = await d.pick(0, "share-yes");
    expect(picked).toMatchObject({ picks: ["share-yes"], openExits: ["follow-fox"] });
    const next = await d.exit(0, "follow-fox");
    expect(next.phase === "scene" && next.spec.id).toBe("fx-road");
  });

  it("ends at the castle: at the goal for its card, out of jumps for the others", async () => {
    for (const [card, ending] of [["wit", "goal"], ["kindness", "out_of_jumps"]] as const) {
      const d = fixtureDriver();
      await d.start();
      await d.goal(card);
      await d.pick(0, "share-no");
      await d.exit(0, "to-lake");
      const over = await d.exit(1, "to-castle");
      expect(over).toMatchObject({ phase: "over", ending, index: FIXTURE_CAP, jumps: { used: FIXTURE_CAP, cap: FIXTURE_CAP } });
      expect(over.phase === "over" && over.walk.map((v) => v.index)).toEqual([0, 1, 2]);
      expect(over.phase === "over" && over.arrival).toMatch(/Was this the story you were looking for\?$/);
      expect(await d.arrive(FIXTURE_CAP, null, null)).toMatchObject({ phase: "over", ending, arrival: null });
      expect((await d.start()).phase).toBe("dream");
      await expect(d.arrive(FIXTURE_CAP, null, null)).rejects.toThrow();
    }
  });

  it("gives its invented goal, and a reading from the second scene on, compared with the scene before", async () => {
    const d = fixtureDriver();
    await d.start();
    const first = await d.goal("kindness");
    expect(first).toMatchObject({ goal: { label: "A helper repaid for a kindness", card: "kindness" }, meter: null });
    await d.pick(0, "share-no");
    const lake = await d.exit(0, "to-lake");
    expect(lake).toMatchObject({ meter: { distance: 3.2, chance: 0.08, trend: "further", matches: [{ facet: { facet: "action", value: "kindness" } }] } });
    const end = await d.exit(1, "to-castle");
    expect(end).toMatchObject({ phase: "over", ending: "out_of_jumps", meter: { distance: 1.8, trend: "closer", matches: [] } });

    const wit = fixtureDriver();
    await wit.start();
    await wit.goal("wit");
    await wit.pick(0, "share-yes");
    expect(await wit.exit(0, "follow-fox")).toMatchObject({ meter: { distance: 1.4, trend: "closer", matches: [{ facet: { facet: "role", value: "hero" } }] } });
    expect(await wit.exit(1, "to-castle")).toMatchObject({ phase: "over", ending: "goal", meter: { distance: 0, chance: null, trend: "closer" } });
  });

  it("leaves an invented walk and starts it afresh", async () => {
    const d = fixtureDriver();
    await d.start();
    await d.goal("wit");
    await d.pick(0, "share-yes");
    await expect(d.leave()).resolves.toBeUndefined();
    expect((await d.start()).phase).toBe("dream");
    expect(await d.goal("kindness")).toMatchObject({ phase: "scene", index: 0, picks: [] });
  });
});

describe("fromService", () => {
  it("reads the service's scene and dream views", () => {
    const spec = FIXTURE_SCENES["fx-forest"]!;
    expect(fromService({ session: "s", over: null, phase: "scene", index: 2, spec, picks: [], open_exits: ["a"] })).toMatchObject({ phase: "scene", index: 2, openExits: ["a"] });
    expect(fromService({ session: "s", over: null, phase: "dream", dream: { reply: "r", cards: [] } })).toEqual({ phase: "dream", reply: "r", cards: [] });
  });

  it("reads the session's seed, which picks a scene's backdrop, and reads a missing or odd one as 0", () => {
    const spec = FIXTURE_SCENES["fx-forest"]!;
    const scene = { session: "s", over: null, phase: "scene" as const, index: 1, spec };
    expect(fromService({ ...scene, seed: 1234 })).toMatchObject({ seed: 1234 });
    expect(fromService(scene)).toMatchObject({ seed: 0 });
    expect(fromService({ ...scene, seed: "x" as unknown as number })).toMatchObject({ seed: 0 });
  });

  it("reads the end of a quest: how it ended, the arrival question and the jumps", () => {
    const spec = FIXTURE_SCENES["fx-castle"]!;
    const walk = [{ index: 4, place: "Before a far castle", archiveRef: "INVENTED 4/1 (3)" }];
    const final = { session: "s", phase: "scene" as const, index: 4, spec, walk: { jumps: 4, cap: 4 }, arrival: { question: "Was this the story you were looking for?" } };
    const meter = { distance: 1.4, chance: 0.2, trend: "further" as const, matches: [] };
    expect(fromService({ ...final, over: "You’ve used all your jumps.", meter }, walk)).toEqual({
      phase: "over",
      message: "You’ve used all your jumps.",
      ending: "out_of_jumps",
      index: 4,
      final: spec,
      meter,
      arrival: "Was this the story you were looking for?",
      jumps: { used: 4, cap: 4 },
      walk,
    });
    expect(fromService({ ...final, over: "You reached a tale that fits your goal.", meter: { ...meter, distance: 0, chance: null } })).toMatchObject({ ending: "goal" });
    expect(fromService({ session: "s", over: "You left the search.", phase: "dream", dream: { reply: "r", cards: [] } })).toMatchObject({
      phase: "over",
      ending: "ended",
      index: null,
      final: null,
      meter: null,
      arrival: null,
      jumps: null,
      walk: [],
    });
  });

  it("reads the quest's goal and the meter's reading in a scene, and none in the first", () => {
    const spec = FIXTURE_SCENES["fx-road"]!;
    const goal = { facets: [{ facet: "action", value: "kindness" }], label: "Kindness comes back to you", card: "kindness" };
    const meter = { distance: 2.4, chance: 0.38, trend: "closer" as const, matches: [{ facet: { facet: "action", value: "kindness" }, field: "actions", quote: null }] };
    const base = { session: "s", over: null, phase: "scene" as const, spec, picks: [], open_exits: [] };
    expect(fromService({ ...base, index: 1, goal, meter })).toMatchObject({ goal, meter: { distance: 2.4, chance: 0.38, trend: "closer", matches: [{ facet: { facet: "action", value: "kindness" } }] } });
    expect(fromService({ ...base, index: 0, goal, meter: null })).toMatchObject({ goal, meter: null });
    expect(fromService({ ...base, index: 0 })).toMatchObject({ goal: null, meter: null });
  });
});
