import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureDriver, fromService, liveDriver } from "./driver";
import { FIXTURE_SCENES } from "./fixtures";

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
});

// An invented dream view, as the service would return it for a new session.
function dreamResponse(session: string): Response {
  return new Response(JSON.stringify({ session, over: null, phase: "dream", dream: { reply: "", cards: [] } }));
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
});

describe("fromService", () => {
  it("reads the service's scene and dream views", () => {
    const spec = FIXTURE_SCENES["fx-forest"]!;
    expect(fromService({ session: "s", over: null, phase: "scene", index: 2, spec, picks: [], open_exits: ["a"] })).toMatchObject({ phase: "scene", index: 2, openExits: ["a"] });
    expect(fromService({ session: "s", over: null, phase: "dream", dream: { reply: "r", cards: [] } })).toEqual({ phase: "dream", reply: "r", cards: [] });
    expect(fromService({ session: "s", over: "gave up", phase: "scene" })).toEqual({ phase: "over", reason: "gave up" });
  });
});
