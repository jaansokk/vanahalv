// Things in a level that move by themselves, as a figure on its rounds: where each stands after some
// seconds of play since play last restarted at a checkpoint, and whether one catches Elli. A mover
// stands where the checkpoint puts it and waits there through the reaction window, so a player put
// back after a failure, a resume or a new start always has time to act. Pure, so it can be tested.

import type { Id, LevelModule, LevelState, MoverDef, Place, Spot, TextKey } from "./contract";
import { groundDistance } from "./place";
import { contextOf } from "./state";

/**
 * The reaction window, in seconds: after play restarts at a checkpoint, movers wait where it puts
 * them and catch no one for this long, counted in seconds of play.
 */
export const REACTION_S = 1.5;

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
 * Where `mover` stands `seconds` of play after play restarted at checkpoint `restart`: where the
 * checkpoint puts it, through the reaction window, and moving on along its way after it. One that
 * waits for a `watcher` moves only while the watcher's eyes are shut.
 */
export function moverAt(mover: MoverDef, restart: Id, seconds: number, watcher?: MoverDef): MoverSpot {
  const from = mover.restart?.[restart] ?? 0;
  const moving = watcher ? shutFor(watcher, seconds) - shutFor(watcher, Math.min(seconds, REACTION_S)) : Math.max(0, seconds - REACTION_S);
  return along(mover.path, from + mover.speed * moving);
}

/** Where every mover of `module` stands, by id. */
export function moversAt(module: LevelModule, restart: Id, seconds: number): Record<Id, MoverSpot> {
  return Object.fromEntries((module.movers ?? []).map((m) => [m.id, moverAt(m, restart, seconds, watcherOf(module, m))]));
}

/**
 * The mover that catches Elli with her feet at `feet`, `seconds` of play after play restarted at
 * `restart`, or null: never in the reaction window, nor once the level has ended. Given a place, its
 * catch's `active` check reads it as `at`, so a level can let Elli hide. A mover with eyes catches
 * only while they are open, and one that catches only movement, only while she is `moving`. A
 * `harmless` catch says so: it only shows that it saw her, and only if no other mover catches her.
 */
export function caughtBy(module: LevelModule, state: LevelState, feet: Spot | Place, restart: Id, seconds: number, moving = true): { by: Id; text: TextKey; harmless?: true } | null {
  if (seconds < REACTION_S || state.world.ending !== null || !module.movers?.length) return null;
  // The catch reads where Elli stands, so a level can let her hide.
  const ctx = contextOf(state, "location" in feet ? feet : null);
  // A harmless sighting gives way to a real catch by another mover in the same moment.
  let seen: { by: Id; text: TextKey; harmless: true } | null = null;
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
    if (groundDistance(moverAt(m, restart, seconds, watcherOf(module, m)), feet) > c.reach) continue;
    if (c.harmless !== true) return { by: m.id, text: c.fail };
    seen ??= { by: m.id, text: c.fail, harmless: true };
  }
  return seen;
}
