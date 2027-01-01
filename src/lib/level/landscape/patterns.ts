// The patterns of the ground that never change, worked out once: a number for each cell of a plane, which its
// noise is made of, and a patch of pebbles. The ground's shader worked them out at every point of every picture,
// and the pebbles alone were a fifth of what a clearing cost to draw.
//
// Both begin again every CELLS cells. Round the origin, half as far each way, they are the very ones the shader
// would work out, so that nothing there has moved.

/** How many cells there are each way before a pattern begins again. */
export const CELLS = 256;
/** How many points of the pebbles' picture there are to a cell, each way. Their height is smooth, so few are enough for a sharp edge. */
export const POINTS = 8;
/** How far under the ground a pebble is followed, in its own height. Read between two points, its edge would be ragged if there were nothing beyond it. */
export const UNDER = 0.5;

const fract = (v: number): number => v - Math.floor(v);

/** A number from 0 to 1 for each point of a plane: `hash2` of ../../../world/gpu/tsl.ts. */
export function hash2(x: number, y: number): number {
  const [a, b] = [fract(x * 0.1031), fract(y * 0.1031)];
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2 * d) * (a + d));
}

/** The cell of the plane that a cell of the picture stands for: the nearest to the origin. */
const cellOf = (i: number): number => (i < CELLS / 2 ? i : i - CELLS);

/** `hash2` of each cell, row by row. */
export function cellNumbers(): Float32Array {
  const out = new Float32Array(CELLS * CELLS);
  for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) out[y * CELLS + x] = hash2(cellOf(x), cellOf(y));
  return out;
}

/**
 * Pebbles, one to a cell, lying out of line and of many sizes: at each point how high the one there stands, and
 * a number of its own. Where two meet the higher is seen. 0 to 255 is a height from `UNDER` the ground to a
 * pebble's top, and a number from 0 to 1.
 */
export function pebblePicture(): Uint8Array {
  const side = CELLS * POINTS;
  const [high, own] = [new Float32Array(side * side).fill(-UNDER), new Float32Array(side * side)];
  for (let j = 0; j < CELLS; j++)
    for (let i = 0; i < CELLS; i++) {
      const [x, y] = [cellOf(i), cellOf(j)];
      const its = hash2(x + 7.3, y + 7.3);
      const middle = [i + 0.5 + (hash2(x, y) - 0.5) * 0.8, j + 0.5 + (hash2(x + 19.7, y + 19.7) - 0.5) * 0.8] as const;
      const size = its * its * 0.24 + 0.05;
      const narrow = its * 0.6 + 0.7;
      const wide = Math.sqrt(size * (1 + UNDER));
      const reach = [wide / narrow, wide] as const;
      // A point of the picture lies in the middle of its own small square.
      const first = (k: 0 | 1) => Math.ceil((middle[k] - reach[k]) * POINTS - 0.5);
      const last = (k: 0 | 1) => Math.floor((middle[k] + reach[k]) * POINTS - 0.5);
      for (let v = first(1); v <= last(1); v++)
        for (let u = first(0); u <= last(0); u++) {
          const [dx, dy] = [((u + 0.5) / POINTS - middle[0]) * narrow, (v + 0.5) / POINTS - middle[1]];
          const h = 1 - (dx * dx + dy * dy) / size;
          const at = ((v + side) % side) * side + ((u + side) % side);
          if (h > high[at]!) [high[at], own[at]] = [h, its];
        }
    }
  const out = new Uint8Array(side * side * 2);
  for (let k = 0; k < side * side; k++) [out[k * 2], out[k * 2 + 1]] = [Math.round(((high[k]! + UNDER) / (1 + UNDER)) * 255), Math.round(own[k]! * 255)];
  return out;
}
