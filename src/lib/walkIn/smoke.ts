// Smoke from a building's chimney: where it comes out, and where each wisp of it starts and which way
// it first goes. Pure, so it can be tested. ../../world/ChimneySmoke.tsx draws it.

import type { Point } from "../buildings";

/** Where smoke comes out, as the top of a chimney: the middle of its opening, and how far that is along x and z, in metres. */
export interface SmokeOutlet {
  at: Point;
  size: readonly [x: number, z: number];
  /** How far a plate over it reaches past its sides. The smoke then comes out on all four sides under the plate, past its edge, and rises there. Give `at` between the two. */
  cover?: number;
}

/** How far past a cover's edge the smoke comes before it rises. */
const PAST = 0.14;

/** Where a wisp starts, from the outlet's middle, and how far it goes sideways before it rises, both along x and z. */
export interface WispStart {
  from: [x: number, z: number];
  out: [x: number, z: number];
}

/** One wisp's start, by three numbers from `rand`, each from 0 to 1: anywhere in an open outlet, or on a covered one's sides, each as often as it is long. */
export function smokeStart({ size: [x, z], cover }: SmokeOutlet, rand: () => number): WispStart {
  const [a, b, c] = [rand(), rand(), rand()];
  if (cover === undefined) return { from: [(a - 0.5) * x, (b - 0.5) * z], out: [0, 0] };
  const way = b < 0.5 ? -1 : 1;
  const far = way * (cover + PAST * (0.6 + 0.8 * c));
  const along = a * (x + z);
  return along < x ? { from: [along - x / 2, (way * z) / 2], out: [0, far] } : { from: [(way * x) / 2, along - x - z / 2], out: [far, 0] };
}
