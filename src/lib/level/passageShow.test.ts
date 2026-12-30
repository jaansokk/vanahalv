// When a passage just acted out shows, and what becomes of it when something takes its place.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPassageShow, PASSAGE_AFTER_MS, PASSAGE_LEAST_MS, PASSAGE_SEEN_MS } from "./passageShow";

const STAYS = 12000;
function show() {
  const seen: { shown: string | null } = { shown: null };
  const s = createPassageShow((id) => (seen.shown = id), () => STAYS);
  return { ...s, add: (...ids: string[]) => s.change((w) => [...w, ...ids]), shown: () => seen.shown };
}
const go = (ms: number) => void vi.advanceTimersByTime(ms);
const FREE = { putBy: false, staged: false, paused: false };
const BOOK = { ...FREE, putBy: true };
const STAGED = { ...FREE, staged: true };

describe("a passage just acted out", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] }));
  afterEach(() => void vi.useRealTimers());

  it("shows once its moment has been seen, for as long as it takes to read", () => {
    const s = show();
    s.add("a");
    go(PASSAGE_AFTER_MS - 1);
    expect(s.shown()).toBeNull();
    go(1);
    expect(s.shown()).toBe("a");
    go(STAYS - 1);
    expect(s.shown()).toBe("a");
    go(1);
    expect(s.shown()).toBeNull();
  });

  it("isn't put off by steps that enact nothing", () => {
    const s = show();
    s.add("a");
    go(2000);
    s.change((w) => [...w]);
    go(500);
    expect(s.shown()).toBe("a");
  });

  it("makes way sooner for one that waits, counting the time it had", () => {
    const s = show();
    s.add("a");
    go(PASSAGE_AFTER_MS + 4000);
    s.add("b");
    expect(s.shown()).toBe("a");
    go(PASSAGE_LEAST_MS - 4000);
    expect(s.shown()).toBe("b");
    go(STAYS);
    expect(s.shown()).toBeNull();
  });

  it("comes when it would have, though more is acted out before it does, and each of those after it", () => {
    const s = show();
    s.add("a");
    go(2000);
    s.add("b");
    go(PASSAGE_AFTER_MS - 2000);
    expect(s.shown()).toBe("a");
    s.hold(STAGED);
    s.add("c");
    s.hold(FREE);
    go(PASSAGE_AFTER_MS);
    expect(s.shown()).toBe("a");
    go(PASSAGE_LEAST_MS);
    expect(s.shown()).toBe("b");
    go(PASSAGE_LEAST_MS);
    expect(s.shown()).toBe("c");
  });

  it("isn't shown again once a moment has cut it short, if it was there long enough to be taken in", () => {
    for (const [seen, after] of [[PASSAGE_SEEN_MS - 100, "a"], [PASSAGE_SEEN_MS + 100, "b"]] as const) {
      const s = show();
      s.add("a");
      go(PASSAGE_AFTER_MS + seen);
      s.hold(STAGED);
      s.add("b");
      s.hold(FREE);
      go(PASSAGE_AFTER_MS);
      expect(s.shown(), `${seen}`).toBe(after);
    }
  });

  it("gives way where another comes first, whose moment is seen first too", () => {
    const s = show();
    s.add("a");
    go(PASSAGE_AFTER_MS + 1000);
    s.change(() => ["b"]);
    expect(s.shown()).toBeNull();
    go(PASSAGE_AFTER_MS);
    expect(s.shown()).toBe("b");
  });

  it("gives way to the next at once when it is closed", () => {
    const s = show();
    s.add("a", "b");
    go(PASSAGE_AFTER_MS + 100);
    s.close();
    expect(s.shown()).toBe("b");
    s.close();
    expect(s.shown()).toBeNull();
  });

  it.each([["a moment", STAGED], ["a book", BOOK]])("comes back after %s that cut it short, and not after one if it had its time", (_, held) => {
    for (const [had, after] of [[1000, "a"], [8000, null]] as const) {
      const s = show();
      s.add("a");
      go(PASSAGE_AFTER_MS + had);
      s.hold(held);
      expect(s.shown()).toBeNull();
      go(30000);
      s.hold(FREE);
      go(PASSAGE_AFTER_MS);
      expect(s.shown()).toBe(after);
    }
  });

  it("uses no time up behind the menu, and has the rest of it after", () => {
    const s = show();
    s.add("a");
    go(PASSAGE_AFTER_MS + 8000);
    s.hold({ ...FREE, paused: true });
    expect(s.shown()).toBeNull();
    go(60000);
    s.hold(FREE);
    go(PASSAGE_AFTER_MS);
    expect(s.shown()).toBe("a");
    go(STAYS - 8000 - 1);
    expect(s.shown()).toBe("a");
    go(1);
    expect(s.shown()).toBeNull();
  });

  it("has all its time again in a new playthrough", () => {
    const s = show();
    s.add("a");
    go(PASSAGE_AFTER_MS + STAYS);
    s.clear();
    s.add("a");
    go(PASSAGE_AFTER_MS + STAYS - 1);
    expect(s.shown()).toBe("a");
    s.clear();
    expect(s.shown()).toBeNull();
    go(60000);
    expect(s.shown()).toBeNull();
  });

  it("comes at once where a moment speaks it, in place of the rest, and goes on after the moment", () => {
    const s = show();
    s.add("a", "b");
    s.hold(STAGED);
    s.speak("c");
    expect(s.shown()).toBe("c");
    s.hold(FREE);
    go(STAYS - 1);
    expect(s.shown()).toBe("c");
    go(1);
    expect(s.shown()).toBeNull();
  });

  it("goes on where it was when the menu closes over the moment that speaks it, however long it had shown", () => {
    for (const had of [1000, PASSAGE_SEEN_MS + 1000]) {
      const s = show();
      s.speak("c");
      s.hold(STAGED);
      go(had);
      s.hold({ ...STAGED, paused: true });
      expect(s.shown(), `${had}`).toBeNull();
      go(60000);
      s.hold(STAGED);
      expect(s.shown(), `${had}`).toBe("c");
      go(STAYS - had - 1);
      expect(s.shown(), `${had}`).toBe("c");
      go(1);
      expect(s.shown(), `${had}`).toBeNull();
    }
  });

  it("isn't taken for the words of a later moment, which began without it on the screen", () => {
    const s = show();
    s.hold(STAGED);
    s.speak("c");
    s.hold(FREE);
    go(1000);
    s.hold(BOOK);
    s.hold(FREE);
    s.hold(STAGED);
    go(60000);
    expect(s.shown()).toBeNull();
    s.hold(FREE);
    go(PASSAGE_AFTER_MS);
    expect(s.shown()).toBe("c");
  });
});
