// The controls, shown to a new player over the first level they start: moving, running, jumping and
// acting. Each leaves once the player has done it, and all of them after a while. That they have been
// shown is kept on the device apart from any save, as the language is. Pure but for the storage it is
// given, so it can be tested. The screen is ../../ui/FirstControls.tsx.

import type { PreferenceStore } from "../language/preference";
import { STICK_RUN } from "../traversal/intent";

export const PARTS = ["move", "run", "jump", "act"] as const;
export type ControlPart = (typeof PARTS)[number];

/** Where it is kept that they have been shown, under the browser's local storage. */
export const CONTROLS_KEY = "vanahalv:controls";

/** How long they stay at most, counting only while Elli can move, in ms. */
export const CONTROLS_MOST_MS = 75_000;

const DIRECTIONS: ReadonlySet<string> = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const SHIFTS: ReadonlySet<string> = new Set(["ShiftLeft", "ShiftRight"]);

/** What the player does by holding `keys`: Shift runs only with a direction. What Act does is play's to say, since E beside nothing does nothing. */
export function doneByKeys(keys: ReadonlySet<string>): ControlPart[] {
  const moves = [...keys].some((k) => DIRECTIONS.has(k));
  return [...(moves ? (["move"] as const) : []), ...(moves && [...keys].some((k) => SHIFTS.has(k)) ? (["run"] as const) : []), ...(keys.has("Space") ? (["jump"] as const) : [])];
}

/** What the player does with the stick pushed so and the Jump button down or not. */
export function doneByTouch(stick: { x: number; y: number }, jump: boolean): ControlPart[] {
  const push = Math.hypot(stick.x, stick.y);
  return [...(push > 0 ? (["move"] as const) : []), ...(push >= STICK_RUN ? (["run"] as const) : []), ...(jump ? (["jump"] as const) : [])];
}

/** `done` with `more`, the same where there is nothing new. */
export function learnt(done: ReadonlySet<ControlPart>, more: readonly ControlPart[]): ReadonlySet<ControlPart> {
  return more.every((p) => done.has(p)) ? done : new Set([...done, ...more]);
}

/** Whether the player has been shown the controls on this device. Not where nothing can say, as in some private windows: then each page shows them once. */
export function knowsControls(store: PreferenceStore | null): boolean {
  try {
    return store?.getItem(CONTROLS_KEY) != null;
  } catch {
    return false;
  }
}

/** Keeps that they have been shown, if the storage takes it. Says whether it did. */
export function keepControls(store: PreferenceStore | null): boolean {
  if (!store) return false;
  try {
    store.setItem(CONTROLS_KEY, "shown");
    return true;
  } catch {
    return false;
  }
}
