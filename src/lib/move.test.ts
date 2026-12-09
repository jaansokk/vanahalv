import { describe, expect, it } from "vitest";
import { MOVE_FADE_MS, MOVE_READ_MS, MOVE_SETTLE_MS, easeStep, holdStep, moveLine, movesBetweenScenes, settleFor, untilDark } from "./move";

describe("the move between scenes", () => {
  it("comes with a goal and an exit, not with a pick or the answer about the final tale", () => {
    expect(movesBetweenScenes("goal")).toBe(true);
    expect(movesBetweenScenes("exit")).toBe(true);
    expect(movesBetweenScenes("pick")).toBe(false);
    expect(movesBetweenScenes("arrive")).toBe(false);
  });

  it("says the first tale is on its way after a goal, and the next after an exit", () => {
    expect(moveLine("goal")).toBe("Finding the first tale…");
    expect(moveLine("exit")).toBe("Finding the next tale…");
  });

  it("plays even an answer that came at once only after the screen has faded out", () => {
    expect(untilDark(1000, 1000)).toBe(MOVE_FADE_MS);
    expect(untilDark(1000, 1000 + MOVE_FADE_MS / 2)).toBe(MOVE_FADE_MS / 2);
  });

  it("plays a slow answer as soon as it comes", () => {
    expect(untilDark(1000, 1000 + MOVE_FADE_MS)).toBe(0);
    expect(untilDark(1000, 61_000)).toBe(0);
  });

  it("eases the world between screens, and cuts to the next scene while it settles under the veil", () => {
    const k = easeStep(1 / 60, 3.2, false);
    expect(k).toBeGreaterThan(0);
    expect(k).toBeLessThan(0.1);
    expect(easeStep(1 / 60, 3.2, true)).toBe(1);
  });

  it("holds the veil long enough to read a new reading of the goal meter, and only settles without one", () => {
    expect(settleFor(true)).toBe(MOVE_READ_MS);
    expect(settleFor(false)).toBe(MOVE_SETTLE_MS);
    expect(MOVE_READ_MS).toBeGreaterThan(MOVE_FADE_MS);
  });

  it("counts the hold only while the page is shown, so time away in another tab doesn't count", () => {
    let hold = { left: MOVE_READ_MS, at: 0, shown: true };
    hold = holdStep(hold, 1000, false);
    expect(hold).toEqual({ left: MOVE_READ_MS - 1000, at: 1000, shown: false });
    // An hour in another tab.
    hold = holdStep(hold, 3_601_000, true);
    expect(hold.left).toBe(MOVE_READ_MS - 1000);
    hold = holdStep(hold, 3_602_500, true);
    expect(hold.left).toBe(MOVE_READ_MS - 2500);
  });
});
