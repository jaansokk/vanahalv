import { afterEach, describe, expect, it, vi } from "vitest";
import { Superseded, fixtureDriver, fromService, liveDriver, type ServiceView } from "./driver";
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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("down", { status: 502 })));
    await expect(liveDriver().start()).rejects.toThrow("/sessions: 502 down");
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

function json(body: unknown): Response {
  return new Response(JSON.stringify(body));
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
    meter: { distance: 0 },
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
});

describe("fromService", () => {
  it("reads the service's scene and dream views", () => {
    const spec = FIXTURE_SCENES["fx-forest"]!;
    expect(fromService({ session: "s", over: null, phase: "scene", index: 2, spec, picks: [], open_exits: ["a"] })).toMatchObject({ phase: "scene", index: 2, openExits: ["a"] });
    expect(fromService({ session: "s", over: null, phase: "dream", dream: { reply: "r", cards: [] } })).toEqual({ phase: "dream", reply: "r", cards: [] });
  });

  it("reads the end of a quest: how it ended, the arrival question and the jumps", () => {
    const spec = FIXTURE_SCENES["fx-castle"]!;
    const walk = [{ index: 4, place: "Before a far castle", archiveRef: "INVENTED 4/1 (3)" }];
    const final = { session: "s", phase: "scene" as const, index: 4, spec, walk: { jumps: 4, cap: 4 }, arrival: { question: "Was this the story you were looking for?" } };
    expect(fromService({ ...final, over: "You’ve used all your jumps.", meter: { distance: 1.4 } }, walk)).toEqual({
      phase: "over",
      message: "You’ve used all your jumps.",
      ending: "out_of_jumps",
      index: 4,
      final: spec,
      arrival: "Was this the story you were looking for?",
      jumps: { used: 4, cap: 4 },
      walk,
    });
    expect(fromService({ ...final, over: "You reached a tale that fits your goal.", meter: { distance: 0 } })).toMatchObject({ ending: "goal" });
    expect(fromService({ session: "s", over: "You left the search.", phase: "dream", dream: { reply: "r", cards: [] } })).toMatchObject({
      phase: "over",
      ending: "ended",
      index: null,
      final: null,
      arrival: null,
      jumps: null,
      walk: [],
    });
  });
});
