// The move between scenes: when the player picks a goal in the dream, or Elli takes an exit, the
// screen fades to the night, Elli stops taking keys, and a short line says the next tale is on its
// way. The answer is played only once the screen is dark, so even a scene that was ready at once
// shows the move, and the world settles under the veil before it lifts. In a quest, the veil shows
// the goal meter's constellation (`./meter`), and holds a new reading long enough to read it. Pure,
// so it can be tested.

import type { Call } from "./trouble";

/** The calls that move between scenes. A pick stays in its scene, and the answer about the final tale on the ending. */
export type MoveCall = Extract<Call, "goal" | "exit">;

/** How long the screen takes to fade to the night at the start of a move, and back at its end. */
export const MOVE_FADE_MS = 600;

/**
 * How long the veil stays dark once the next scene is in place, so that Elli stands at its start
 * and the camera, the light and the backdrop have caught up before the scene shows.
 */
export const MOVE_SETTLE_MS = 150;

/**
 * How long the veil stays once a move has brought a new reading of the goal meter, from the second
 * scene on, so that the constellation's new star and the reading can be read before the scene shows.
 */
export const MOVE_READ_MS = 3000;

/** How long the veil stays dark once the answer is in place: long enough to read a new reading, if it brought one. */
export function settleFor(reading: boolean): number {
  return reading ? MOVE_READ_MS : MOVE_SETTLE_MS;
}

/**
 * The veil's hold, counted only while the page is shown: what is `left` of it, in ms, as of `at`, by
 * `performance.now()`, and whether the page was shown then. A tab the player switches away from keeps
 * the reading for their return.
 */
export interface Hold {
  left: number;
  at: number;
  shown: boolean;
}

/** The hold at `now`, when the page is `shown` or not: only time while it was shown counts. */
export function holdStep(hold: Hold, now: number, shown: boolean): Hold {
  return { left: hold.shown ? hold.left - Math.max(0, now - hold.at) : hold.left, at: now, shown };
}

export function movesBetweenScenes(call: Call): call is MoveCall {
  return call === "goal" || call === "exit";
}

/** The line on the veil while the next tale is on its way. */
export function moveLine(call: MoveCall): string {
  return call === "goal" ? "Finding the first tale…" : "Finding the next tale…";
}

/** How long, from `now`, until a move begun at `since` has faded the screen out. */
export function untilDark(since: number, now: number): number {
  return Math.max(0, since + MOVE_FADE_MS - now);
}

/**
 * How far something eased, such as the camera, moves towards where it is going in a frame of `dt`
 * seconds at `rate`. Under the veil it gets there at once, so the next scene shows settled.
 */
export function easeStep(dt: number, rate: number, settling: boolean): number {
  return settling ? 1 : 1 - Math.exp(-dt * rate);
}
