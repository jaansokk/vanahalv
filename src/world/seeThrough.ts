import type { Material, Object3D } from "three";
import { tsl, type N } from "./gpu/tsl";

// What things wear while they fade. There is one see-through copy of each material for all that wear it, and how
// much shows is told of each thing by itself: the shader of a see-through thing's shadow is made anew for every
// copy of its material, and play stood still for it each time somebody came or went.

const shown: N = (tsl.uniform(1) as N).onObjectUpdate(({ object }: { object: Object3D }) => (object.userData.shows as number | undefined) ?? 1);
const copies = new WeakMap<Material, Material>();

/** The see-through copy of `m`, kept for as long as `m` is. */
export function seeThrough<M extends Material>(m: M): M {
  const hit = copies.get(m);
  if (hit) return hit as M;
  const copy = Object.assign(m.clone(), { transparent: true, opacityNode: shown });
  copies.set(m, copy);
  return copy;
}

/** How much of `thing` shows in what `seeThrough` gives, from 0 to 1: all of it until it is told. */
export function showsBy(thing: Object3D, share: number): void {
  thing.userData.shows = share;
}
