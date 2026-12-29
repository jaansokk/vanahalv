// What the boy has in his hat, as it stands on a table (../made/things/berryHat.ts) and as he has it in
// his hands (./held.ts): berries, and a leafy twig, which is the same wherever it turns up. All of it is
// drawn larger than life, since it has to be told apart from as far as a level is seen.

import { hash3 } from "../random";
import { cross, plus, toned, unit } from "../made/growing";
import { ball, bent, merged, put, sheet, smooth, type Drawn, type V3 } from "../made/kit";
import type { SurfaceId } from "../made/surfaces";

/** How long the twig is, in metres. It lies along +z from the origin, where a hand or a keyhole has it. */
export const TWIG = 0.3;

/** A pointed leaf from `at` along `way`, its face to `out`: folded along its rib, and bent down at its tip. */
function leaf(at: V3, way: V3, out: V3, long: number, wide: number, tone: number): Drawn["geometry"] {
  const d = unit(way);
  const side = unit(cross(d, out));
  const up = cross(side, d);
  const g = sheet(4, 7, (u, v) => {
    const s = 2 * u - 1;
    const w = (wide / 2) * Math.sin(Math.PI * v ** 0.8) ** 0.95;
    const lift = Math.abs(s) * w * 0.35 - long * 0.22 * v * v;
    return plus(plus(plus(at, d, long * v), side, s * w), up, lift);
  });
  const rib = (x: number, y: number, z: number) => Math.abs((x - at[0]) * side[0] + (y - at[1]) * side[1] + (z - at[2]) * side[2]);
  return toned(g, (x, y, z) => tone * (rib(x, y, z) < 0.003 ? 0.78 : 1.06));
}

/** A leafy twig, a young shoot still green, with three broad leaves on its outer half, so that its foot goes through a hole. */
export function twig(part?: string): Drawn[] {
  const line: V3[] = [[0, 0, 0], [0.004, 0.003, 0.07], [-0.007, 0.011, 0.14], [0.005, 0.012, 0.21], [0.001, 0.022, TWIG - 0.015]];
  const face: V3 = [-0.35, 0.85, 0.3];
  return [{ surface: "leavesFresh", part, geometry: merged([
    toned(merged([
      bent(line, (t) => (0.0128 - 0.005 * t) * (1 + 0.28 * Math.exp(-(((t - 0.47) / 0.03) ** 2)) + 0.28 * Math.exp(-(((t - 0.72) / 0.03) ** 2))), 7, 24),
      bent([[-0.006, 0.011, 0.137], [-0.02, 0.018, 0.146], [-0.03, 0.022, 0.15]], 0.0042, 5, 4),
      bent([[0.005, 0.012, 0.21], [0.016, 0.018, 0.216], [0.026, 0.021, 0.219]], 0.0042, 5, 4),
    ]), 0.82),
    leaf([-0.028, 0.021, 0.149], [-0.8, 0.28, 0.62], face, 0.124, 0.084, 1.1),
    leaf([0.024, 0.02, 0.218], [0.82, 0.2, 0.55], face, 0.118, 0.08, 1.04),
    leaf([0.001, 0.021, TWIG - 0.018], [-0.12, 0.22, 1], face, 0.106, 0.076, 1.18),
  ]) }];
}

/** What turns something that lies along +z to lie along `way`, rolled about itself first. */
export function towards(way: V3, roll = 0): V3 {
  const [x, y, z] = unit(way);
  return [Math.atan2(-y, z), Math.asin(x), roll];
}

/** Berries of two kinds, each at its place, one kind here and the other there. */
export function berries(places: readonly V3[], seed: number): Drawn[] {
  const kinds = new Map<SurfaceId, Drawn["geometry"][]>();
  places.forEach((p, i) => {
    const red = smooth(p[0] * 17 + seed, 2, p[2] * 17 + seed) > 0.5;
    const r = 0.0155 * (0.9 + 0.22 * hash3(i, seed, 3));
    // The mark of the flower is a dark spot on top.
    const g = toned(ball(r, [1, 0.94, 1], 0, 1), (_x, y) => (y > r * 0.85 ? 0.55 : 1));
    toned(g, (red ? 1.15 : 0.72) * (0.85 + 0.3 * hash3(i, seed, 8)));
    const surface: SurfaceId = red ? "cardRed" : "linenBlue";
    kinds.set(surface, [...(kinds.get(surface) ?? []), put(g, p, [0.7 * (hash3(i, 1, seed) - 0.5), 0, 0.7 * (hash3(i, 2, seed) - 0.5)])]);
  });
  return [...kinds].map(([surface, all]) => ({ surface, geometry: merged(all) }));
}

/** Where something lies on the heap in the hat, `k` of the way from its middle to the band, at an angle: from the middle of the brim's plane, the hat's length along x. */
export const onHeap = (k: number, a: number, high = 0.036): V3 => [Math.cos(a) * k * 0.102, high * (1 - k * k) - 0.012, Math.sin(a) * k * 0.086];

/** The hat's fill of berries. */
export function heapOfBerries(): Drawn[] {
  const n = 42;
  return [
    ...berries(Array.from({ length: n }, (_, i) => onHeap(Math.sqrt((i + 0.4) / n), i * 2.39996)), 4),
    // The dark between them.
    { surface: "linenBlue", geometry: toned(put(ball(1, [0.106, 0.034, 0.09], 0, 2), [0, -0.02, 0]), 0.3) },
  ];
}
