// A playthrough driven as the level runtime drives it, for tests of guidance: the lifecycle, the
// state and guidance together, with Elli's feet put where a test says and the clock injected.
import type { FailureKind, Id, LevelModule, LevelState, Place } from "./contract";
import { createGuidance, type GuidanceEvent, type Sees } from "./guidance";
import { createLifecycle } from "./lifecycle";
import { locationAt } from "./place";
import { encounterAt, failAttempt, interact, objective, returnToCheckpoint, startLevel } from "./state";

/** A playthrough of `module` driven as the runtime drives it: the lifecycle, the state and guidance, with Elli somewhere and the clock injected. */
export function playGuided(module: LevelModule, start: Place = { location: "meadow", x: -6, z: 0 }) {
  const life = createLifecycle();
  const guidance = createGuidance(module);
  let state = (startLevel(module) as { state: LevelState }).state;
  let elli: Place = start;
  let closed: ReadonlySet<Id> = new Set();
  let sees: Sees | undefined;
  let missing: ReadonlySet<Id> = new Set();
  life.subscribe((t, w) => guidance.transition(t, w, state));
  const emitStep = (events: { kind: string }[]) => {
    for (const e of events as never as { kind: string; id?: string; ending?: string }[]) {
      if (e.kind === "solved") life.emit({ kind: "solved", id: e.id!, objective: objective(module, state) });
      if (e.kind === "ended") life.emit({ kind: "ended", ending: e.ending! });
    }
  };
  return {
    life,
    guidance,
    get state() {
      return state;
    },
    set state(s: LevelState) {
      state = s;
    },
    begin(how: "new" | "resumed" = "new") {
      life.emit({ kind: "begin", how, checkpoint: state.checkpoint, objective: objective(module, state), ending: null });
    },
    /** Puts Elli's feet at (x, z), in the location there. */
    at(x: number, z: number) {
      elli = { location: locationAt(module.locations, { x, z }) ?? elli.location, x, z };
    },
    close(rooms: Id[]) {
      closed = new Set(rooms);
    },
    /** What the player sees, as the runtime's camera would say: by default what Elli could. */
    see(what: Sees | undefined) {
      sees = what;
    },
    /** Guides whose figures couldn't be drawn. */
    miss(guides: Id[]) {
      missing = new Set(guides);
    },
    /** Lets `seconds` of play pass in quarter-second frames. */
    play(seconds: number, each?: (clock: number) => void) {
      for (let t = 0; t < seconds - 1e-9; t += 0.25) {
        life.tick(0.25);
        guidance.frame(life.watch, state, elli, closed, sees, missing);
        each?.(guidance.state.clock);
      }
    },
    act(id: string) {
      const step = interact(module, state, id, elli);
      state = step.state;
      emitStep(step.events);
    },
    fail(by = "pit", as: FailureKind = "slip") {
      const step = failAttempt(state, by, "fell", { as, encounter: encounterAt(module, elli), module });
      state = step.state;
      life.emit({ kind: "hold", why: "presentation" });
      life.emit({ kind: "failed", by, as, repeat: false, encounter: encounterAt(module, elli), checkpoint: state.checkpoint, objective: objective(module, state) });
      life.emit({ kind: "release", why: "presentation" });
    },
    back() {
      state = returnToCheckpoint(state).state;
      life.emit({ kind: "returned", checkpoint: state.checkpoint, objective: objective(module, state) });
    },
    /** The cues started so far: what, at which stage and with which guide, at which second of the step's clock. */
    starts() {
      return guidance.log.flatMap((e) => (e.kind === "started" ? [{ kind: e.cue.kind, stage: e.cue.stage, guide: e.cue.run?.guide ?? null, clock: e.clock }] : []));
    },
    events<K extends GuidanceEvent["kind"]>(kind: K) {
      return guidance.log.filter((e) => e.kind === kind) as unknown as (Extract<GuidanceEvent, { kind: K }> & { clock: number })[];
    },
  };
}
