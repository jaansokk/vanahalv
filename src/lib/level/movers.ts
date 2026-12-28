// Things in a level that move by themselves, as a figure on its rounds: how each goes round its way,
// stopping short of whatever is in it, where each stands, and whether one catches Elli. A mover stands
// where the checkpoint puts it and waits there through the reaction window, so a player put back
// after a failure, a resume or a new start always has time to act. Pure, so it can be tested.

import { ADULT, body } from "../traversal/body";
import type { FailText, Id, LevelModule, LevelState, MoverDef, Place, Spot, WorldState } from "./contract";
import { bodyOf, heights, heldUp, inTheWay, type Part } from "./bodies";
import { groundDistance } from "./place";
import { contextOf } from "./state";

/**
 * The reaction window, in seconds: after play restarts at a checkpoint, movers wait where it puts
 * them and catch no one for this long, counted in seconds of play.
 */
export const REACTION_S = 1.5;

/** How movers go round their ways, as trial values. */
export const MOVERS = Object.freeze({
  /**
   * How long a mover waits, in seconds of play, while something is in its way before it turns back
   * along its way, so it never holds Elli in a corner or a doorway for long. A level can set its own.
   */
  patience: 2,
  /** The longest step of play a mover takes at once, in seconds, so a long frame never carries it past what is in its way. */
  step: 1 / 20,
});

/** A mover's spot and the way it faces, in degrees as an object's yaw: 0 faces +z, 90 faces +x. */
export interface MoverSpot extends Spot {
  yaw: number;
}

const length = (path: readonly Spot[]) => path.slice(1).reduce((sum, p, i) => sum + groundDistance(path[i]!, p), 0);

/**
 * Where `metres` along a path takes one who walks it from its first point to its last and back
 * again, over and over, and the way they face there.
 */
export function along(path: readonly Spot[], metres: number): MoverSpot {
  const total = length(path);
  const first = path[0]!;
  if (total === 0) return { x: first.x, z: first.z, ...(first.y !== undefined && { y: first.y }), yaw: 0 };
  const lap = ((metres % (2 * total)) + 2 * total) % (2 * total);
  const back = lap > total;
  let left = back ? 2 * total - lap : lap;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const leg = groundDistance(a, b);
    if (left > leg && i < path.length - 1) {
      left -= leg;
      continue;
    }
    const k = leg === 0 ? 0 : Math.min(1, left / leg);
    const dx = (b.x - a.x) * (back ? -1 : 1);
    const dz = (b.z - a.z) * (back ? -1 : 1);
    const y = a.y !== undefined || b.y !== undefined ? (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k : undefined;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, ...(y !== undefined && { y }), yaw: (((Math.atan2(dx, dz) * 180) / Math.PI) + 360) % 360 };
  }
  return { x: first.x, z: first.z, yaw: 0 };
}

/**
 * Whether `mover`'s eyes are open `seconds` of play after play restarted: they start shut, then
 * open and close on their rhythm. A mover without eyes has none to open.
 */
export function eyesOpen(mover: MoverDef, seconds: number): boolean {
  const e = mover.eyes;
  if (!e) return false;
  const round = e.open + e.shut;
  const t = ((seconds % round) + round) % round;
  return t >= e.shut;
}

/** How many of the first `seconds` of play since a restart `mover`'s eyes were shut: all of them for a mover without eyes. */
export function shutFor(mover: MoverDef, seconds: number): number {
  const s = Math.max(0, seconds);
  const e = mover.eyes;
  if (!e) return s;
  const round = e.open + e.shut;
  return Math.floor(s / round) * e.shut + Math.min(s % round, e.shut);
}

/** The mover `mover` waits for, whose eyes it stops for, or undefined. */
export function watcherOf(module: LevelModule, mover: MoverDef): MoverDef | undefined {
  return mover.waits === undefined ? undefined : module.movers?.find((m) => m.id === mover.waits);
}

/**
 * How many of the seconds of play from `from` to `to` since a restart a mover walks for: none in the
 * reaction window, and for one that waits for a `watcher`, only those while the watcher's eyes are shut.
 */
