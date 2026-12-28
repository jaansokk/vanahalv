// Field stones worn by ice, with a top flat enough to sit, kneel or step on, and the grass that grows
// up round them.

import { BufferAttribute, IcosahedronGeometry, type BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../random";
import { rolls } from "./growing";
import { merged, own, put, type V3 } from "./kit";
import { tuft } from "./things/folded";

/** A stone `w` by `h` by `d` at the origin, `h` of it above the ground and a third as much below. `detail` is how finely it is made. */
export function restStone(w: number, h: number, d: number, seed: number, detail = 5): BufferGeometry {
  const ico = new IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Broad planes, as if knocked off, and a little unevenness over them.
    const k = 0.94 + 0.17 * rolls(x * 1.1 + seed, y * 1.1, z * 1.1) + 0.05 * rolls(x * 3.1, y * 3.1 + seed, z * 3.1);
    const square = 1 / Math.max(0.78, (Math.abs(x) ** 3.4 + Math.abs(y) ** 3.4 + Math.abs(z) ** 3.4) ** (1 / 3.4));
    const p: V3 = [x * k * square, y * k * square, z * k * square];
    // The top gives way to a plane that dips a little, so that whoever sits there doesn't slide off.
    const top = 0.74 + 0.05 * rolls(p[0] * 1.5 + seed, 3, p[2] * 1.5) + 0.05 * Math.hypot(p[0], p[2]);
    const y1 = p[1] > top - 0.2 ? top - 0.2 + 0.2 * Math.tanh((p[1] - top + 0.2) / 0.2) : p[1];
    at.setXYZ(i, (p[0] * w) / 1.96, ((y1 + 0.35) / 1.09) * h, (p[2] * d) / 1.96);
  }
  g.computeVertexNormals();
  return own(g);
}

/** Grass round the foot of a stone `w` by `d`, `high` at the most. */
export function grownIn(w: number, d: number, seed: number, count: number, high = 0.15): BufferGeometry {
  const random = mulberry32(seed);
  return merged(Array.from({ length: count }, (_, i) => {
    const a = random() * Math.PI * 2;
    return put(tuft(high * (0.5 + 0.5 * random()), 6, seed + i, 0.6), [Math.cos(a) * w * 0.5 * (0.95 + 0.15 * random()), 0, Math.sin(a) * d * 0.5 * (0.95 + 0.15 * random())]);
  }));
}
