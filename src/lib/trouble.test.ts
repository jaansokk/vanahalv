import { describe, expect, it } from "vitest";
import { movedOn, troubleOfStatus, troubleText, type Call, type TroubleKind } from "./trouble";

describe("troubleOfStatus", () => {
  it("reads a session the service doesn't know as lost, and a proxy without the service as unreachable", () => {
    expect(troubleOfStatus(404)).toBe("lost");
    for (const status of [502, 503, 504]) expect(troubleOfStatus(status)).toBe("unreachable");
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
  const kinds: TroubleKind[] = ["lost", "unreachable", "failed"];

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
    expect(troubleText("lost", "exit")).toEqual({ message: "The game was restarted, and this walk was lost.", retry: false, dreamAgain: true });
    expect(troubleText("lost", "goal")).toMatchObject({ retry: false, dreamAgain: true });
  });

  it("offers to try again, or to dream again, when the walk is still there", () => {
    expect(troubleText("unreachable", "pick")).toEqual({ message: "The tales can’t be reached right now.", retry: true, dreamAgain: true });
    expect(troubleText("failed", "exit")).toEqual({ message: "The next tale couldn’t be opened.", retry: true, dreamAgain: true });
    expect(troubleText("failed", "goal")).toMatchObject({ message: "The first tale couldn’t be opened.", retry: true, dreamAgain: true });
  });

  it("leaves dreaming again to the ending's own button", () => {
    expect(troubleText("lost", "arrive")).toEqual({ message: "The game was restarted, so your answer couldn’t be kept.", retry: false, dreamAgain: false });
    expect(troubleText("unreachable", "arrive")).toMatchObject({ retry: true, dreamAgain: false });
    expect(troubleText("failed", "arrive")).toMatchObject({ message: "Your answer couldn’t be kept.", retry: true, dreamAgain: false });
  });
});
