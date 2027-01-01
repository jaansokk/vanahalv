// Where each speck of a stir is: snow that whirls up and settles, or sparks that rise and go out. Leaves
// are few and large enough to be drawn one by one, in LevelGuidance.

import type { Spot, StirDef } from "./contract";

/** How many specks there are to a stir of snow or sparks. */
export const SPECKS = 22;
/** How large a speck is across, in metres, at its largest: a flake of snow has to show on a phone as a cluster. */
const ACROSS = { snow: 0.075, sparks: 0.05 } as const;

/** A number from 0 to 1 that is always the same for `i` and `k`. */
const chance = (i: number, k: number): number => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Speck {
  x: number;
  y: number;
  z: number;
  /** Across, in metres: 0 before it comes and once it is gone. */
  size: number;
}

/** The point a share `t` of the way along `points`, its height too. */
export function alongPoints(points: readonly Spot[], t: number): Spot {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.z - points[i]!.z));
  let left = Math.max(0, Math.min(1, t)) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]! || i === lengths.length - 1) {
      const k = lengths[i] ? Math.min(1, left / lengths[i]!) : 1;
      const [a, b] = [points[i]!, points[i + 1]!];
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k };
    }
    left -= lengths[i]!;
  }
  return points[0]!;
}

/**
 * Speck `i` of a stir, a share `t` of the way through it. They come one after another. Under `reduced`
 * motion they go the same way without whirling.
 */
export function speckAt(stir: StirDef, i: number, t: number, reduced: boolean): Speck {
  const of = stir.of === "sparks" ? "sparks" : "snow";
  // Each lives for a part of the whole, and the last goes as it ends.
  const life = stir.drift ? 0.55 : 0.6;
  const own = Math.max(0, Math.min(1, (t - (1 - life) * (i / SPECKS)) / life));
  const size = ACROSS[of] * (0.55 + 0.45 * chance(i, 1)) * Math.min(1, own / 0.15, (1 - own) / 0.25);
  const about = chance(i, 2) * Math.PI * 2 + (reduced ? 0 : own * (of === "snow" ? 5 : 2));
  if (stir.drift) {
    const p = alongPoints([stir.at, ...stir.drift], own);
    const off = 0.05 + 0.13 * chance(i, 3);
    return { x: p.x + Math.cos(about) * off, y: (p.y ?? 0) + 0.05 + 0.1 * Math.sin(own * Math.PI) + off * Math.sin(about) * 0.6, z: p.z + Math.sin(about) * off, size };
  }
  const off = (of === "snow" ? 0.12 + 0.28 * own : 0.05 + 0.12 * own) * (0.6 + 0.8 * chance(i, 3));
  // Snow goes up and settles again. Sparks go up, the smaller the faster, and out.
  const up = of === "snow" ? Math.sin(own * Math.PI) * (0.25 + 0.55 * chance(i, 4)) : own * (0.6 + 0.7 * chance(i, 4));
  return { x: stir.at.x + Math.cos(about) * off, y: (stir.at.y ?? 0) + 0.04 + up, z: stir.at.z + Math.sin(about) * off, size };
}
