// Dead boughs in a heap: long, bare and bent, thick at the foot and thinning into twigs, lying every
// way, and darker the deeper they lie. Used by the forest that swallows people (./things/heap.ts).

import type { BufferGeometry } from "three";
import { branch, clamp, ease, grown, mix, rolls, sprout, stem, thickness, toned, wooden, type Branch, type Random } from "./growing";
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

/** How much of its thickness is left where a bough broke, at an angle round it: torn, never sawn. */
const torn = (a: number, seed: number) => 0.52 + 0.4 * rolls(Math.cos(a) * 1.7 + seed * 1.3, seed * 0.7, Math.sin(a) * 1.7);

/** A bough's own wood: knobbed and a little flat, and torn off at its thick end, since nothing holds it any more. */
function broken(b: Branch, seed: number): BufferGeometry {
  // It runs from its tip to its foot, for the break to be where the foot is.
  return stem(
    [...b.line].reverse(),
    (t, a) => {
      const up = 1 - t;
      const knobs = 1 + 0.2 * rolls(Math.cos(a) * 1.2 + seed, up * b.long * 2.2, Math.sin(a) * 1.2) + 0.09 * Math.cos(2 * a + seed);
      return thickness(b, up) * (1 + 0.16 * Math.exp((-up * b.long) / (b.r0 * 3))) * knobs * (up < 1e-3 ? torn(a, seed) : 1);
    },
    { sides: b.r0 > 0.07 ? 9 : 7, steps: Math.max(6, Math.round(b.long / 0.24)), seed, end: "broken", tone: (t, a) => 0.86 + 0.24 * rolls(Math.cos(a) * 2 + seed, t * 9, Math.sin(a) * 2) },
  );
}

/** Boughs as wood, in one part, toned by where each point of them lies. `settled` moves the points of their lines, for what they lie on or are pressed under. */
export function deadwood(boughs: readonly DeadBough[], random: Random, part: string, tone: (x: number, y: number, z: number) => number, seed: number, settled: (p: V3) => V3 = (p) => p): Drawn[] {
  const wood: BufferGeometry[] = [];
  for (const b of boughs) for (const w of boughsOf(b, random).map((w) => ({ ...w, line: w.line.map(settled) }))) wood.push(toned(w.order === 0 ? broken(w, seed + wood.length) : wooden(w, seed + wood.length), (x, y, z) => clamp(tone(x, y, z), 0, 1.4)));
  return wood.map((geometry) => ({ surface: "deadwood", geometry, part }));
}
