import { describe, expect, it } from "vitest";
import { BACK_MS, RELOADED_KEY, SOON_MS, afterLoss, keepReload, type Standing, type VisitStore } from "./lost";

/** The storage of one visit, as a browser keeps it through a reload. */
function visit(): () => VisitStore {
  const values = new Map<string, string>();
  const store: VisitStore = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => void values.set(k, v) };
  return () => store;
}
const refused = () => {
  throw new Error("SecurityError");
};
const T = Date.parse("2027-01-02T12:00:00Z");
const HERE: Standing = { online: true, back: null };

describe("a page whose graphics are gone", () => {
  it("is loaded again, and the player is asked if they go again soon after", () => {
    const store = visit();
    expect(afterLoss(store, T, HERE)).toBe("reload");
    expect(afterLoss(store, T + 5000, HERE)).toBe("ask");
    expect(afterLoss(store, T + SOON_MS - 1, HERE)).toBe("ask");
  });

  it("is loaded again by itself once it has gone well for a while, each time", () => {
    const store = visit();
    for (const n of [0, 1, 2]) expect(afterLoss(store, T + n * SOON_MS, HERE)).toBe("reload");
  });

  it("asks again if they go soon after the player has tried again", () => {
    const store = visit();
    afterLoss(store, T, HERE);
    expect(keepReload(store, T + 10 * SOON_MS)).toBe(true);
    expect(afterLoss(store, T + 10 * SOON_MS + 5000, HERE)).toBe("ask");
  });

  it("is never loaded again by itself where it can't be told the next time", () => {
    const forgetful: VisitStore = { getItem: () => null, setItem: () => {} };
    const full: VisitStore = { getItem: () => null, setItem: refused };
    for (const store of [refused, () => forgetful, () => full]) {
      expect(afterLoss(store, T, HERE)).toBe("ask");
      expect(keepReload(store, T)).toBe(false);
    }
  });

  it("nor offline, where there would be no page at all, which doesn't count as a time", () => {
    const store = visit();
    expect(afterLoss(store, T, { ...HERE, online: false })).toBe("ask");
    expect(store().getItem(RELOADED_KEY)).toBeNull();
    expect(afterLoss(store, T + 5000, HERE)).toBe("reload");
  });

  it("asks where the clock has been set back, rather than begin again", () => {
    const store = visit();
    afterLoss(store, T, HERE);
    expect(afterLoss(store, T - 86_400_000, HERE)).toBe("ask");
  });

  it("is loaded again without a question where the browser had kept it, as another page may have been for the same loss, and only once", () => {
    const store = visit();
    afterLoss(store, T, HERE);
    expect(afterLoss(store, T + 5000, { ...HERE, back: 10 })).toBe("reload");
    // It is a page of its own after that, and the time counts for it.
    expect(afterLoss(store, T + 10_000, HERE)).toBe("ask");
    expect(afterLoss(store, T + 10_000, { ...HERE, back: BACK_MS })).toBe("ask");
    expect(afterLoss(store, T + 10_000, { online: false, back: 10 })).toBe("ask");
    expect(afterLoss(refused, T, { ...HERE, back: 10 })).toBe("reload");
    expect(afterLoss(refused, T, HERE)).toBe("ask");
  });
});
