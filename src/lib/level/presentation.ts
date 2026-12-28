// How a failed attempt shows before play goes on from the checkpoint: its phases and their timing,
// when Elli is put back, and when the player has control again. Nothing in it plays a sound, so
// every failure reads in silence. Under reduced motion the view doesn't move and the eyes don't
// close: the screen only darkens and clears. These are rough stand-ins with trial timings, which
// playtesting adjusts. Pure, so it can be tested.

import type { FailureKind } from "./contract";

/**
 * A phase of a failure's showing:
 * - `show`: the moment of failure, or a consequence, stays in view;
 * - `sit`: Elli sits on a stone;
 * - `look`: the view comes close, as through her eyes;
 * - `close`: her eyes close, or under reduced motion the screen darkens;
 * - `dark`: the screen is dark, and Elli is put back at the checkpoint;
 * - `open`: her eyes open, or the screen clears, on the checkpoint;
 * - `return`: the view goes back to play, with Elli standing.
 */
export type Phase = "show" | "sit" | "look" | "close" | "dark" | "open" | "return";

export interface Timeline {
  kind: FailureKind;
  /** A dead end met before, which only blinks. */
  repeat: boolean;
  reduced: boolean;
  phases: readonly { phase: Phase; ms: number }[];
  /** When, in milliseconds from the failure, Elli is put back and the restored world shows: the start of `dark`. */
  restoreAt: number;
  /** When the player has control again: the end of the last phase. */
  controlAt: number;
}

type Steps = [Phase, number][];

/** Trial timings, in milliseconds. A slip or a capture returns within the play draft's 1 to 2 seconds. */
const STEPS: Record<"slip" | "consequence" | "dead-end" | "blink", Steps> = {
  slip: [
    ["show", 400],
    ["close", 220],
    ["dark", 120],
    ["open", 300],
  ],
  consequence: [
    ["show", 1400],
    ["close", 220],
    ["dark", 120],
    ["open", 300],
  ],
  "dead-end": [
    ["sit", 700],
    ["look", 600],
    ["close", 700],
    ["dark", 400],
    ["open", 700],
    ["return", 600],
  ],
  blink: [
    ["show", 300],
    ["close", 150],
    ["dark", 100],
    ["open", 200],
  ],
};

/** The same, without the view's move to and from her eyes. */
const REDUCED: Partial<Record<keyof typeof STEPS, Steps>> = {
  "dead-end": [
    ["sit", 700],
    ["close", 500],
    ["dark", 400],
    ["open", 500],
  ],
};

/**
 * How a failure of `kind` shows, the first time or again, and under reduced motion or not. One that a
 * staged moment has just `played` has shown already what happened, so it goes dark at once.
 */
export function failureTimeline(kind: FailureKind, repeat: boolean, reduced: boolean, played = false): Timeline {
  const key = kind === "dead-end" ? (repeat ? "blink" : "dead-end") : kind === "consequence" ? "consequence" : "slip";
  const whole = (reduced && REDUCED[key]) || STEPS[key];
  const steps = played ? whole.filter(([phase]) => phase !== "show") : whole;
  let at = 0;
  let restoreAt = 0;
  const phases = steps.map(([phase, ms]) => {
    if (phase === "dark") restoreAt = at;
    at += ms;
    return { phase, ms };
  });
  return { kind, repeat, reduced, phases, restoreAt, controlAt: at };
}

/** The phase `ms` into a timeline and how far through it, from 0 to 1, or null once it is over. */
export function phaseAt(t: Timeline, ms: number): { phase: Phase; progress: number } | null {
  let start = 0;
  for (const p of t.phases) {
    if (ms < start + p.ms) return { phase: p.phase, progress: Math.max(0, (ms - start) / p.ms) };
    start += p.ms;
  }
  return null;
}