export function walking(from: number, to: number, watcher?: MoverDef): number {
  const a = Math.max(from, REACTION_S);
  if (to <= a) return 0;
  return watcher ? shutFor(watcher, to) - shutFor(watcher, a) : to - a;
}

/**
 * Where `mover` would stand `seconds` of play after play restarted at checkpoint `restart` with
 * nothing ever in its way: where the checkpoint puts it, through the reaction window, and moving on
 * along its way after it. One that waits for a `watcher` moves only while the watcher's eyes are shut.
 */
export function moverAt(mover: MoverDef, restart: Id, seconds: number, watcher?: MoverDef): MoverSpot {
  const from = mover.restart?.[restart] ?? 0;
  return along(mover.path, from + mover.speed * walking(0, seconds, watcher));
}

/** Where every mover of `module` would stand with nothing ever in its way, by id. */
export function moversAt(module: LevelModule, restart: Id, seconds: number): Record<Id, MoverSpot> {
  return Object.fromEntries((module.movers ?? []).map((m) => [m.id, moverAt(m, restart, seconds, watcherOf(module, m))]));
}

/** How far round its way a mover has come: `lap` metres from its first point out and back, and how long it has waited for its way to clear, in seconds. */
export interface Going {
  lap: number;
  waited: number;
}

/**
 * The movers' rounds since play last restarted, at checkpoint `restart`, `seconds` of play ago: where
 * each has come to, which every rule reads, so nothing disagrees about where a mover stands. Never saved.
 */
export interface Rounds {
  restart: Id;
  seconds: number;
  going: Readonly<Record<Id, Going>>;
}

/** `metres` along `path` as a lap, from 0 to twice its length. */
function lapOf(path: readonly Spot[], metres: number): number {
  const total = length(path);
  return total === 0 ? 0 : ((metres % (2 * total)) + 2 * total) % (2 * total);
}

/** The rounds as play restarts at checkpoint `restart`: each mover where it puts it, none waiting. */
export function restartRounds(module: LevelModule, restart: Id): Rounds {
  return { restart, seconds: 0, going: Object.fromEntries((module.movers ?? []).map((m) => [m.id, { lap: lapOf(m.path, m.restart?.[restart] ?? 0), waited: 0 }])) };
}

/** The rounds `seconds` of play after play restarted at `restart`, had nothing ever been in any mover's way: for checks. */
export function freeRounds(module: LevelModule, restart: Id, seconds: number): Rounds {
  const going = Object.fromEntries(
    (module.movers ?? []).map((m) => [m.id, { lap: lapOf(m.path, (m.restart?.[restart] ?? 0) + m.speed * walking(0, seconds, watcherOf(module, m))), waited: 0 }]),
  );
  return { restart, seconds, going };
}

/** Where every mover stands on its rounds, and the way it faces, by id. */
export function roundsAt(module: LevelModule, rounds: Rounds): Record<Id, MoverSpot> {
  return Object.fromEntries((module.movers ?? []).map((m) => [m.id, along(m.path, rounds.going[m.id]?.lap ?? 0)]));
}

/** The movers' bodies where they stand, as parts, each `mover#index`. */
export function moverParts(module: LevelModule, spots: Readonly<Record<Id, MoverSpot>>, except?: Id): Part[] {
  return (module.movers ?? []).flatMap((m) => (m.id === except || !spots[m.id] ? [] : bodyOf(m.id, m.boxes, spots[m.id]!, spots[m.id]!.yaw)));
}

/**
 * The rounds `dt` seconds of play on, in `world` as play shows it, with Elli's body `elli`. Each
 * mover walks on unless that would bring it within `BODY.gap` of Elli, another character, anything
 * solid or a thing put down, nearer than it is; then it stands and waits. If its way is still
 * blocked after its `patience`, it turns back along its way, unless its body turned about would come
 * as near something: then it waits on, and turns as soon as it can. Movers step in the level's
 * order, each seeing those before it where they have just gone. A watcher's eyes keep to the clock.
 */
export function stepRounds(module: LevelModule, rounds: Rounds, dt: number, world: WorldState, elli: readonly Part[]): Rounds {
  let r = rounds;
  let left = Math.max(0, dt);
  while (left > 1e-9) {
    const d = Math.min(left, MOVERS.step);
    r = stepOnce(module, r, d, world, elli);
    left -= d;
  }
  return r;
}

