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
});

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
