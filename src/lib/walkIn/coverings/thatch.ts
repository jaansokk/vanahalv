// Thatch. TEMPORARY: the heritage farmhouse's old thatch, until the first building with a thatched
// roof makes it properly.

import { roofShape, type Segment } from "../../buildings";
import { merged, polygons, rod, v } from "../shapes";
import type { CoveringMaker } from "./index";

export const thatch: CoveringMaker = {
  roof: (roof) => {
    const shape = roofShape(roof);
    const t = roof.thatch;
    const rolls = [
      ...shape.eaves.map((s) => [s, t] as const),
      ...shape.hips.map((s) => [s, t * 0.9] as const),
      ...shape.verges.map((s) => [s, t * 0.8] as const),
      [shape.ridge, t * 1.3] as const,
    ].filter(([s]) => v(s[0]).distanceTo(v(s[1])) > 0.01);
    return [
      {
        surface: "thatch",
        geometry: merged([
          polygons(shape.faces, t * 0.4),
          ...rolls.map(([[a, e], radius]: readonly [Segment, number]) => {
            // Run each roll a little past its ends, so the corners close.
            const d = v(e).sub(v(a)).normalize().multiplyScalar(radius * 0.6);
            return rod(v(a).sub(d), v(e).add(d), radius, 9);
          }),
        ]),
      },
    ];
  },
  slope: (face) => [{ surface: "thatch", geometry: polygons([[...face]], 0.1) }],
};
