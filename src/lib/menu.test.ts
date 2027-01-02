import { describe, expect, it } from "vitest";
import { escapeAction, focusAcross, isMenuKey, leaveFor, menuItems, moveFocus, opensOn, type Box, type KeyPress, type Layers } from "./menu";

const playing: Layers = { gallery: false, moving: false, menu: null, overlay: false };

describe("escapeAction", () => {
  it("opens the menu during play, and resumes from its list", () => {
    expect(escapeAction(playing)).toBe("open");
    expect(escapeAction({ ...playing, menu: "list" })).toBe("resume");
  });

  it("closes an open overlay, such as the excerpt, before it opens the menu", () => {
    expect(escapeAction({ ...playing, overlay: true })).toBe("close-overlay");
  });

  it("goes back to the list from the controls and from the question before dreaming again", () => {
    expect(escapeAction({ ...playing, menu: "controls" })).toBe("back");
    expect(escapeAction({ ...playing, menu: "leave" })).toBe("back");
    expect(escapeAction({ ...playing, menu: "controls", overlay: true })).toBe("back");
  });

  it("does nothing over the gallery, which closes on Esc itself, or during a move", () => {
    expect(escapeAction({ ...playing, gallery: true })).toBe("none");
    expect(escapeAction({ ...playing, moving: true })).toBe("none");
    expect(escapeAction({ ...playing, moving: true, overlay: true })).toBe("none");
  });
});

describe("isMenuKey", () => {
  const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({ key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...extra });

  it("takes Esc and P, in either case", () => {
    for (const key of ["Escape", "p", "P"]) expect(isMenuKey(press(key), false, false)).toBe(true);
    for (const key of ["e", "m", " ", "Enter", "1"]) expect(isMenuKey(press(key), false, false)).toBe(false);
  });

  it("leaves P to a text field, but not Esc", () => {
    expect(isMenuKey(press("p"), true, false)).toBe(false);
    expect(isMenuKey(press("Escape"), true, false)).toBe(true);
  });

  it("leaves Esc to the browser in fullscreen, which leaves it, but not P", () => {
    expect(isMenuKey(press("Escape"), false, true)).toBe(false);
    expect(isMenuKey(press("p"), false, true)).toBe(true);
  });

  it("counts a key held down once, and leaves shortcuts such as printing alone", () => {
    expect(isMenuKey(press("Escape", { repeat: true }), false, false)).toBe(false);
    for (const mod of ["ctrlKey", "metaKey", "altKey"] as const) expect(isMenuKey(press("p", { [mod]: true }), false, false)).toBe(false);
  });
});

describe("opensOn", () => {
  it("opens the menu when the player leaves fullscreen, on any screen", () => {
    expect(opensOn("fullscreen", playing, "scene")).toBe(true);
    expect(opensOn("fullscreen", playing, "dream")).toBe(true);
  });

  it("opens it when the player switches windows in a scene, not in the dream or on the ending", () => {
    expect(opensOn("blur", playing, "scene")).toBe(true);
    expect(opensOn("blur", playing, "dream")).toBe(false);
  });

  it("opens nothing over the gallery or a move, and leaves an open menu as it is", () => {
    for (const away of ["fullscreen", "blur"] as const) {
      expect(opensOn(away, { ...playing, gallery: true }, "scene")).toBe(false);
      expect(opensOn(away, { ...playing, moving: true }, "scene")).toBe(false);
      expect(opensOn(away, { ...playing, menu: "controls" }, "scene")).toBe(false);
    }
  });

  it("opens over an overlay, which stays open under the menu", () => {
    expect(opensOn("blur", { ...playing, overlay: true }, "scene")).toBe(true);
  });
});

describe("leaveFor", () => {
  it("dreams again from a walk under way, and goes back to the dream from a clearing with none", () => {
    expect(leaveFor("scene", "scene")).toBe("walk");
    expect(leaveFor("scene", "dream")).toBe("clearing");
    expect(leaveFor("scene", null)).toBe("clearing");
    expect(leaveFor("scene", "over")).toBe("clearing");
  });

  it("offers no way back on the dream or the ending, which have their own", () => {
    for (const phase of ["dream", "scene", "over", null] as const) expect(leaveFor("dream", phase)).toBeNull();
  });
});

