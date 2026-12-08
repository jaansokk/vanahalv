import { describe, expect, it } from "vitest";
import { MOVE_FADE_MS, easeStep, moveLine, movesBetweenScenes, untilDark } from "./move";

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
});
