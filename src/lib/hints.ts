// The hints that stand in for the controls bar. In the first scene a player plays, the keys to walk
// and to open the menu show until Elli first walks. Then the keys to run and jump show, until both
// have been used or a while has passed, and none shows again. E shows by the figure, as the stage
// says (`./stage`). Every key is on the menu's card of controls. Pure, so it can be tested.

/** Which hint shows: the keys to walk, then the keys to run and jump, then none. */
export type HintStep = "walk" | "more" | "done";

/** What the player has done so far, in the scenes of this page. */
export interface HintProgress {
  /** When Elli first walked, by `performance.now()`, or null until she has. */
  walkedAt: number | null;
  ran: boolean;
  jumped: boolean;
}

export const NO_PROGRESS: HintProgress = { walkedAt: null, ran: false, jumped: false };

/** How long the keys to run and jump show once Elli has first walked, unless both are used sooner. */
export const MORE_HINT_MS = 10_000;

/** The lines of the controls guide each hint shows, by their ids (`controlsGuide` in `./dev`). */
export const HINT_LINES: Record<Exclude<HintStep, "done">, string[]> = {
  walk: ["walk", "menu"],
  more: ["run", "jump", "menu"],
};

const WALK = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/** Which hint shows at `now`. */
export function hintStep(p: HintProgress, now: number): HintStep {
  if (p.walkedAt === null) return "walk";
  if ((p.ran && p.jumped) || now - p.walkedAt >= MORE_HINT_MS) return "done";
  return "more";
}

/** What a key that Elli takes, pressed at `now`, adds to the progress. The same object when it adds nothing. */
export function learn(p: HintProgress, code: string, now: number): HintProgress {
  if (WALK.has(code)) return p.walkedAt === null ? { ...p, walkedAt: now } : p;
  if (code === "ShiftLeft" || code === "ShiftRight") return p.ran ? p : { ...p, ran: true };
  if (code === "Space") return p.jumped ? p : { ...p, jumped: true };
  return p;
}
