// The transitions that guidance subscribes to: their order, the hold reasons, the active clock, and
// that a hint made for an interrupted or solved step can't show afterwards. The scheduler here is a
// stand-in for the real one, which guidance builds: it holds one hint and shows it after some
// seconds of active play, if it is still current.
import { describe, expect, it } from "vitest";
import type { Id } from "./contract";
import { createLifecycle, cueFor, follow, IDLE, isCurrent, loading, readingNow, running, staging, tick, type CueFor, type Lifecycle, type Transition, type Watch } from "./lifecycle";

/** A stand-in guidance: one hint for the current objective after `after` seconds of active play. */
function standIn(life: Lifecycle, after: number) {
  const shown: Id[] = [];
  let pending: { cue: CueFor; at: number } | null = null;
  const plan = (w: Watch) => {
    pending = w.objective === null ? null : { cue: cueFor(w), at: w.active + after };
  };
  life.subscribe((t, w) => {
    if (t.kind === "begin" || t.kind === "solved" || t.kind === "failed" || t.kind === "returned") plan(w);
  });
  return {
    shown,
    /** Lets `seconds` of play pass, in small frames, showing the hint once it is due and current. */
    play(seconds: number) {
      for (let t = 0; t < seconds; t += 0.25) {
        life.tick(0.25);
        const w = life.watch;
        if (pending && w.active >= pending.at && isCurrent(pending.cue, w)) {
          shown.push(pending.cue.objective!);
          pending = null;
        }
      }
    },
  };
}

const begin = (objective: Id | null, how: "new" | "resumed" = "new"): Transition => ({ kind: "begin", how, checkpoint: "start", objective, ending: null });

describe("the playthrough's transitions", () => {
  it("run play only once begun, and while nothing holds it", () => {
    let w = IDLE;
    expect(running(w)).toBe(false);
    w = follow(w, begin("bridge"));
    expect(running(w)).toBe(true);
    w = follow(follow(w, { kind: "hold", why: "menu" }), { kind: "hold", why: "hidden" });
    expect(w.held).toEqual(["menu", "hidden"]);
    w = follow(w, { kind: "release", why: "hidden" });
    expect(running(w)).toBe(false);
    w = follow(w, { kind: "release", why: "menu" });
    expect(running(w)).toBe(true);
    expect(running(follow(w, { kind: "ended", ending: "home" }))).toBe(false);
  });

  it("don't run a completed playthrough resumed on its ending", () => {
    let w = follow(IDLE, { kind: "begin", how: "resumed", checkpoint: "past-goose", objective: null, ending: "home" });
    expect(w).toMatchObject({ begun: true, ended: true, objective: null });
    expect(running(w)).toBe(false);
    w = tick(w, 5);
    expect(w.active).toBe(0);
    // A new playthrough after it runs again.
    expect(running(follow(w, begin("bridge")))).toBe(true);
  });

  it("count active seconds only while play runs", () => {
    let w = follow(IDLE, begin("bridge"));
    w = tick(w, 2);
    w = tick(follow(w, { kind: "hold", why: "presentation" }), 5);
    w = tick(follow(w, { kind: "release", why: "presentation" }), 1);
    expect(w.active).toBe(3);
  });

  it("give a resumed playthrough its objective before a second of play counts", () => {
    const life = createLifecycle();
    const seen: [Transition["kind"], Id | null, number][] = [];
    life.subscribe((t, w) => seen.push([t.kind, w.objective, w.active]));
    life.tick(10);
    life.emit(begin("goose-crossing", "resumed"));
    life.tick(1);
    expect(seen).toEqual([["begin", "goose-crossing", 0]]);
    expect(life.watch.active).toBe(1);
  });

  it("start a new step on a solve, a failure, a return, a resume and the ending, and not on a save or a pause", () => {
    let w = follow(IDLE, begin("bridge"));
    const step = w.step;
    w = follow(w, { kind: "checkpoint", checkpoint: "before-bridge", objective: "bridge" });
    w = follow(follow(w, { kind: "hold", why: "menu" }), { kind: "release", why: "menu" });
    w = follow(w, { kind: "entered", encounter: "bridge" });
    expect(w.step).toBe(step);
    const steps = [
      { kind: "solved", id: "bridge", objective: "goose-crossing" },
      { kind: "failed", by: "goose", as: "capture", repeat: false, encounter: "goose-crossing", checkpoint: "before-goose", objective: "goose-crossing" },
      { kind: "returned", checkpoint: "before-goose", objective: "goose-crossing" },
      begin("goose-crossing", "resumed"),
      { kind: "ended", ending: "home" },
    ] satisfies Transition[];
    for (const [i, t] of steps.entries()) {
      w = follow(w, t);
      expect(w.step).toBe(step + i + 1);
    }
    expect(w.objective).toBeNull();
  });

  it("ignore a hold or a release that changes nothing", () => {
    const life = createLifecycle();
    life.emit(begin("bridge"));
    life.emit({ kind: "release", why: "menu" });
    life.emit({ kind: "hold", why: "menu" });
    life.emit({ kind: "hold", why: "menu" });
    expect(life.log.map((t) => t.kind)).toEqual(["begin", "hold"]);
  });
});