function stepOnce(module: LevelModule, rounds: Rounds, dt: number, world: WorldState, elli: readonly Part[]): Rounds {
  const from = rounds.seconds;
  const to = from + dt;
  const going: Record<Id, Going> = { ...rounds.going };
  const spots = roundsAt(module, rounds);
  for (const m of module.movers ?? []) {
    const g = going[m.id] ?? { lap: 0, waited: 0 };
    const total = length(m.path);
    const go = m.speed * walking(from, to, watcherOf(module, m));
    if (total === 0 || go <= 0) continue;
    const here = spots[m.id]!;
    const lap = (g.lap + go) % (2 * total);
    const there = along(m.path, lap);
    const way = inTheWay(module, world, here.y ?? 0, [...elli, ...moverParts(module, spots, m.id)]);
    const clear = (to: MoverSpot) => !heldUp(bodyOf(m.id, m.boxes, here, here.yaw), bodyOf(m.id, m.boxes, to, to.yaw), way);
    if (clear(there)) {
      going[m.id] = { lap, waited: 0 };
      spots[m.id] = there;
      continue;
    }
    const waited = g.waited + dt;
    // Waited long enough: it turns back the way it came, from where it stands, once there is room for
    // its body turned about. Until then it waits on, so its longer end never swings into anything.
    const back = (2 * total - g.lap) % (2 * total);
    const about = along(m.path, back);
    if (waited >= (m.patience ?? MOVERS.patience) && clear(about)) {
      going[m.id] = { lap: back, waited: 0 };
      spots[m.id] = about;
    } else going[m.id] = { lap: g.lap, waited };
  }
  return { restart: rounds.restart, seconds: to, going };
}

/**
 * The mover that catches Elli with her feet at `feet`, on the movers' `rounds`, or null: never in
 * the reaction window, nor once the level has ended. Given a place, its catch's `active` check reads
 * it as `at`, so a level can let Elli hide. A mover with eyes catches only while they are open, and
 * one that catches only movement, only while she is `moving`. A `harmless` catch says so: it only
 * shows that it saw her, and only if no other mover catches her. Being in a mover's way is no catch.
 * A mover's reach is its own and is written to the middle of a body as wide as the grown Elli's, so
 * it reaches her body, not her middle: Elli's middle must come nearer by what her body is narrower.
 * Its reach is over the ground, whatever her height, as in a jump: she can't leap a goose. Where she
 * is `aloft`, hanging, pulling up or standing on something, a mover whose body, its boxes, ends
 * below her feet is too low to catch her, but for one with eyes, which only has to see her.
 */
export function caughtBy(module: LevelModule, state: LevelState, feet: Spot | Place, rounds: Rounds, moving = true, aloft = false): { by: Id; text: FailText; harmless?: true } | null {
  const seconds = rounds.seconds;
  if (seconds < REACTION_S || state.world.ending !== null || !module.movers?.length) return null;
  // The catch reads where Elli stands, so a level can let her hide.
  const ctx = contextOf(state, "location" in feet ? feet : null);
  const spots = roundsAt(module, rounds);
  const narrower = ADULT.radius - body.radius;
  // A harmless sighting gives way to a real catch by another mover in the same moment.
  let seen: { by: Id; text: FailText; harmless: true } | null = null;
  for (const m of module.movers) {
    const c = m.catches;
    if (!c) continue;
    if ((m.eyes && !eyesOpen(m, seconds)) || (c.moving === true && !moving)) continue;
    if (c.active) {
      let on = false;
      try {
        on = c.active(ctx) === true;
      } catch {
        on = false;
      }
      if (!on) continue;
    }
    if (groundDistance(spots[m.id]!, feet) > c.reach - narrower) continue;
    if (aloft && !m.eyes && m.boxes.length > 0 && Math.max(...bodyOf(m.id, m.boxes, spots[m.id]!, spots[m.id]!.yaw).map((p) => heights(p)[1])) < (feet.y ?? 0)) continue;
    if (c.harmless !== true) return { by: m.id, text: c.fail };
    seen ??= { by: m.id, text: c.fail, harmless: true };
  }
  return seen;
}
