// Plays a level by its rules alone, for its tests: what Elli is offered where she stands, what comes of
// it, what happens by where she comes, and any moment that is staged, over at once. No browser, no
// frames: for how she jumps and climbs there, see ../traversal/testing.ts.

import { groundBelow } from "../traversal/terrain";
import type { Id, LevelModule, LevelState, Outcome, Place, Spot, WorldState } from "./contract";
import { checkpointsAt, locationAt } from "./place";
import { worldTerrain } from "./reach";
import { applyOutcome, arrivalAt, arrive, bookOf, commitStaged, dueFor, finishBook, hazardAt, interact, offerAt, reach, readThrough, restoreSave, seePage, snapshot, startLevel, type Staged, type Stands, type Step } from "./state";
import { restartSweeps, stepSweeps, type Sweeps } from "./sweeps";
import { walkable } from "./walking";

/** Where Elli is on a way through a level, and the state then, with the sweeps she acts among and the moment that is staged there, if either is so. */
export interface Stop {
  state: LevelState;
  at: Place;
  sweeps?: Sweeps;
  staged?: Staged;
  /** The last step the way has named by then. */
  after?: string;
}
let stops: Stop[] | null = null;

/** What a way through a level did: an interaction or a thing picked up, by its offer, a book read, an arrival, and a moment staged. */
export interface Done {
  kind: "act" | "arrival" | "moment";
  id: Id;
  /** What set a moment off. */
  by?: Id;
}
let done: Done[] | null = null;

/** Everything that the way `through` a level does, in order. */
export function doneOn(level: LevelModule, through: (level: LevelModule) => unknown): Done[] {
  const mine: Done[] = (done = []);
  try {
    through(level);
  } finally {
    done = null;
  }
  return mine;
}

/** Every state that the way `through` a level goes by, also those between its named steps, in order. */
export function stopsOn(level: LevelModule, through: (level: LevelModule) => unknown): Stop[] {
  const mine: Stop[] = (stops = []);
  try {
    through(level);
  } finally {
    stops = null;
  }
  return mine;
}

/** What a step leaves, once any moment it stages is over. It throws for a step that went wrong. */
export function after(level: LevelModule, step: Step): LevelState {
  const wrong = step.events.find((e) => e.kind === "ignored" || e.kind === "error");
  if (wrong) throw new Error(JSON.stringify(wrong));
  const staged = step.events.find((e) => e.kind === "staged");
  if (staged) done?.push({ kind: "moment", id: staged.staged.moment, by: staged.staged.by });
  if (staged?.staged.at) stops?.push({ state: step.state, at: staged.staged.at, staged: staged.staged });
  return staged ? after(level, commitStaged(level, step.state, staged.staged)) : step.state;
}

/** The start of a playthrough, with `outcomes` already come of what went before, one after another. */
export function begin(level: LevelModule, ...outcomes: readonly Outcome[]): LevelState {
  const started = startLevel(level);
  if (!started.ok) throw new Error(started.message);
  return outcomes.reduce((state, outcome) => after(level, applyOutcome(level, state, outcome, null, "before")), started.state);
}

/**
 * Where the companions are taken to stand, with Elli at `at`, as nobody walks here: whoever follows is
 * with her, and whoever waits is where it was told to. Hand a test's own `stands` instead to have one
 * lag behind. For people who really walk, see ./companionsTesting.ts.
 */
export const together = (state: LevelState, at: Place): Stands =>
  Object.fromEntries(Object.entries(state.world.companions ?? {}).flatMap(([id, c]) => (c.doing === "following" ? [[id, at]] : c.doing === "waiting" && c.place ? [[id, c.place]] : [])));

export const offered = (level: LevelModule, state: LevelState, at: Place, sweeps?: Sweeps, stands = together(state, at)): string | null => offerAt(level, state, at, { sweeps, stands })?.id ?? null;

/** Elli does what `id` names, standing at `at`. It throws where that isn't what she is offered there. */
export function does(level: LevelModule, state: LevelState, id: string, at: Place, sweeps?: Sweeps, stands = together(state, at)): LevelState {
  const now = offered(level, state, at, sweeps, stands);
  if (now !== id) throw new Error(`${id} isn't offered at ${at.x}, ${at.z}, but ${now}`);
  done?.push({ kind: "act", id });
  return after(level, interact(level, state, id, at, undefined, stands, sweeps));
}

export function reads(level: LevelModule, state: LevelState, book: string, at: Place, stands = together(state, at)): LevelState {
  if (done) {
    done.push({ kind: "act", id: `read:${book}` });
    // `readThrough` has any moment the book stages over at once.
    const seen = (bookOf(level, book)?.passages ?? []).reduce((now, page) => seePage(level, now, page), state);
    const staged = finishBook(level, seen, book, at, stands).events.find((e) => e.kind === "staged");
    if (staged) done.push({ kind: "moment", id: staged.staged.moment, by: staged.staged.by });
  }
  return after(level, readThrough(level, state, book, at, stands));
}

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

/** How her feet come to a place: standing, by default, standing there for some seconds of play, hanging from a shape for as long as it takes, or in the air. */
export type Coming = "standing" | "in-the-air" | { stays: number } | { hangs: Id };

