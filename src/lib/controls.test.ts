import { describe, expect, it } from "vitest";
import { ISO_OFFSET, SIDE_OFFSET, SIDE_PLANE_Z, cameraPose, elliTakesKey, isTyping, moveDirection, pressesFocusedButton, readInput, selectTakesKey, showsKeyboardFocus, type Input } from "./controls";

const none: Input = { up: false, down: false, left: false, right: false, jump: false };

describe("moveDirection", () => {
  it("stands still without input", () => {
    expect(moveDirection(none, "iso")).toEqual({ x: 0, z: 0 });
    expect(moveDirection(none, "side")).toEqual({ x: 0, z: 0 });
  });

  it("moves away from the camera on up in the isometric view", () => {
    const d = moveDirection({ ...none, up: true }, "iso");
    // The camera sits at +x +z, so away from it is -x -z.
    expect(d.x).toBeLessThan(0);
    expect(d.z).toBeLessThan(0);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
  });

  it("moves along screen right, perpendicular to forward", () => {
    const f = moveDirection({ ...none, up: true }, "iso");
    const r = moveDirection({ ...none, right: true }, "iso");
    expect(f.x * r.x + f.z * r.z).toBeCloseTo(0);
  });

  it("keeps diagonals at unit speed", () => {
    const d = moveDirection({ ...none, up: true, right: true }, "iso");
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
  });

  it("only moves along x in the side view", () => {
    expect(moveDirection({ ...none, up: true }, "side")).toEqual({ x: 0, z: 0 });
    expect(moveDirection({ ...none, right: true, up: true }, "side")).toEqual({ x: 1, z: 0 });
    expect(moveDirection({ ...none, left: true }, "side")).toEqual({ x: -1, z: 0 });
  });
});

describe("readInput", () => {
  it("maps WASD, arrows and space", () => {
    expect(readInput(new Set(["KeyW", "ArrowLeft", "Space"]))).toEqual({
      up: true,
      down: false,
      left: true,
      right: false,
      jump: true,
    });
  });
});

describe("isTyping", () => {
  it("is true in a text field, so the game's keys leave the press alone", () => {
    expect(isTyping({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
  });

  it("is false on the page, a button or nothing", () => {
    expect(isTyping(null)).toBe(false);
    expect(isTyping({ tagName: "BUTTON", isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isTyping({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
    expect(isTyping({} as EventTarget)).toBe(false);
  });
});

describe("elliTakesKey", () => {
  const body = { tagName: "BODY" } as unknown as EventTarget;
  const button = { tagName: "BUTTON" } as unknown as EventTarget;
  const field = { tagName: "TEXTAREA" } as unknown as EventTarget;

  it("takes keys in a scene, wherever focus is but a text field", () => {
    expect(elliTakesKey(true, body)).toBe(true);
    expect(elliTakesKey(true, button)).toBe(true);
    expect(elliTakesKey(true, field)).toBe(false);
  });

  it("leaves every key alone while Elli can't move, so buttons and scrolling work on the ending", () => {
    expect(elliTakesKey(false, body)).toBe(false);
    expect(elliTakesKey(false, button)).toBe(false);
  });

  it("leaves Space to a button the keyboard put the focus on, but jumps from one clicked with the mouse", () => {
    expect(elliTakesKey(true, button, "Space", true)).toBe(false);
    expect(elliTakesKey(true, button, "KeyD", true)).toBe(true);
    expect(elliTakesKey(true, button, "Space", false)).toBe(true);
    expect(elliTakesKey(true, body, "Space", true)).toBe(true);
  });

  it("leaves the arrows, Space and Enter to a focused drop-down menu, and walks on WASD", () => {
    const select = { tagName: "SELECT" } as unknown as EventTarget;
    for (const code of ["ArrowDown", "ArrowUp", "Space", "Enter"]) expect(elliTakesKey(true, select, code)).toBe(false);
    for (const code of ["KeyW", "KeyD", "KeyE", "ShiftLeft"]) expect(elliTakesKey(true, select, code)).toBe(true);
    expect(elliTakesKey(true, body, "ArrowDown")).toBe(true);
  });
});

describe("selectTakesKey", () => {
  it("is a key a drop-down menu uses, on a drop-down menu only", () => {
    const select = { tagName: "SELECT" } as unknown as EventTarget;
    expect(selectTakesKey(select, "ArrowLeft")).toBe(true);
    expect(selectTakesKey(select, "End")).toBe(true);
    expect(selectTakesKey(select, "KeyA")).toBe(false);
    expect(selectTakesKey({ tagName: "BUTTON" } as unknown as EventTarget, "ArrowLeft")).toBe(false);
    expect(selectTakesKey(null, "ArrowLeft")).toBe(false);
  });
});

describe("pressesFocusedButton", () => {
  const button = { tagName: "BUTTON" } as unknown as EventTarget;

  it("is Space on a button the keyboard focused, and nothing else", () => {
    expect(pressesFocusedButton(button, "Space", true)).toBe(true);
    expect(pressesFocusedButton(button, "Space", false)).toBe(false);
    expect(pressesFocusedButton(button, "Enter", true)).toBe(false);
    expect(pressesFocusedButton({ tagName: "DIV" } as unknown as EventTarget, "Space", true)).toBe(false);
    expect(pressesFocusedButton(null, "Space", true)).toBe(false);
  });
});

describe("showsKeyboardFocus", () => {
  it("reads :focus-visible, and counts a browser that doesn't know it as showing none", () => {
    expect(showsKeyboardFocus({ matches: (s: string) => s === ":focus-visible" } as unknown as EventTarget)).toBe(true);
    expect(showsKeyboardFocus({ matches: () => false } as unknown as EventTarget)).toBe(false);
    const old = { matches: () => { throw new SyntaxError("unknown pseudo-class"); } } as unknown as EventTarget;
    expect(showsKeyboardFocus(old)).toBe(false);
    expect(showsKeyboardFocus(null)).toBe(false);
  });
});

describe("cameraPose", () => {
  const p = { x: 4, y: 0.78, z: -3 };

  it("keeps the side camera on the lane's plane whatever the player's z", () => {
    const pose = cameraPose("side", p);
    expect(pose.position.z).toBe(SIDE_PLANE_Z + SIDE_OFFSET.z);
    expect(pose.target.z).toBe(SIDE_PLANE_Z);
    expect(pose.position.x).toBe(p.x);
  });

  it("offsets the isometric camera from the player", () => {
    const pose = cameraPose("iso", p);
    expect(pose.position.x).toBe(p.x + ISO_OFFSET.x);
    expect(pose.position.z).toBe(p.z + ISO_OFFSET.z);
  });

  it("uses a perspective field of view that is narrow but not flat", () => {
    for (const view of ["iso", "side"] as const) {
      const { fov } = cameraPose(view, p);
      expect(fov).toBeGreaterThanOrEqual(30);
      expect(fov).toBeLessThanOrEqual(45);
    }
  });
});