describe("menuItems", () => {
  it("lists Resume, the controls, the language, fullscreen and the way back to the dream, in that order", () => {
    expect(menuItems("walk", true)).toEqual(["resume", "controls", "language", "fullscreen", "leave"]);
  });

  it("leaves out fullscreen where the browser has none, and the way back outside a scene", () => {
    expect(menuItems(null, false)).toEqual(["resume", "controls", "language"]);
    expect(menuItems("clearing", false)).toEqual(["resume", "controls", "language", "leave"]);
  });

  it("gives a level its passages and the language, and no card of the walk's controls", () => {
    expect(menuItems(null, true, { controls: false, readings: true })).toEqual(["resume", "readings", "language", "fullscreen"]);
    expect(menuItems(null, false, { controls: false, readings: false })).toEqual(["resume", "language"]);
  });

  it("gives a level under way its way back to the last checkpoint and a fresh start", () => {
    expect(menuItems("level", true, { controls: false, readings: true, checkpoint: true })).toEqual(["resume", "readings", "checkpoint", "language", "fullscreen", "leave"]);
    // Once it has ended, the ending offers the next playthrough instead.
    expect(menuItems(null, false, { controls: false, readings: true, checkpoint: false })).toEqual(["resume", "readings", "language"]);
    // In a dream, last, the way back to the camp.
    expect(menuItems(null, false, { controls: false, readings: false, records: true })).toEqual(["resume", "language", "records"]);
    expect(menuItems(null, true, { controls: true, readings: false, app: true })).toEqual(["resume", "controls", "language", "app", "fullscreen"]);
    expect(menuItems("level", false, { controls: true, readings: false, checkpoint: true, camp: true })).toEqual(["resume", "checkpoint", "controls", "language", "leave", "camp"]);
  });
});

describe("moveFocus", () => {
  it("moves down and up through the buttons, round from the ends", () => {
    expect(moveFocus("ArrowDown", 0, 3)).toBe(1);
    expect(moveFocus("ArrowDown", 2, 3)).toBe(0);
    expect(moveFocus("ArrowUp", 0, 3)).toBe(2);
    expect(moveFocus("ArrowUp", 2, 3)).toBe(1);
  });

  it("starts at the first or the last when no button has the focus, and jumps to either with Home and End", () => {
    expect(moveFocus("ArrowDown", -1, 3)).toBe(0);
    expect(moveFocus("ArrowUp", -1, 3)).toBe(2);
    expect(moveFocus("Home", 2, 3)).toBe(0);
    expect(moveFocus("End", 0, 3)).toBe(2);
  });

  it("goes round with Tab, and back with Shift+Tab, rather than out of the menu", () => {
    expect(moveFocus("Tab", 0, 3)).toBe(1);
    expect(moveFocus("Tab", 2, 3)).toBe(0);
    expect(moveFocus("Tab", 0, 3, true)).toBe(2);
    expect(moveFocus("Tab", 0, 1)).toBe(0);
    expect(moveFocus("Tab", 0, 1, true)).toBe(0);
  });

  it("leaves other keys, and a view with no buttons, alone", () => {
    expect(moveFocus("Enter", 0, 3)).toBeNull();
    expect(moveFocus("ArrowDown", -1, 0)).toBeNull();
    expect(moveFocus("Tab", -1, 0)).toBeNull();
  });
});

describe("focusAcross", () => {
  /** A button `wide` across its column's middle `x`, in row `row`. */
  const at = (x: number, row: number, wide = 100): Box => ({ left: x - wide / 2, right: x + wide / 2, top: row * 40, bottom: row * 40 + 38 });
  // Seven items of several widths, as they stand in two columns: 0 to 3, and 4 to 6.
  const list = [at(100, 0, 60), at(100, 1), at(100, 2, 180), at(100, 3), at(300, 0), at(300, 1, 160), at(300, 2)];

  it("goes to the other column of a long list on a low screen, and back", () => {
    expect(focusAcross("ArrowRight", 1, list)).toBe(5);
    expect(focusAcross("ArrowLeft", 5, list)).toBe(1);
    expect(focusAcross("ArrowRight", 0, list)).toBe(4);
  });

  it("goes to the nearest row where there is none beside it", () => {
    expect(focusAcross("ArrowRight", 3, list)).toBe(6);
  });

  it("goes between two buttons side by side, and nowhere past them", () => {
    const two = [at(100, 0), at(220, 0)];
    expect(focusAcross("ArrowRight", 0, two)).toBe(1);
    expect(focusAcross("ArrowRight", 1, two)).toBeNull();
    expect(focusAcross("ArrowLeft", 0, two)).toBeNull();
  });

  it("leaves a list in one column, other keys, and a view with nothing chosen alone", () => {
    expect(focusAcross("ArrowRight", 1, list.slice(0, 4))).toBeNull();
    expect(focusAcross("ArrowDown", 1, list)).toBeNull();
    expect(focusAcross("ArrowRight", -1, list)).toBeNull();
  });
});
