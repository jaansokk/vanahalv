// What the page does once its graphics are gone, in a browser that is made up.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A page as it has just loaded, with what was kept of the visit before it, and all that it did. */
async function page(kept = new Map<string, string>()) {
  const did: string[] = [];
  const [window, document] = [new EventTarget(), Object.assign(new EventTarget(), { visibilityState: "visible" })];
  Object.assign(window, {
    sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
    location: { reload: () => void did.push("reload"), assign: (to: string) => void did.push(`to ${to}`) },
    setTimeout,
  });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  vi.stubGlobal("navigator", { onLine: true });
  vi.resetModules();
  const lost = await import("./lost");
  lost.onLost((asks) => void did.push(asks ? "message" : "dark"));
  return {
    ...lost,
    did,
    kept,
    /** The browser shows it again, as it had kept it. */
    comesBack: () => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })),
    look: (at: "visible" | "hidden") => ((document.visibilityState = at), document.dispatchEvent(new Event("visibilitychange"))),
  };
}

describe("a page whose graphics are gone", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("puts the game away before it loads again, and plays nothing from then on", async () => {
    const p = await page();
    expect(p.isLost()).toBe(false);
    p.graphicsLost();
    p.graphicsLost();
    expect([p.isLost(), p.did]).toEqual([true, ["dark", "reload"]]);
  });

  it("does so out of sight too, and loads again once it is looked at", async () => {
    const p = await page();
    p.look("hidden");
    p.graphicsLost();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(p.did).toEqual(["dark"]);
    p.look("visible");
    expect(p.did).toEqual(["dark", "reload"]);
  });

  it("asks the player if it is still here after a while, as when the browser was stopped", async () => {
    const p = await page();
    p.graphicsLost();
    await vi.advanceTimersByTimeAsync(9000);
    expect(p.did).toEqual(["dark", "reload"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(p.did).toEqual(["dark", "reload", "message"]);
  });

  it("lets the player go on to another page, and loads again only if the browser brings it back", async () => {
    const p = await page();
    p.leaveFor("/camp");
    p.graphicsLost();
    expect(p.did).toEqual(["to /camp", "dark"]);
    p.comesBack();
    expect(p.did).toEqual(["to /camp", "dark", "reload"]);
  });

  it("loads again without a question as it is brought back, even if another page just did, and that one asks", async () => {
    const level = await page();
    level.graphicsLost();
    const camp = await page(level.kept);
    camp.comesBack();
    camp.graphicsLost();
    expect(camp.did).toEqual(["dark", "reload"]);
    const again = await page(camp.kept);
    again.graphicsLost();
    expect(again.did).toEqual(["dark", "message"]);
  });
});