/** What happens as Elli's feet come to `at`, one arrival after another, each with any moment it stages over. */
export function comes(level: LevelModule, state: LevelState, at: Place, how: Coming = "standing", stands?: Stands): { state: LevelState; happened: Id[] } {
  const happened: Id[] = [];
  const hanging = typeof how === "object" && "hangs" in how ? { shape: how.hangs, time: Infinity, still: true } : null;
  const stays = typeof how === "object" && "stays" in how ? how.stays : 0;
  const standing = how === "standing" || stays > 0;
  for (let s = state; ; ) {
    const people = stands ?? together(s, at);
    const next = arrivalAt(level, s, at, standing, hanging, people, dueFor(level, s, at, standing, {}, stays, people));
    // A failure put her back at the checkpoint, away from here.
    if (!next || happened.length > 5) return { state: s, happened };
    const before = s.kept.restored;
    done?.push({ kind: "arrival", id: next.id });
    s = after(level, arrive(level, s, next.id, at, people));
    happened.push(next.id);
    if (s.kept.restored > before) return { state: s, happened };
  }
}

/** The state once she has come to each of `places` in turn. */
export const goes = (level: LevelModule, state: LevelState, ...places: Place[]): LevelState => places.reduce((s, at) => comes(level, s, at).state, state);

/** Whether anything catches her or fails her at `at`. */
export const caught = (level: LevelModule, state: LevelState, at: Place): boolean =>
  hazardAt(level, state, { x: at.x, y: at.y ?? 0, z: at.z }) !== null || comes(level, state, at).state.kept.restored > state.kept.restored;

/** Every other spot of the grid that Elli can walk to from `at` in `world`, up to `round` metres round `ends`, and in a side view on her lane. */
export function groundAbout(level: LevelModule, world: WorldState, at: Place, ends: readonly Spot[], round: number): Place[] {
  const area = {
    x: [Math.min(...ends.map((p) => p.x)) - round, Math.max(...ends.map((p) => p.x)) + round],
    z: [Math.min(...ends.map((p) => p.z)) - round, Math.max(...ends.map((p) => p.z)) + round],
  } as const;
  return walkable(level, world, at, area).flatMap(({ x, y, z }): Place[] => {
    const even = [x - at.x, z - at.z].every((d) => Math.abs(Math.round(d / 0.2) * 0.2 - d) < 0.01);
    const location = locationAt(level.locations, { x, z });
    if (!even || location === null) return [];
    const lane = level.locations.find((l) => l.id === location)!;
    if (lane.view === "side" && Math.abs(z - (lane.lane ?? 0)) > 0.11) return [];
    return [{ location, x, z, ...(Math.abs(y) < 0.01 ? {} : { y }) }];
  });
}

/** A step of the way through a level, by name, and the state it leaves. */
export interface Passed {
  name: string;
  state: LevelState;
}

/** A playthrough under way: where Elli is, the state, and what she can be told to do. Each throws where it can't be done, or where something catches her on the way. */
export interface Playthrough {
  state: LevelState;
  /** Where her feet are. Set it to put her somewhere without walking there. */
  at: Place;
  /** The steps passed so far, in order. */
  readonly passed: Passed[];
  /** Names the state as it is now. */
  step(name: string): void;
  /** Her feet come to `to`: what arrives there happens, and what saves there saves. */
  come(to: Place, how?: Coming): void;
  /** She walks to each of `spots`, straight from one to the next, over the ground that is there. */
  walks(...spots: readonly (readonly [x: number, z: number])[]): void;
  /** She does what `id` names, which has to be what she is offered where she is. */
  act(id: string, sweeps?: Sweeps): void;
  /** She reads a book to its end. */
  read(book: Id): void;
}

/** A playthrough of `level` from its start, for its way through: see tellings/mjp01006/through.ts. */
export function playthrough(level: LevelModule): Playthrough {
  const start = level.checkpoints.find((c) => c.id === level.start)!;
  const stop = (sweeps?: Sweeps) => {
    if (sweeps || stops?.at(-1)?.state !== her.state) stops?.push({ state: her.state, at: her.at, sweeps, after: her.passed.at(-1)?.name });
  };
  const her: Playthrough = {
    state: begin(level),
    at: { location: start.location, ...start.at },
    passed: [],
    step: (name) => void her.passed.push({ name, state: her.state }),
    come(to, how) {
      const failed = her.state.kept.restored;
      her.state = comes(level, her.state, to, how).state;
      for (const id of checkpointsAt(level, to)) her.state = after(level, reach(level, her.state, id));
      const caught = hazardAt(level, her.state, { x: to.x, y: to.y ?? 0, z: to.z });
      if (caught || her.state.kept.restored > failed) throw new Error(`${caught?.id ?? "something"} catches her at ${to.x}, ${to.z}`);
      her.at = to;
      stop();
    },
    walks(...spots) {
      for (const [x, z] of spots) {
        const [from, far] = [her.at, Math.hypot(x - her.at.x, z - her.at.z)];
        for (let gone = 0.2; gone < far + 0.2; gone += 0.2) {
          const share = Math.min(1, gone / far);
          const spot = { x: from.x + (x - from.x) * share, z: from.z + (z - from.z) * share };
          const y = groundBelow(worldTerrain(level, her.state.world), spot.x, spot.z, (her.at.y ?? 0) + 0.5);
          const location = locationAt(level.locations, spot);
          if (location === null || y < -90) throw new Error(`There is no ground at ${spot.x}, ${spot.z}`);
          her.come({ location, ...spot, y });
        }
      }
    },
    act(id, sweeps) {
      stop(sweeps);
      her.state = does(level, her.state, id, her.at, sweeps);
      stop();
    },
    read(book) {
      stop();
      her.state = reads(level, her.state, book, her.at);
      stop();
    },
  };
  stop();
  return her;
}
