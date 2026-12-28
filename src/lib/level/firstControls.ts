// The controls, shown to a new player over the first level they start: moving, running, jumping, acting,
// and turning a book's line into their language. Each leaves once the player has done it, and all of
// them after a while. The last comes again over every book until it has been done. Which of them the
// player knows is kept on the device apart from any save, as the language is. Pure but for the storage
// it is given, so it can be tested. The screen is ../../ui/FirstControls.tsx.

import type { PreferenceStore } from "../language/preference";
import { STICK_RUN } from "../traversal/intent";

export const PARTS = ["move", "run", "jump", "act", "translate"] as const;
export type ControlPart = (typeof PARTS)[number];
/** What Elli does herself: all but what the player does with a book's page. */
export const HERS: readonly ControlPart[] = PARTS.filter((p) => p !== "translate");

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

/** How long after the way to a book was offered and let go it counts as passed unread, and for how long Act then glows, in ms. */
export const PASSED_AFTER_MS = 900;
export const GLOWS_MS = 20_000;

/** What may be seen of the controls now. */
export interface Showing {
  /** What the player has done or knew before. */
  done: ReadonlySet<ControlPart>;
  /** Whether they have had their time. */
  late: boolean;
  /** Whether a book's page is up, and whether it has a line that turns. */
  page: "none" | "plain" | "turns";
  /** Whether she has gone past a book unread. */
  passed: boolean;
  input: "keys" | "touch";
}

/** Whether `part` is shown: over a page only how to turn its lines, and in play whatever is still to be done, with Act again once a book was passed by. */
export function shows(part: ControlPart, { done, late, page, passed, input }: Showing): boolean {
  if (page !== "none") return part === "translate" && page === "turns" && !done.has(part);
  if (part === "act" && passed) return true;
  // By touch each stands by its button, and a page's lines aren't there yet.
  if (part === "translate" && (input === "touch" || HERS.every((p) => done.has(p)))) return false;
  return !late && !done.has(part);
}

/** Which of the controls the player knows on this device. None where nothing can say, as in some private windows: then each page shows them. */
export function knownControls(store: PreferenceStore | null): ReadonlySet<ControlPart> {
  try {
    const kept = store?.getItem(CONTROLS_KEY) ?? "";
    // From before books were among them.
    if (kept === "shown") return new Set(HERS);
    return new Set(PARTS.filter((p) => kept.split(",").includes(p)));
  } catch {
    return new Set();
  }
}

/** Keeps that the player knows `parts` too, if the storage takes it. Says whether it did. */
export function keepControls(store: PreferenceStore | null, parts: Iterable<ControlPart>): boolean {
  if (!store) return false;
  try {
    const all = new Set([...knownControls(store), ...parts]);
    store.setItem(CONTROLS_KEY, PARTS.filter((p) => all.has(p)).join(","));
    return true;
  } catch {
    return false;
  }
}
