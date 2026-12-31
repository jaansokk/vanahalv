// What a companion bears before it in its two hands (./contract.ts `CompanionDef.bears`), as a man
// a shirtful of coals: whose hands have which object in which of its states, by which movement, and
// where on it they have it. While they have it, it isn't where the world has it, and its light goes
// with them (./roomLight.ts). ../figures/borne.ts lays it in their hands, and ../../world/inHands.ts
// draws it there. Pure, so it can be tested. See ./README.md, Companions.

import { findThing, madeId } from "../made/catalogue";
import { bearsOf, type CompanionDef, type Id, type LevelModule, type ObjectDef, type WorldState } from "./contract";
import { boxesIn } from "./reach";

/** How long a thing takes from where it lay to the hands that take it, or from them to where it is left or to the next pair, in seconds: a trial value. */
export const HANDS_S = 0.45;
/** The furthest apart one may have its palms on what it bears, as a share of its height: about as wide as its shoulders and a forearm more. */
export const WIDEST = 0.42;

/** Whose hands an object is in, and the movement they have it by. */
export interface Borne {
  by: Id;
  how: string;
}

/** Whose hands `object` is in while it is in `state`, whether or not they are in the level now, or null. */
export function borneIn(module: LevelModule, object: Id, state: string): Borne | null {
  for (const c of module.companions ?? []) for (const b of bearsOf(c)) if (b.object === object && Object.hasOwn(b.held, state)) return { by: c.id, how: b.held[state]! };
  return null;
}

/** Whether `object` as `world` has it is in the hands of somebody who is with Elli or waits somewhere. */
export function borneNow(module: LevelModule, world: WorldState, object: Id): boolean {
  const by = borneIn(module, object, world.objects[object]?.state ?? "")?.by;
  return by !== undefined && world.companions?.[by] !== undefined && world.companions[by]!.doing !== "away";
}

/** The objects of the level that a companion ever bears. */
export const everBorne = (module: LevelModule): ReadonlySet<Id> => new Set((module.companions ?? []).flatMap((c) => bearsOf(c).map((b) => b.object)));

/** What the companion `def` has in its hands as `world` has it, or null with them free. */
export function inHandsOf(def: CompanionDef, world: WorldState): { object: Id; how: string } | null {
  for (const { object, held } of bearsOf(def)) {
    const state = world.objects[object]?.state;
    if (state !== undefined && Object.hasOwn(held, state)) return { object, how: held[state]! };
  }
  return null;
}

type V3 = readonly [x: number, y: number, z: number];

/** Where two palms go on `object` in `state`, in its own space, the left one on +x: where it says itself, or else on the two sides of its boxes. Null for one with neither. */
export function palmsOn(object: Pick<ObjectDef, "asset" | "hands" | "boxes" | "states">, state: string): { l: V3; r: V3 } | null {
  const made = object.asset === undefined ? null : madeId(object.asset);
  const own = object.hands ?? (made === null ? undefined : findThing(made)?.hands);
  if (own) return own;
  const boxes = boxesIn(object as ObjectDef, state);
  if (boxes.length === 0) return null;
  const [side, top] = [Math.max(...boxes.map(({ at, size }) => Math.abs(at[0]) + size[0] / 2)), Math.max(...boxes.map(({ at, size }) => at[1] + size[1] / 2))];
  return { l: [side, top * 0.4, 0], r: [-side, top * 0.4, 0] };
}
