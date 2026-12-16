import { describe, expect, it } from "vitest";
import { UNREACHABLE, movedOn, startText, troubleOfStatus, troubleText, waitOf, type Call, type TroubleKind } from "./trouble";

describe("troubleOfStatus", () => {
  it("reads a session the service doesn't know as lost, and a proxy without the service as unreachable", () => {
    expect(troubleOfStatus(404)).toBe("lost");
    for (const status of [502, 503, 504]) expect(troubleOfStatus(status)).toBe("unreachable");
  });

  it("reads a call past the service's limits as resting", () => {
    expect(troubleOfStatus(429)).toBe("resting");
  });

  it("leaves a refusal to the service's view of the walk", () => {
    for (const status of [409, 422, 500]) expect(troubleOfStatus(status)).toBeNull();
  });
});

describe("movedOn", () => {
  it("is still where it was when the view stands where the call was made", () => {
    expect(movedOn({ phase: "dream", index: null }, { phase: "dream" })).toBe(false);
    expect(movedOn({ phase: "scene", index: 2 }, { phase: "scene", index: 2 })).toBe(false);
    expect(movedOn({ phase: "over", index: 4, asking: true }, { phase: "over", index: 4, asking: true })).toBe(false);
  });

  it("has moved on when the walk ended at an exit, or went on without the answer", () => {
    expect(movedOn({ phase: "over", index: 2, asking: true }, { phase: "scene", index: 2 })).toBe(true);
    expect(movedOn({ phase: "scene", index: 3 }, { phase: "scene", index: 2 })).toBe(true);
    expect(movedOn({ phase: "scene", index: 0 }, { phase: "dream" })).toBe(true);
    expect(movedOn({ phase: "over", index: 4, asking: false }, { phase: "over", index: 4, asking: true })).toBe(true);
  });
});

describe("troubleText", () => {
  const calls: Call[] = ["goal", "pick", "exit", "arrive"];
  const kinds: TroubleKind[] = ["lost", "unreachable", "resting", "failed"];

  it("says what happened in plain words, never a request, a status or the service's own words", () => {
    for (const kind of kinds) {
      for (const call of calls) {
        const { message } = troubleText(kind, call);
        expect(message).toMatch(/^[A-Z][^/{}]*\.$/);
        expect(message).not.toMatch(/\d{3}|session|api|error/i);
      }
    }
  });

  it("offers to dream again when a lost walk can't go on, and nothing to try again", () => {
    expect(troubleText("lost", "exit")).toEqual({ message: "This walk was left too long, or the game was restarted, so it can’t go on.", retry: false, dreamAgain: true });
    expect(troubleText("lost", "goal")).toMatchObject({ retry: false, dreamAgain: true });
  });

  it("offers to try again, or to dream again, when the walk is still there", () => {
    expect(troubleText("unreachable", "pick")).toEqual({ message: "The tales can’t be reached right now.", retry: true, dreamAgain: true });
    expect(troubleText("failed", "exit")).toEqual({ message: "The next tale couldn’t be opened.", retry: true, dreamAgain: true });
    expect(troubleText("failed", "goal")).toMatchObject({ message: "The first tale couldn’t be opened.", retry: true, dreamAgain: true });
  });

  it("says the tales are resting and when to come back, with the same ways on", () => {
    const at = (wait: number | null) => troubleText("resting", "exit", wait).message;
    expect(troubleText("resting", "exit", 42)).toEqual({ message: "The tales are resting. Come back in a minute.", retry: true, dreamAgain: true });
    expect(at(60)).toBe("The tales are resting. Come back in a minute.");
    expect(at(61)).toBe("The tales are resting. Come back in about 2 minutes.");
    expect(at(3000)).toBe("The tales are resting. Come back in about 50 minutes.");
    expect(at(3600)).toBe("The tales are resting. Come back in about an hour.");
    expect(at(5 * 3600)).toBe("The tales are resting. Come back in about 5 hours.");
    expect(at(null)).toBe("The tales are resting. Come back a little later.");
    expect(troubleText("resting", "arrive", 42)).toMatchObject({ retry: true, dreamAgain: false });
  });

  it("leaves dreaming again to the ending's own button", () => {
    expect(troubleText("lost", "arrive")).toEqual({ message: "This walk was left too long, or the game was restarted, so your answer couldn’t be kept.", retry: false, dreamAgain: false });
    expect(troubleText("unreachable", "arrive")).toMatchObject({ retry: true, dreamAgain: false });
    expect(troubleText("failed", "arrive")).toMatchObject({ message: "Your answer couldn’t be kept.", retry: true, dreamAgain: false });
  });
});

describe("startText", () => {
  it("says when to come back if the service is resting, and otherwise that the tales can't be reached", () => {
    expect(startText("resting", 1200)).toBe("The tales are resting. Come back in about 20 minutes.");
    expect(startText("unreachable")).toBe(UNREACHABLE);
    expect(startText("failed")).toBe(UNREACHABLE);
  });
});

describe("waitOf", () => {
  it("reads the seconds to wait, and nothing else", () => {
    expect(waitOf("1200")).toBe(1200);
    for (const header of [null, "", "soon", "-5", "Wed, 16 Dec 2026 12:00:00 GMT"]) expect(waitOf(header)).toBeNull();
  });
});
