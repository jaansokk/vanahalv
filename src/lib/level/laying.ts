// The ground a scene lays for Elli to stand on, as the level's own shapes: flat ground, slopes along x,
// the walls nobody sees that hold her in, and ground whose edges wander. Under a landscape that names
// them none is drawn as a box, so they have one colour, the ground's, for a scene that has none yet.

import { ramp } from "../walkIn/building";
import type { Area, Id, ShapeDef } from "./contract";

/** From the lower to the higher, in metres. */
type Span = readonly [from: number, to: number];

const EARTH = "#4f5140";

const box = (id: Id, [x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span): ShapeDef => ({ id, at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], colour: EARTH });

/** Level ground over `x` and `z`, its top at `top`, and `deep` metres of it below that, for a bank whose side shows. */
export const flat = (id: Id, x: Span, z: Span, top = 0, deep = 1): ShapeDef => box(id, x, [top - deep, top], z);

/** Ground over `z` that falls along x from `top` to `foot`, whichever of them is further along it. */
export const slope = (id: Id, z: Span, foot: { at: number; y: number }, top: { at: number; y: number }): ShapeDef => ({ id, ...ramp("x", z, foot, top), colour: EARTH });

/** A wall that only holds Elli in, over `x` and `z`. Name it in the landscape's `bounds`, so that it isn't seen. From lower ground than 0, say how low in `y`. */
export const bound = (id: Id, x: Span, z: Span, y: Span = [0, 4]): ShapeDef => box(id, x, y, z);

/** From `x[0]` to `x[1]`, and from `z[0]`, away from the camera, to `z[1]`. */
type Stretch = readonly [x0: number, x1: number, z0: number, z1: number];

export interface Stretches {
  shapes: ShapeDef[];
  ground: Id[];
  bounds: Id[];
}

/** How far out the walls across its two open ends go, where the ground before or after may be wider. */
const ENDS = 9;

/**
 * Ground whose edges wander, for a place seen from above: one stretch after another along x, each as wide
 * as it is given and beginning where the last ended, with bounds along both sides so that nobody walks off
 * it. What grows there stands right up to its edge, so the bends are what the player sees of it. `hole`
 * is left out, for a made place that has its own ground.
 */
export function stretches(id: Id, list: readonly Stretch[], hole?: Area): Stretches {
  const shapes: ShapeDef[] = [];
  const [ground, bounds]: [Id[], Id[]] = [[], []];
  const lay = (kind: "ground" | "bound", to: Id[], x0: number, x1: number, z0: number, z1: number) => {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    to.push(`${id}-${kind}-${to.length}`);
    shapes.push((kind === "ground" ? flat : bound)(to.at(-1)!, [x0, x1], [z0, z1]));
  };
  const land = (x0: number, x1: number, z0: number, z1: number) => lay("ground", ground, x0, x1, z0, z1);
  const hold = (x0: number, x1: number, z0: number, z1: number) => lay("bound", bounds, x0, x1, z0, z1);
  list.forEach(([x0, x1, z0, z1], i) => {
    // Only where they truly overlap: 88.2 + 4.9 is a hair past 93.1.
    const holed = hole && hole.x[0] < x1 - 0.01 && hole.x[1] > x0 + 0.01;
    if (holed) {
      land(x0, x1, z0, hole.z[0]);
      land(x0, x1, hole.z[1], z1);
    } else land(x0, x1, z0, z1);
    hold(x0, x1, z0 - 0.2, z0);
    hold(x0, x1, z1, z1 + 0.2);
    // Across the step in from the wider of two, on the wider one's side. At the first and the last, right out.
    const step = (x: number, side: 1 | -1, [n, s]: readonly [number, number]) => {
      const [a, b] = side === 1 ? [x - 0.2, x] : [x, x + 0.2];
      hold(a, b, z0, Math.min(n, z1));
      hold(a, b, Math.max(s, z0), z1);
    };
    const [before, after] = [list[i - 1], list[i + 1]];
    if (before) step(x0, -1, [before[2], before[3]]);
    else {
      hold(x0, x0 + 0.2, -ENDS, z0);
      hold(x0, x0 + 0.2, z1, ENDS);
    }
    if (after) step(x1, 1, [after[2], after[3]]);
    else {
      hold(x1 - 0.2, x1, -ENDS, z0);
      hold(x1 - 0.2, x1, z1, ENDS);
    }
  });
  return { shapes, ground, bounds };
}
