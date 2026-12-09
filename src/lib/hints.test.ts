import { describe, expect, it } from "vitest";
import { controlsGuide } from "./dev";
import { HINT_LINES, MORE_HINT_MS, NO_PROGRESS, hintStep, learn } from "./hints";

describe("hintStep", () => {
  it("shows the keys to walk and to open the menu until Elli first walks", () => {
    expect(hintStep(NO_PROGRESS, 0)).toBe("walk");
    expect(hintStep(NO_PROGRESS, 600_000)).toBe("walk");
    expect(hintStep({ ...NO_PROGRESS, ran: true, jumped: true }, 0)).toBe("walk");
  });

  it("then shows the keys to run and jump for a while", () => {
    const walked = { ...NO_PROGRESS, walkedAt: 1_000 };
    expect(hintStep(walked, 1_000)).toBe("more");
    expect(hintStep(walked, 1_000 + MORE_HINT_MS - 1)).toBe("more");
    expect(hintStep(walked, 1_000 + MORE_HINT_MS)).toBe("done");
  });

  it("is done sooner once Elli has both run and jumped", () => {
    expect(hintStep({ walkedAt: 1_000, ran: true, jumped: false }, 1_500)).toBe("more");
    expect(hintStep({ walkedAt: 1_000, ran: true, jumped: true }, 1_500)).toBe("done");
  });
});

describe("learn", () => {
  it("notes when Elli first walks, by WASD or the arrows, and keeps that time", () => {
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
      expect(learn(NO_PROGRESS, code, 42, "iso").walkedAt).toBe(42);
    }
    const walked = learn(NO_PROGRESS, "KeyD", 42, "iso");
    expect(learn(walked, "KeyW", 99, "iso")).toBe(walked);
  });

  it("counts only left and right as walking in the side view, where up and down don't move her", () => {
    for (const code of ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"]) expect(learn(NO_PROGRESS, code, 42, "side").walkedAt).toBe(42);
    for (const code of ["KeyW", "KeyS", "ArrowUp", "ArrowDown"]) expect(learn(NO_PROGRESS, code, 42, "side")).toBe(NO_PROGRESS);
  });

  it("notes running with either Shift and jumping with Space", () => {
    expect(learn(NO_PROGRESS, "ShiftLeft", 0, "iso").ran).toBe(true);
    expect(learn(NO_PROGRESS, "ShiftRight", 0, "side").ran).toBe(true);
    expect(learn(NO_PROGRESS, "Space", 0, "side").jumped).toBe(true);
  });

  it("learns nothing from other keys", () => {
    for (const code of ["KeyE", "Digit1", "Escape", "KeyP", "KeyV"]) expect(learn(NO_PROGRESS, code, 0, "iso")).toBe(NO_PROGRESS);
  });
});

describe("HINT_LINES", () => {
  it("names lines of the controls guide a player sees", () => {
    const ids = new Set(controlsGuide(false).map((line) => line.id));
    for (const line of [...HINT_LINES.walk, ...HINT_LINES.more]) expect(ids.has(line)).toBe(true);
  });
});
