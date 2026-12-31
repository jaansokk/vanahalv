// TEMPORARY. Rough boxes and plain movements in place of made things and movements that aren't built yet.
// Whatever exists is used at once. This file goes when everything does.

import { placeMade, placePerson, type ObjectBox, type ObjectDef } from "@vanahalv/level";

type Placing = Omit<Parameters<typeof placeMade>[1], never>;

/** The made thing `made`, or if there is none yet, `boxes` in its place, with the states the level uses. */
export function thing(made: string, placing: Placing, boxes: readonly ObjectBox[], more: Partial<ObjectDef> = {}): ObjectDef {
  try {
    return { ...placeMade(made, placing).object, ...more };
  } catch {
    return { ...placing, boxes, ...more };
  }
}

/** The state `state` of the made thing, or `instead` until it has it. */
export function stateOf(made: string, state: string, instead: string): string {
  try {
    return placeMade(made, { id: "x", name: "x", location: "x", at: { x: 0, z: 0 } }).object.states?.includes(state) ? state : instead;
  } catch {
    return state;
  }
}

/** The movement `move` of the made person, or if it isn't built yet, `instead`. */
export function move(person: string, name: string, instead = "stand"): string {
  try {
    placePerson(person, name);
    return name;
  } catch {
    try {
      placePerson(person, instead);
      return instead;
    } catch {
      return "sit";
    }
  }
}

/** The made person, or one who stands in for him. */
export function person(made: string, instead: string): string {
  try {
    placePerson(made);
    return made;
  } catch {
    return instead;
  }
}
