// The ox of ./ox.mjs with horns, and the breed's old pattern: back, belly and legs white, with a coloured patch along
// each side that runs on into a coloured neck and head.

import { line } from "./kit/cattle.mjs";
import { join, mirrored, tube } from "./kit/shape.mjs";
import { oxWith } from "./ox.mjs";

/** The left horn: out from the poll, then ahead and up, `[at, thickness]`. */
const HORN = [[[0.055, 1.15, 1.13], 0.042], [[0.145, 1.172, 1.137], 0.04], [[0.23, 1.197, 1.165], 0.035], [[0.28, 1.24, 1.21], 0.028], [[0.297, 1.29, 1.245], 0.02], [[0.293, 1.347, 1.268], 0]];
const rings = (from, to) => HORN.slice(from, to).map(([at, r]) => ({ at, r, bone: "Head" }));

/** The upper and the lower edge of the patch along the body. */
const TOP = line([[-0.7, 0.98], [-0.5, 1.06], [-0.2, 1.09], [0.2, 1.08], [0.42, 1.1], [0.6, 1.3]]);
const BOTTOM = line([[-0.7, 0.9], [-0.5, 0.86], [-0.25, 0.75], [0.15, 0.71], [0.4, 0.76], [0.62, 0.76], [0.8, 0.7], [0.95, 0.5]]);
/** Above 0 where it is white. */
function white([x, y, z]) {
  const s = x < 0 ? 2 : 0;
  const uneven = 0.02 * Math.sin(z * 17 + s) + 0.014 * Math.sin(z * 39 + 2 * s);
  return Math.max(y - TOP(z) + uneven, BOTTOM(z) - y + 0.8 * Math.sin(3 * s + 1) * uneven, -0.63 - z + 0.03 * Math.sin(y * 19 + s));
}

export default function ox_horned() {
  const horn = join(tube(rings(0, 5), { mat: "horn", sides: 6 }), tube(rings(4, 6), { mat: "hoof", sides: 6 }));
  return oxWith([horn, mirrored(horn)], { colours: { white: "#e3d8c6", horn: "#d6c9ab" }, marks: [["white", ["coat", "dark"], white]] });
}
