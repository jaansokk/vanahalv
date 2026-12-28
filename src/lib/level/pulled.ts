// What gives under Elli's weight: a beam that sinks as she hangs from it, and what goes with it, as a
// gate and the water behind it. While she holds on, each such thing shows another of its states, and
// goes back as she lets go; she goes down with it, and falls the less for it. Only shown: the
// playthrough changes when an arrival by hanging says so (`ArrivalDef.hangs`). Pure, so it can be
// tested. See ./README.md, Arrivals.

import { Vector3 } from "three";
import { findThing, madeId, poseOf, shownState, statesOf } from "../made/catalogue";
import { placing } from "../made/moving";
import type { Vec3 } from "../traversal/body";
import type { Id, LevelModule, ObjectDef, WorldState } from "./contract";

/** The things that give as she hangs from the shape `hangs`. */
const givingTo = (module: LevelModule, hangs: Id): readonly ObjectDef[] => (module.objects ?? []).filter((o) => o.pulled?.by === hangs);

/** `world` as it shows while she hangs from the shape `hangs`, or from nothing, given null: the same world where nothing gives. */
export function givingWay(module: LevelModule, world: WorldState, hangs: Id | null): WorldState {
  if (hangs === null) return world;
  const objects = { ...world.objects };
  let gave = false;
  for (const o of givingTo(module, hangs)) {
    const now = objects[o.id];
    const to = now && o.pulled!.states[now.state];
    if (!to) continue;
    objects[o.id] = { ...now, state: to };
    gave = true;
  }
  return gave ? { ...world, objects } : world;
}

/** As a made thing's parts ease from one state to the next (../../world/made/Made.tsx). */
const ease = (u: number) => u * u * (3 - 2 * u);

/** How long she takes, in seconds, to come down to what she has caught where it lies lower than its grip. */
const SETTLES = 0.18;

/**
 * How far down the point `at` of what she hangs from is, `seconds` after she caught it, in metres: as
 * far as the part it is on, on its way to the state it goes to under her. Never up. A grip is a shape
 * and stays where the level laid it, which is on the part as it is in the thing's first state in the
 * level. So where the part lies lower by now, as a beam whose gate is held up, she comes down to it.
 */
export function sunkBy(module: LevelModule, world: WorldState, hangs: Id, at: Vec3, seconds: number): number {
  for (const o of givingTo(module, hangs)) {
    const { part, states } = o.pulled!;
    const now = world.objects[o.id];
    if (!now || typeof now.place === "string") continue;
    const id = o.asset && madeId(o.asset);
    const thing = id ? findThing(id) : null;
    if (part === undefined || !thing) continue;
    const to = states[now.state] ?? now.state;
    const lying = (s: string | undefined) => placing(poseOf(thing, shownState(thing, s), part));
    // Where the point is on the thing as it was built, from where the grip has it.
    const { x, y = 0, z } = now.place;
    const turn = (now.yaw * Math.PI) / 180;
    const from = lying(o.state);
    const caught = new Vector3(at.x - x, at.y - y, at.z - z).applyAxisAngle(new Vector3(0, 1, 0), -turn);
    const built = caught.clone().sub(from.at).applyQuaternion(from.turn.clone().invert()).divide(from.scale);
    const down = (s: string) => {
      const p = lying(s);
      return caught.y - built.clone().multiply(p.scale).applyQuaternion(p.turn).add(p.at).y;
    };
    const [before, under] = [down(now.state), down(to)];
    const state = statesOf(thing)[to];
    const takes = state?.takes?.[part] ?? state?.seconds ?? 0.6;
    const by = (s: number) => ease(Math.min(1, seconds / Math.max(0.001, s)));
    return Math.max(0, before * by(SETTLES) + (under - before) * by(takes));
  }
  return 0;
}

/** How far she is still drawn under where she is, falling from `from` above the ground, `sunk` down as she let go, and `up` above it now: none of it once she lands. */
export const sunkFalling = (sunk: number, from: number, up: number): number => (from <= 0 ? 0 : sunk * Math.min(1, Math.max(0, up / from)));
