// The smooth noise that wood, stone, cloth and bark are mottled and grained with, as a block of numbers worked out
// once: one for each cell of space. The shaders worked out eight of them for every noise at every point of every
// picture, and a made surface lays up to twelve noises over one another.
//
// The block begins again every CELLS cells. Round the origin, half as far each way, its numbers are the very ones
// the shaders worked out. Further off the noise is of the same kind, but lies otherwise.

/** How many cells the block has each way. */
export const CELLS = 64;

const fract = (v: number): number => v - Math.floor(v);
/** What a cell's number is made of, for each of its three places. */
const own = (i: number): number => fract(i * 0.3183099 + 0.1) * 17;

/** The number from 0 to 1 of the cell of space at whole `x`, `y` and `z`. */
export function cellNumber(x: number, y: number, z: number): number {
  const a = own(x);
  const b = own(y);
  const c = own(z);
  return fract(a * b * c * (a + b + c));
}

/** The place in space that a cell of the block stands for: the nearest to the origin. */
const placeOf = (i: number): number => (i < CELLS / 2 ? i : i - CELLS);

/** The number of each cell, along x first, then y, then z. */
export function noiseBlock(): Float32Array {
  const out = new Float32Array(CELLS ** 3);
  let n = 0;
  for (let z = 0; z < CELLS; z++) for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) out[n++] = cellNumber(placeOf(x), placeOf(y), placeOf(z));
  return out;
}
