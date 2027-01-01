import { describe, expect, it } from "vitest";
import { trail } from "./trail";

function shelf() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
}

describe("the trail of a load", () => {
  it("tells the next load how far one that was cut off had come", () => {
    const store = shelf();
    let at = 1000;
    const first = trail(store, () => at);
    expect(first.before).toBeNull();
    first.mark("the page began");
    at = 8500;
    first.mark("the graphics were ready");
    expect(trail(store, () => at).before).toBe("the graphics were ready, 7.5 s after it began");
  });

  it("says nothing of a load that was left or put away", () => {
    const store = shelf();
    const first = trail(store, () => 0);
    first.mark("the level was open");
    first.rest();
    expect(trail(store, () => 0).before).toBeNull();
    first.resume();
    expect(trail(store, () => 0).before).toContain("the level was open");
  });

  it("does without where the browser keeps nothing", () => {
    const refuse = () => {
      throw new Error("no");
    };
    const t = trail({ getItem: refuse, setItem: refuse, removeItem: refuse }, () => 0);
    expect(t.before).toBeNull();
    expect(() => (t.mark("a step"), t.rest(), t.resume())).not.toThrow();
    expect(trail(null, () => 0).before).toBeNull();
  });
});
