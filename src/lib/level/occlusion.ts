// Whether something in a level stands between the camera and Elli, so that it can be faded enough
// to see her through it while it still blocks her and anyone's sight. Pure, so it can be tested.

import type { Vec3 } from "../controls";

/** An axis-aligned box in the world, from its lowest corner to its highest. */
export interface Bounds {
  min: Vec3;
  max: Vec3;
}

/** How visible a faded shape stays, so its form still reads. */
export const FADED = 0.3;

/** How far past a box's faces it still counts as in the way, in metres: about the width of her shoulders. */
export const SIGHT_PAD = 0.2;

/**
 * Whether the straight line from `eye` to `to` passes through `box`, grown by `pad` on every side,
 * before it reaches `to`. A box that holds `to` itself, such as ground she stands waist-deep in,
 * doesn't count: it can't be seen through by fading.
 */
export function blocksSight(eye: Vec3, to: Vec3, box: Bounds, pad = SIGHT_PAD): boolean {
  const inside = (p: Vec3, g: number) =>
    p.x >= box.min.x - g && p.x <= box.max.x + g && p.y >= box.min.y - g && p.y <= box.max.y + g && p.z >= box.min.z - g && p.z <= box.max.z + g;
  if (inside(to, 0)) return false;
  // Right beside it, only the box itself counts, so a wall behind her doesn't fade as she leans on it.
  if (pad > 0 && inside(to, pad)) return blocksSight(eye, to, box, 0);
  let near = 0;
  let far = 1;
  for (const k of ["x", "y", "z"] as const) {
    const d = to[k] - eye[k];
    const lo = box.min[k] - pad;
    const hi = box.max[k] + pad;
    if (Math.abs(d) < 1e-9) {
      if (eye[k] < lo || eye[k] > hi) return false;
      continue;
    }
    let t0 = (lo - eye[k]) / d;
    let t1 = (hi - eye[k]) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    near = Math.max(near, t0);
    far = Math.min(far, t1);
    if (near > far) return false;
  }
  // Only before it reaches her: what stands behind her never hides her.
  return near < 1;
}
