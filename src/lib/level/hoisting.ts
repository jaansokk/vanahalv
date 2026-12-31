// What Elli hoists by one end while the rest of it stays at its pin, as a rail (./contract.ts
// `ObjectDef.hoisted`): which thing that is, whether it goes up or is still too high for her, and how it is turned
// about its pin for its end to be in her hands (./work.ts `hoist`). Pure, so it can be tested.
// See ./README.md, Work.

import { Quaternion, Vector3 } from "three";
import { findThing, madeId, poseOf } from "../made/catalogue";
import { placing } from "../made/moving";
import type { Vec3 } from "../traversal/body";
import type { Id, LevelModule, ObjectDef, ObjectState, WorldState } from "./contract";
import type { Staged } from "./state";

export const HOISTS = {
  /** How near its end has to be to what she takes hold of, in metres. */
  near: 0.6,
  /** How long it takes from her hands to where it comes to lie once she lets go, in seconds. */
  lies: 0.3,
} as const;

/** Where the end of `def` is in `state`, in its own space, before anybody lifts it. Null for one she can't hoist, or without a place for her hands then. */
export function endIn(def: ObjectDef, state: string): Vector3 | null {
  const { grip, part } = def.hoisted ?? {};
  if (!grip) return null;
  const own = "0" in grip ? grip : (grip as Readonly<Record<string, readonly [number, number, number]>>)[state];
  if (!own) return null;
  const end = new Vector3(...(own as readonly [number, number, number]));
  const made = def.asset === undefined ? null : madeId(def.asset);
  const thing = made === null || part === undefined ? null : findThing(made);
  if (!thing) return end;
  const { at, turn, scale } = placing(poseOf(thing, state, part!));
  return end.multiply(scale).applyQuaternion(turn).add(at);
}

const UP = new Vector3(0, 1, 0);
const DEG = Math.PI / 180;

/** The thing whose end is at `at` as `world` has it, or null. */
export function hoistedAt(module: LevelModule, world: WorldState, at: Vec3): Id | null {
  let best: Id | null = null;
  let least: number = HOISTS.near;
  for (const def of module.objects ?? []) {
    const o: ObjectState | undefined = world.objects[def.id];
    if (!def.hoisted || !o || typeof o.place !== "object") continue;
    const end = endIn(def, o.state)?.applyAxisAngle(UP, o.yaw * DEG);
    if (!end) continue;
    const far = Math.hypot(o.place.x + end.x - at.x, (o.place.y ?? 0) + end.y - at.y, o.place.z + end.z - at.z);
    if (far < least) [best, least] = [def.id, far];
  }
  return best;
}

/** Whether what she does with `id` leaves it in another state, at once, in what is staged or as that ends. If not, it is still too high for her, and she lets it down again. */
export function goesUp(module: LevelModule, world: WorldState, id: Id, after: WorldState, staged?: Staged): boolean {
  const was = world.objects[id]?.state;
  const beats = staged ? (module.moments?.find((m) => m.id === staged.moment)?.beats ?? []) : [];
  return [after.objects[id]?.state, staged?.outcome.objects?.[id]?.state, ...beats.map((b) => b.objects?.[id]?.state)].some((s) => s !== undefined && s !== was);
}

const [from, to] = [new Vector3(), new Vector3()];
/** The turn about `pin` that takes what is at `end` as near as it goes to `hands`, `by` of the way there. */
export function hoistedTurn(pin: Vector3, end: Vector3, hands: Vector3, by: number, into: Quaternion): Quaternion {
  from.copy(end).sub(pin).normalize();
  to.copy(hands).lerp(end, 1 - by).sub(pin).normalize();
  return into.setFromUnitVectors(from, to);
}
