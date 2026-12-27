// Dead boughs in a heap: long, bare and bent, thick at the foot and thinning into twigs, lying every
// way, and darker the deeper they lie. Used by the forest that swallows people (./things/heap.ts).

import type { BufferGeometry } from "three";
import { branch, clamp, ease, grown, mix, sprout, toned, wooden, type Branch, type Random } from "./growing";
import type { Drawn, V3 } from "./kit";

export interface DeadBough {
  /** Its foot, the way it goes from there, how long it is and how thick at the foot. */
  from: V3;
  way: V3;
  long: number;
  thick: number;
  /** How crooked it is: 0.2 by default. */
  crook?: number;
  /** How much it lifts at its end, and bends down in its first half. */
  lift?: number;
  sag?: number;
  /** How many branches leave it, 5 by default, and how many twigs each of those has. */
  forks?: number;
  twigs?: number;
}

/** A bough's wood as branches: itself, what forks from it, and their twigs. */
export function boughsOf(b: DeadBough, random: Random): Branch[] {
  const { crook = 0.2, lift = 0.1, sag = 0, forks = 5, twigs = 4 } = b;
  const main = branch(grown(b.from, b.way, b.long, random, { crook, lift, sag, steps: 7 }), b.thick, Math.max(0.008, b.thick * 0.13), 0, b.thick * 0.2);
  const second = forks > 0 ? sprout(main, random, { count: forks, from: 0.28, angle: [0.45, 0.95], long: 0.42, thick: 0.5, tip: 0.007, crook: 0.26, lift: 0.12, up: 0.35 }) : [];
  return [main, ...second, ...(twigs > 0 ? second.flatMap((s) => sprout(s, random, { count: twigs, from: 0.25, angle: [0.4, 0.9], long: 0.45, thick: 0.55, tip: 0.005, crook: 0.2, up: 0.3, steps: 3 })) : [])];
}

/** How light wood is by how high it lies: as itself at `top`, nearly black at `deep` and below. */
export const darkening = (top: number, deep: number, least = 0.07) => (_x: number, y: number, _z: number): number => mix(least, 1, ease(deep, top, y) ** 1.2);

/** Boughs as wood, in one part, toned by where each point of them lies. */
export function deadwood(boughs: readonly DeadBough[], random: Random, part: string, tone: (x: number, y: number, z: number) => number, seed: number): Drawn[] {
  const wood: BufferGeometry[] = [];
  for (const b of boughs) for (const w of boughsOf(b, random)) wood.push(toned(wooden(w, seed + wood.length), (x, y, z) => clamp(tone(x, y, z), 0, 1.4)));
  return wood.map((geometry) => ({ surface: "deadwood", geometry, part }));
}
