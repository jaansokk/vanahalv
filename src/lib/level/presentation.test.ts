// How each failure shows: its phases, when Elli is put back, and when control returns, against the
// play draft's trial target of 1 to 2 seconds for an ordinary failure.
import { describe, expect, it } from "vitest";
import { failureTimeline, phaseAt } from "./presentation";

const names = (kind: Parameters<typeof failureTimeline>[0], repeat = false, reduced = false) => failureTimeline(kind, repeat, reduced).phases.map((p) => p.phase);

describe("a failure's showing", () => {
  it("returns from a slip or a capture within 1 to 2 seconds", () => {
    for (const kind of ["slip", "capture"] as const) {
      const t = failureTimeline(kind, false, false);
      expect(t.controlAt).toBeGreaterThanOrEqual(1000);
      expect(t.controlAt).toBeLessThanOrEqual(2000);
      expect(names(kind)).toEqual(["show", "close", "dark", "open"]);
    }
  });

  it("shows a consequence for longer before the restore", () => {
    const t = failureTimeline("consequence", false, false);
    expect(t.phases[0]).toEqual({ phase: "show", ms: 1400 });
    expect(t.restoreAt).toBeGreaterThan(failureTimeline("slip", false, false).restoreAt);
  });

  it("shows a dead end in full the first time: the stone, the close view, the eyes, the waking", () => {
    expect(names("dead-end")).toEqual(["sit", "look", "close", "dark", "open", "return"]);
    const t = failureTimeline("dead-end", false, false);
    expect(t.restoreAt).toBe(700 + 600 + 700);
    expect(t.controlAt).toBe(3700);
  });

  it("only blinks at a dead end met before", () => {
    const t = failureTimeline("dead-end", true, false);
    expect(names("dead-end", true)).toEqual(["show", "close", "dark", "open"]);
    expect(t.controlAt).toBeLessThan(1000);
  });

  it("goes straight to the dark after a mistake that a staged moment has shown already", () => {
    const [plain, played] = [false, true].map((was) => failureTimeline("capture", false, false, was));
    expect(played!.phases.map((p) => p.phase)).toEqual(["close", "dark", "open"]);
    expect(played!.restoreAt).toBeLessThan(plain!.restoreAt);
    expect(played!.controlAt - played!.restoreAt).toBe(plain!.controlAt - plain!.restoreAt);
  });

  it("moves no view under reduced motion", () => {
    expect(names("dead-end", false, true)).toEqual(["sit", "close", "dark", "open"]);
    expect(names("slip", false, true)).toEqual(["show", "close", "dark", "open"]);
  });

  it("knows its phase at any moment, and when it is over", () => {
    const t = failureTimeline("slip", false, false);
    expect(phaseAt(t, 0)).toEqual({ phase: "show", progress: 0 });
    expect(phaseAt(t, 510)).toMatchObject({ phase: "close", progress: 0.5 });
    expect(phaseAt(t, t.restoreAt)).toMatchObject({ phase: "dark", progress: 0 });
    expect(phaseAt(t, t.controlAt)).toBeNull();
  });
});
