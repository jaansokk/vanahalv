// The controls shown over a player's first level, as rules: what counts as having used each, and that
// they are shown once on a device.
import { describe, expect, it } from "vitest";
import type { PreferenceStore } from "../language/preference";
import { STICK_RUN } from "../traversal/intent";
import { CONTROLS_KEY, doneByKeys, doneByTouch, keepControls, knowsControls, learnt, type ControlPart } from "./firstControls";

const held = (...keys: string[]) => doneByKeys(new Set(keys));

function storage(): PreferenceStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) } as PreferenceStore & { data: Map<string, string> };
}
const refuses = { getItem: () => { throw new Error("storage refused"); }, setItem: () => { throw new Error("storage refused"); } } as unknown as PreferenceStore;

describe("using the controls", () => {
  it("on the keys is a direction to move, Shift with one to run, and Space to jump", () => {
    for (const key of ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]) expect(held(key)).toEqual(["move"]);
    expect(held("ShiftLeft")).toEqual([]);
    expect(held("ShiftRight", "KeyD")).toEqual(["move", "run"]);
    expect(held("Space")).toEqual(["jump"]);
    // E beside nothing does nothing, so play says when Act is done.
    expect(held("KeyE", "KeyM")).toEqual([]);
  });

  it("by touch is a push of the stick to move, a far one to run, and the Jump button", () => {
    expect(doneByTouch({ x: 0, y: 0 }, false)).toEqual([]);
    expect(doneByTouch({ x: 0.3, y: 0 }, false)).toEqual(["move"]);
    expect(doneByTouch({ x: 0, y: -STICK_RUN }, false)).toEqual(["move", "run"]);
    expect(doneByTouch({ x: 0, y: 0 }, true)).toEqual(["jump"]);
  });

  it("adds up, and is the same where nothing is new", () => {
    const some = learnt(new Set<ControlPart>(), ["move"]);
    expect([...some]).toEqual(["move"]);
    expect(learnt(some, ["move"])).toBe(some);
    expect(learnt(some, [])).toBe(some);
    expect([...learnt(some, ["run", "move"])]).toEqual(["move", "run"]);
  });
});

describe("that they have been shown", () => {
  it("is kept on the device, once", () => {
    const store = storage();
    expect(knowsControls(store)).toBe(false);
    expect(keepControls(store)).toBe(true);
    expect([...store.data.keys()]).toEqual([CONTROLS_KEY]);
    expect(knowsControls(store)).toBe(true);
  });

  it("is not known where storage is missing or refuses, and nothing breaks", () => {
    expect([knowsControls(null), keepControls(null)]).toEqual([false, false]);
    expect([knowsControls(refuses), keepControls(refuses)]).toEqual([false, false]);
  });
});
