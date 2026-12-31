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
  /** How much higher its end has to be in its new state for it to have gone up, in metres. */
  up: 0.05,
  /** How long it takes from her hands to where it comes to lie once she lets go, in seconds. */
  lies: 0.3,
  /** How long it may stay there until its own way there is done, as a made thing's of 0.8 s, in seconds. */
  waits: 1.5,
} as const;

/** The parts of a made thing that go up with her hands, the one that she has hold of first. None where all of it goes. */
export const partsOf = (def: ObjectDef): readonly string[] => (def.hoisted?.part === undefined ? [] : [def.hoisted.part].flat());

/** Where the end of `def` is in `state`, in its own space, before anybody lifts it. Null for one she can't hoist, or without a place for her hands then. */
export function endIn(def: ObjectDef, state: string): Vector3 | null {
  const { grip } = def.hoisted ?? {};
  if (!grip) return null;
  const own = "0" in grip ? grip : (grip as Readonly<Record<string, readonly [number, number, number]>>)[state];
  if (!own) return null;
  const end = new Vector3(...(own as readonly [number, number, number]));
  const made = def.asset === undefined ? null : madeId(def.asset);
  const held = partsOf(def)[0];
  const thing = made === null || held === undefined ? null : findThing(made);
  if (!thing) return end;
  const { at, turn, scale } = placing(poseOf(thing, state, held!));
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

/** Whether what she does with `id` leaves its end higher than it was, at once or as what is staged ends. If not, as in a state that only shows that somebody had hold of it, it is still too high for her, and she lets it down again. */
export function goesUp(module: LevelModule, world: WorldState, id: Id, after: WorldState, staged?: Staged): boolean {
  const def = module.objects?.find((o) => o.id === id);
  const was = world.objects[id]?.state;
  const beats = staged ? (module.moments?.find((m) => m.id === staged.moment)?.beats ?? []) : [];
  const now = [after.objects[id]?.state, ...beats.map((b) => b.objects?.[id]?.state), staged?.outcome.objects?.[id]?.state].filter((s) => s !== undefined).pop();
  if (!def || was === undefined || now === undefined || now === was) return false;
  const [from, to] = [endIn(def, was), endIn(def, now)];
  return !from || !to || to.y > from.y + HOISTS.up;
}

const [from, to] = [new Vector3(), new Vector3()];
/** Raises `hands` to where they have the end no lower than `rest`, where it was as she took hold: she may have hold of it from below, and it doesn't sink into what it lies on. */
export function noLower(pin: Vector3, hands: Vector3, rest: Vector3): Vector3 {
  const flat = (v: Vector3) => Math.hypot(v.x - pin.x, v.z - pin.z);
  hands.y = Math.max(hands.y, pin.y + ((rest.y - pin.y) * flat(hands)) / Math.max(flat(rest), 1e-6));
  return hands;
}
/** The turn about `pin` that takes what is at `end` as near as it goes to `there`. */
export function hoistedTurn(pin: Vector3, end: Vector3, there: Vector3, into: Quaternion): Quaternion {
  from.copy(end).sub(pin).normalize();
  to.copy(there).sub(pin).normalize();
  return into.setFromUnitVectors(from, to);
}
