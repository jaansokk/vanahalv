// Ground whose edges wander, for a place seen from above: one stretch after another along x, each as wide
// as it is given, with bounds along both sides so that nobody walks off it. What grows there stands
// right up to its edge, so the bends are what the player sees of it.

import type { Area, Id, ShapeDef } from "@vanahalv/level";

/** From `x[0]` to `x[1]`, and from `z[0]`, away from the camera, to `z[1]`. */
type Stretch = readonly [x0: number, x1: number, z0: number, z1: number];

export interface Stretches {
  shapes: ShapeDef[];
  ground: Id[];
  bounds: Id[];
}

const COLOUR = "#4f5140";
/** How far out the walls across its two open ends go, where the ground before or after may be wider. */
const ENDS = 9;

/** `list` in order along x, each beginning where the last ended. `hole` is left out, for a made place that has its own ground. */
export function stretches(id: Id, list: readonly Stretch[], hole?: Area): Stretches {
  const shapes: ShapeDef[] = [];
  const [ground, bounds]: [Id[], Id[]] = [[], []];
  const land = (x0: number, x1: number, z0: number, z1: number) => {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    ground.push(`${id}-ground-${ground.length}`);
    shapes.push({ id: ground.at(-1)!, at: [(x0 + x1) / 2, -0.5, (z0 + z1) / 2], size: [x1 - x0, 1, z1 - z0], colour: COLOUR });
  };
  const bound = (x0: number, x1: number, z0: number, z1: number) => {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    bounds.push(`${id}-bound-${bounds.length}`);
    shapes.push({ id: bounds.at(-1)!, at: [(x0 + x1) / 2, 2, (z0 + z1) / 2], size: [x1 - x0, 4, z1 - z0], colour: COLOUR });
  };
  list.forEach(([x0, x1, z0, z1], i) => {
    // Only where they truly overlap: 88.2 + 4.9 is a hair past 93.1.
    const holed = hole && hole.x[0] < x1 - 0.01 && hole.x[1] > x0 + 0.01;
    if (holed) {
      land(x0, x1, z0, hole.z[0]);
      land(x0, x1, hole.z[1], z1);
    } else land(x0, x1, z0, z1);
    bound(x0, x1, z0 - 0.2, z0);
    bound(x0, x1, z1, z1 + 0.2);
    // Across the step in from the wider of two, on the wider one's side. At the first and the last, right out.
    const step = (x: number, side: 1 | -1, [n, s]: readonly [number, number]) => {
      const [a, b] = side === 1 ? [x - 0.2, x] : [x, x + 0.2];
      bound(a, b, z0, Math.min(n, z1));
      bound(a, b, Math.max(s, z0), z1);
    };
    const [before, after] = [list[i - 1], list[i + 1]];
    if (before) step(x0, -1, [before[2], before[3]]);
    else {
      bound(x0, x0 + 0.2, -ENDS, z0);
      bound(x0, x0 + 0.2, z1, ENDS);
    }
    if (after) step(x1, 1, [after[2], after[3]]);
    else {
      bound(x1 - 0.2, x1, -ENDS, z0);
      bound(x1 - 0.2, x1, z1, ENDS);
    }
  });
  return { shapes, ground, bounds };
}