describe("a hint made for a step", () => {
  it("shows when it falls due in that step", () => {
    const life = createLifecycle();
    const guide = standIn(life, 15);
    life.emit(begin("bridge"));
    guide.play(16);
    expect(guide.shown).toEqual(["bridge"]);
  });

  it("never shows once its step is solved, even when it would have been due", () => {
    const life = createLifecycle();
    const guide = standIn(life, 15);
    life.emit(begin("bridge"));
    // A stale hint for the bridge, kept by a scheduler that didn't hear of the solve.
    const stale = cueFor(life.watch);
    guide.play(10);
    life.emit({ kind: "solved", id: "bridge", objective: "goose-crossing" });
    guide.play(10);
    expect(isCurrent(stale, life.watch)).toBe(false);
    expect(guide.shown).toEqual([]);
    // The next step's hint counts from the solve.
    guide.play(6);
    expect(guide.shown).toEqual(["goose-crossing"]);
  });

  it("doesn't show while play is held, and an interruption by failure makes it obsolete", () => {
    const life = createLifecycle();
    const guide = standIn(life, 15);
    life.emit(begin("goose-crossing"));
    const before = cueFor(life.watch);
    guide.play(14);
    // Paused, then in the background: no time passes, and nothing shows.
    life.emit({ kind: "hold", why: "menu" });
    life.emit({ kind: "hold", why: "hidden" });
    guide.play(60);
    expect(guide.shown).toEqual([]);
    life.emit({ kind: "release", why: "hidden" });
    life.emit({ kind: "release", why: "menu" });
    // A failure restores an earlier world while its showing holds play.
    life.emit({ kind: "hold", why: "presentation" });
    life.emit({ kind: "failed", by: "goose", as: "capture", repeat: false, encounter: "goose-crossing", checkpoint: "before-goose", objective: "goose-crossing" });
    expect(isCurrent(before, life.watch)).toBe(false);
    guide.play(5);
    expect(guide.shown).toEqual([]);
    life.emit({ kind: "release", why: "presentation" });
    guide.play(16);
    // Shown once, for the restored step, never the hint from before the failure.
    expect(guide.shown).toEqual(["goose-crossing"]);
  });

  it("doesn't survive a reload: a resumed playthrough starts with its restored objective", () => {
    const first = createLifecycle();
    first.emit(begin("bridge"));
    const old = cueFor(first.watch);
    // The page reloads: a new lifecycle, resumed from the save in a later step.
    const second = createLifecycle();
    second.emit(begin("goose-crossing", "resumed"));
    expect(isCurrent(old, second.watch)).toBe(false);
  });
});

describe("walking between locations", () => {
  it("is told as moved, and changes no step, objective or cue", () => {
    const life = createLifecycle();
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: "gate", ending: null });
    const cue = cueFor(life.watch);
    life.emit({ kind: "moved", from: "yard", to: "cottage" });
    life.emit({ kind: "moved", from: "cottage", to: "yard" });
    expect(life.log.map((t) => t.kind)).toEqual(["begin", "moved", "moved"]);
    expect(life.watch).toMatchObject({ step: 1, objective: "gate" });
    expect(isCurrent(cue, life.watch)).toBe(true);
    expect(follow(IDLE, { kind: "moved", from: "a", to: "b" })).toBe(IDLE);
  });
});

describe("a level still loading", () => {
  it("holds play from its beginning until it is there to be seen, and hints count from then", () => {
    const life = createLifecycle();
    const guide = standIn(life, 10);
    life.emit(begin("bridge"));
    life.emit({ kind: "hold", why: "loading" });
    expect([running(life.watch), loading(life.watch)]).toEqual([false, true]);
    guide.play(18);
    expect(life.watch.active).toBe(0);
    life.emit({ kind: "release", why: "loading" });
    expect([running(life.watch), loading(life.watch)]).toEqual([true, false]);
    guide.play(9);
    expect(guide.shown).toEqual([]);
    guide.play(1.5);
    expect(guide.shown).toEqual(["bridge"]);
  });

  it("goes on loading whatever the menu or a hidden page does, and when play starts over from the menu meanwhile", () => {
    const life = createLifecycle();
    life.emit(begin("bridge"));
    life.emit({ kind: "hold", why: "loading" });
    life.emit({ kind: "hold", why: "menu" });
    life.emit(begin("bridge"));
    life.emit({ kind: "release", why: "menu" });
    expect(life.watch.held).toEqual(["loading"]);
    life.emit({ kind: "hold", why: "menu" });
    life.emit({ kind: "release", why: "loading" });
    expect([running(life.watch), loading(life.watch)]).toEqual([false, false]);
    life.emit({ kind: "release", why: "menu" });
    expect(running(life.watch)).toBe(true);
  });
});

describe("a book she reads", () => {
  it("holds play, and is read only while nothing else holds it", () => {
    const life = createLifecycle();
    life.emit(begin("a"));
    expect(readingNow(life.watch)).toBe(false);
    life.emit({ kind: "hold", why: "reading" });
    expect([running(life.watch), readingNow(life.watch), staging(life.watch)]).toEqual([false, true, false]);
    // The menu, or the page hidden, stops the words too.
    for (const why of ["menu", "hidden"] as const) {
      life.emit({ kind: "hold", why });
      expect(readingNow(life.watch)).toBe(false);
      life.emit({ kind: "release", why });
      expect(readingNow(life.watch)).toBe(true);
    }
    life.emit({ kind: "release", why: "reading" });
    expect([running(life.watch), readingNow(life.watch)]).toEqual([true, false]);
  });
});
