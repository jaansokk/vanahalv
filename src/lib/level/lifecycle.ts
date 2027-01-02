// What a playthrough is doing, as transitions that anything following play can subscribe to, such
// as guidance: when play begins or resumes, and with what objective; when it is held by the menu, a
// hidden page, a failure being shown, a staged moment, a book she reads or a level still loading, and
// released again; when it saves, solves a step, fails, goes back to a checkpoint or ends. It also
// counts the seconds of active play. It schedules nothing itself. See ./README.md, The playthrough.
//
// The order is the promise: a playthrough's `begin` carries its objective, restored from the save on
// a resume, before any second of play is counted, and a failure carries the objective of the world
// it restored while play is still held. A cue made for one step is obsolete once `step` moves on.

import type { FailureKind, Id } from "./contract";

/** Why play is held: the menu is open or a phone held upright is asked to be turned, the page is hidden, a failure is being shown, a moment is staged, Elli reads a book, or the level isn't there to be seen yet. */
export type HoldReason = "menu" | "hidden" | "presentation" | "moment" | "reading" | "loading";

export type Transition =
  /**
   * A playthrough begins, new or resumed from a save, at a checkpoint, with its current objective.
   * A completed playthrough resumes with its ending, and play doesn't run.
   */
  | { kind: "begin"; how: "new" | "resumed"; checkpoint: Id; objective: Id | null; ending: Id | null }
  /** Play stops for a reason: the menu (a pause), a hidden page (the background), a failure being shown, a staged moment, a book, or loading, from the playthrough's beginning until the level is there to be seen. */
  | { kind: "hold"; why: HoldReason }
  /** That reason is gone. Play runs again once no reason is left. */
  | { kind: "release"; why: HoldReason }
  /** The playthrough saved at a checkpoint. */
  | { kind: "checkpoint"; checkpoint: Id; objective: Id | null }
  /** Elli walked into an encounter. */
  | { kind: "entered"; encounter: Id }
  /**
   * Elli walked from one location into another, as over a sill into a room: once she is half a metre
   * past its edge, so pausing or turning back on the sill moves her once or not at all. Walking ends,
   * selects and saves nothing, so a cue stays current.
   */
  | { kind: "moved"; from: Id; to: Id }
  /** Work was solved, and the objective is now the next unsolved step, or null. */
  | { kind: "solved"; id: Id; objective: Id | null }
  /** An attempt failed and the checkpoint's world came back, with the objective it has. */
  | { kind: "failed"; by: Id; as: FailureKind; repeat: boolean; encounter: Id | null; checkpoint: Id; objective: Id | null }
  /** The player chose to go back to the checkpoint. */
  | { kind: "returned"; checkpoint: Id; objective: Id | null }
  /** The level ended. Nothing runs after it. */
  | { kind: "ended"; ending: Id };

/** Where play stands, as the transitions so far leave it. */
export interface Watch {
  begun: boolean;
  ended: boolean;
  /** The current objective: the first unsolved step, or null. */
  objective: Id | null;
  /**
   * Raised whenever what a cue was made for may no longer hold: a playthrough begun or resumed, a
   * step solved, a failure, a return to a checkpoint, the ending. A cue made under an earlier step
   * is obsolete, whatever its objective.
   */
  step: number;
  /** Why play is held now, if it is. */
  held: readonly HoldReason[];
  /** Seconds of active play in this playthrough: they pass only while play runs. */
  active: number;
}

export const IDLE: Watch = Object.freeze({ begun: false, ended: false, objective: null, step: 0, held: Object.freeze([]), active: 0 });

/** Whether play runs: begun, not ended, and held by nothing. Only then can a cue show. */
export const running = (w: Watch): boolean => w.begun && !w.ended && w.held.length === 0;

/** Whether a staged moment plays: it alone holds play, so the menu and a hidden page freeze it. */
export const staging = (w: Watch): boolean => heldOnlyBy(w, "moment");

/** Whether a book is being read: it alone holds play, so the menu and a hidden page freeze its words. */
export const readingNow = (w: Watch): boolean => heldOnlyBy(w, "reading");

/** Whether the level is still loading: nobody sees it yet, whatever else holds play. */
export const loading = (w: Watch): boolean => w.held.includes("loading");

const heldOnlyBy = (w: Watch, why: HoldReason): boolean => w.begun && !w.ended && w.held.length === 1 && w.held[0] === why;

/** Where play stands after `t`. */
export function follow(w: Watch, t: Transition): Watch {
  switch (t.kind) {
    case "begin":
      // A new start or a resume clears everything but what still holds play, as a hidden page or a level still loading.
      return { ...w, begun: true, ended: t.ending !== null, objective: t.ending === null ? t.objective : null, step: w.step + 1, active: 0, held: w.held.filter((h) => h !== "presentation" && h !== "moment") };
    case "hold":
      return w.held.includes(t.why) ? w : { ...w, held: [...w.held, t.why] };
    case "release":
      return { ...w, held: w.held.filter((h) => h !== t.why) };
    case "checkpoint":
      return { ...w, objective: t.objective };
    case "entered":
    case "moved":
      return w;
    case "solved":
    case "failed":
    case "returned":
      return { ...w, objective: t.objective, step: w.step + 1 };
    case "ended":
      return { ...w, ended: true, objective: null, step: w.step + 1 };
  }
}

/** Counts `seconds` of play, only while play runs. */
export function tick(w: Watch, seconds: number): Watch {
  return running(w) && seconds > 0 ? { ...w, active: w.active + seconds } : w;
}

/** What a cue is made for: an objective in a step. */
export interface CueFor {
  objective: Id | null;
  step: number;
}

/** What a cue made now is for. */
export const cueFor = (w: Watch): CueFor => ({ objective: w.objective, step: w.step });

/**
 * Whether a cue made for `cue` may show now: play runs, and nothing has happened since it was made
 * that could make it obsolete. A step solved, a failure, a return or a resume each start a new step.
 */
export const isCurrent = (cue: CueFor, w: Watch): boolean => running(w) && cue.step === w.step && cue.objective === w.objective;

export type Listener = (t: Transition, after: Watch) => void;

/** A playthrough's transitions, as the runtime emits them, for anything to subscribe to. */
export interface Lifecycle {
  readonly watch: Watch;
  /** Each transition so far, oldest first, for checks. */
  readonly log: readonly Transition[];
  /** Tells every listener of `t`, with where play stands after it. */
  emit(t: Transition): void;
  /** Counts seconds of play: only while play runs. */
  tick(seconds: number): void;
  /** Listens from now on. Returns a function that stops it. */
  subscribe(listener: Listener): () => void;
}

/** A lifecycle with no transitions yet. The level runtime keeps one per page. */
export function createLifecycle(): Lifecycle {
  let watch = IDLE;
  const log: Transition[] = [];
  const listeners = new Set<Listener>();
  return {
    get watch() {
      return watch;
    },
    log,
    emit(t) {
      // A hold or release that changes nothing is no transition.
      const next = follow(watch, t);
      if ((t.kind === "hold" || t.kind === "release") && next.held.length === watch.held.length) return;
      watch = next;
      log.push(t);
      for (const l of [...listeners]) l(t, watch);
    },
    tick(seconds) {
      watch = tick(watch, seconds);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
