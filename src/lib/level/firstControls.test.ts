// The controls shown over a player's first level, as rules: what counts as having used each, and that
// they are shown once on a device.
import { describe, expect, it } from "vitest";
import type { PreferenceStore } from "../language/preference";
import { STICK_RUN } from "../traversal/intent";
import { CONTROLS_KEY, doneByKeys, doneByTouch, HERS, keepControls, knownControls, learnt, PARTS, shows, type ControlPart, type Showing } from "./firstControls";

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

describe("what is seen of the controls", () => {
  const now = (how: Partial<Showing> = {}) => {
    const showing: Showing = { done: new Set(), late: false, page: "none", passed: false, input: "keys", ...how };
    return PARTS.filter((p) => shows(p, showing));
  };

  it("is all that is still to be done, for a while", () => {
    expect(now()).toEqual([...PARTS]);
    expect(now({ done: new Set<ControlPart>(["move", "jump"]) })).toEqual(["run", "act", "translate"]);
    expect(now({ late: true })).toEqual([]);
    // Turning a line has nothing to stand by on a touch screen before a page is up, nor alone on the keys.
    expect(now({ input: "touch" })).toEqual([...HERS]);
    expect(now({ done: new Set(HERS) })).toEqual([]);
  });

  it("is how to turn a line over a page, until the player has turned one", () => {
    for (const input of ["keys", "touch"] as const) {
      expect(now({ page: "turns", input })).toEqual(["translate"]);
      expect(now({ page: "turns", input, late: true, done: new Set(HERS) })).toEqual(["translate"]);
      expect(now({ page: "turns", input, done: new Set(PARTS) })).toEqual([]);
      expect(now({ page: "plain", input })).toEqual([]);
    }
  });

  it("is Act again once she has gone past a book unread", () => {
    expect(now({ passed: true, done: new Set(HERS) })).toEqual(["act"]);
    expect(now({ passed: true, late: true, input: "touch" })).toEqual(["act"]);
    expect(now({ passed: true, page: "plain" })).toEqual([]);
  });
});

describe("what the player knows", () => {
  it("is kept on the device, and adds up", () => {
    const store = storage();
    expect([...knownControls(store)]).toEqual([]);
    expect(keepControls(store, HERS)).toBe(true);
    expect([...store.data.keys()]).toEqual([CONTROLS_KEY]);
    expect([...knownControls(store)]).toEqual([...HERS]);
    expect(keepControls(store, ["translate"])).toBe(true);
    expect([...knownControls(store)]).toEqual([...PARTS]);
  });

  it("is all but turning a line where it was kept before that was among them", () => {
    const store = storage();
    store.data.set(CONTROLS_KEY, "shown");
    expect([...knownControls(store)]).toEqual([...HERS]);
  });

  it("is nothing where storage is missing or refuses, and nothing breaks", () => {
    expect([[...knownControls(null)], keepControls(null, HERS)]).toEqual([[], false]);
    expect([[...knownControls(refuses)], keepControls(refuses, HERS)]).toEqual([[], false]);
  });
});
