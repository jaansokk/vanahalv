// A pair of pale round eyes: the only sign by which a level's devils in disguise are known. Every
// thing that is one of them in secret has the same pair, whatever it looks like, and nothing else
// about it shows. They give off a faint light of their own, which reads at night, in fog and by day.

import type { BufferGeometry } from "three";
import type { PartPose } from "./contract";
import { cross, plus, unit } from "./growing";
import { ball, put, type Drawn, type V3 } from "./kit";

export interface EyePair {
  /** How large one is: its radius, in metres. */
  size: number;
  /** How far apart they are, from middle to middle. */
  gap: number;
  /** The point between them, on the face of what they are in. */
  at: V3;
  /** Which way they look. */
  way: V3;
  /** Which way is up for them: straight up by default, and it can't be the way they look. */
  up?: V3;
  /** The part they are, which a state opens or shuts. */
  part?: string;
}

/** The part a pair is unless it says otherwise. */
export const EYES = "eyes";

/** A tone this low lets less than half of the fog lie over them (../../world/surface.ts), so they show through it. Their light is their own, and stays as it is. */
const UNFOGGED = 0.04;

/** The pair, open: each a pale disc that bulges a little and dims towards its edge, in a dark hollow just wider than itself, which sets it off by day. */
export function eyes({ size, gap, at, way, up = [0, 1, 0], part = EYES }: EyePair): Drawn[] {
  const out = unit(way);
  const across = unit(cross(up, out));
  const over = cross(out, across);
  // From a pair that looks along +z to one that looks along `way`.
  const facing = (g: BufferGeometry, p: V3) => {
    const place = g.getAttribute("position");
    const normal = g.getAttribute("normal");
    for (const [from, shift] of [[place, p], [normal, [0, 0, 0] as V3]] as const) {
      for (let i = 0; i < from.count; i++) {
        const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)];
        from.setXYZ(i, across[0] * x + over[0] * y + out[0] * z + shift[0], across[1] * x + over[1] * y + out[1] * z + shift[1], across[2] * x + over[2] * y + out[2] * z + shift[2]);
      }
    }
    return g;
  };
  const lit = (g: BufferGeometry) => {
    const grain = g.getAttribute("grain");
    for (let i = 0; i < grain.count; i++) grain.setW(i, UNFOGGED);
    return g;
  };
  return ([-1, 1] as const).flatMap((side): Drawn[] => {
    const middle = plus(at, across, (side * gap) / 2);
    return [
      { part, surface: "eyeHollow", geometry: facing(put(ball(size, [1.3, 1.24, 0.3], 0.1, 2), [0, 0, -size * 0.12]), middle) },
      { part, surface: "eyeEdge", geometry: facing(lit(ball(size, [1, 1, 0.4], 0, 3)), middle) },
      { part, surface: "eyePale", geometry: facing(lit(put(ball(size * 0.76, [1, 1, 0.4], 0, 3), [0, 0, size * 0.15])), middle) },
    ];
  });
}

/**
 * How a pair is when it is shut: drawn down to a slit from above and below, and then not there, so
 * what it is in looks like nothing but itself. Its `up` is to run along one of the thing's own ways.
 */
export function shutEyes({ at, up = [0, 1, 0] }: Pick<EyePair, "at" | "up">): PartPose {
  const slit = (n: number) => (Math.abs(n) > 0.7 ? 0.05 : 1);
  return { scale: [slit(up[0]), slit(up[1]), slit(up[2])], about: at, hidden: true };
}
