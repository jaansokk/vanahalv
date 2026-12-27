// Plays the level by its rules alone, for the scenes' tests: what Elli is offered where she stands,
// what comes of it, and any moment it stages, over at once.

import type { LevelModule, LevelState, Outcome, Place } from "@vanahalv/level";
import { applyOutcome, commitStaged, interact, offerAt, readThrough, restoreSave, snapshot, startLevel, type Step } from "../../state";
import { restartSweeps, stepSweeps, type Sweeps } from "../../sweeps";

/** What a step leaves, once any moment it stages is over. It throws for a step that went wrong. */
export function after(level: LevelModule, step: Step): LevelState {
  const wrong = step.events.find((e) => e.kind === "ignored" || e.kind === "error");
  if (wrong) throw new Error(JSON.stringify(wrong));
  const staged = step.events.find((e) => e.kind === "staged");
  return staged ? after(level, commitStaged(level, step.state, staged.staged)) : step.state;
}

/** The start of a playthrough, with `outcomes` already come of what went before, one after another. */
export function begin(level: LevelModule, ...outcomes: readonly Outcome[]): LevelState {
  const started = startLevel(level);
  if (!started.ok) throw new Error(started.message);
  return outcomes.reduce((state, outcome) => after(level, applyOutcome(level, state, outcome, null, "before")), started.state);
}

export const offered = (level: LevelModule, state: LevelState, at: Place, sweeps?: Sweeps): string | null => offerAt(level, state, at, { sweeps })?.id ?? null;

/** Elli does what `id` names, standing at `at`. It throws where that isn't what she is offered there. */
export function does(level: LevelModule, state: LevelState, id: string, at: Place, sweeps?: Sweeps): LevelState {
  const now = offered(level, state, at, sweeps);
  if (now !== id) throw new Error(`${id} isn't offered at ${at.x}, ${at.z}, but ${now}`);
  return after(level, interact(level, state, id, at, undefined, undefined, sweeps));
}

export const reads = (level: LevelModule, state: LevelState, book: string, at: Place): LevelState => after(level, readThrough(level, state, book, at));

/** The level's sweeps once `until` holds of them, from where they are when play goes on from `state`. */
export function sweepsWhen(level: LevelModule, state: LevelState, until: (sweeps: Sweeps) => boolean): Sweeps {
  let sweeps = restartSweeps(level, state);
  for (let i = 0; i < 3000 && !until(sweeps); i++) sweeps = stepSweeps(level, sweeps, 1 / 60, state);
  if (!until(sweeps)) throw new Error("the sweeps never came to it");
  return sweeps;
}

/** The state a player who closes the page comes back to. */
export function resumed(level: LevelModule, state: LevelState): LevelState {
  const restored = restoreSave(level, JSON.parse(JSON.stringify(snapshot(state))));
  if (!restored.ok) throw new Error(restored.message);
  return restored.state;
}
