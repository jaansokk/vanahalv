// The ground's patterns as the shader reads them (../../lib/level/landscape/patterns.ts), made when the first
// land is and shared by all.

import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat, RedFormat, RepeatWrapping, UnsignedByteType } from "three";
import { CELLS, POINTS, UNDER, cellNumbers, pebblePicture } from "../../lib/level/landscape/patterns";
import { tsl, type N } from "../gpu/tsl";

const { float, floor, max, texture, vec2 } = tsl;

const once = <T,>(make: () => T): (() => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};

/** It begins again at its edges, and is read smoothly and at its full size however far off, as what is worked out at each point is. */
function laid(t: DataTexture): DataTexture {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
const cells = once(() => laid(new DataTexture(Uint16Array.from(cellNumbers(), DataUtils.toHalfFloat), CELLS, CELLS, RedFormat, HalfFloatType)));
const pebbles = once(() => laid(new DataTexture(pebblePicture(), CELLS * POINTS, CELLS * POINTS, RGFormat, UnsignedByteType)));

/** Makes them now, before the land's shader asks. */
export function makePatterns(): void {
  cells();
  pebbles();
}

/** Smooth noise over a plane, from 0 to 1: `noise2` of ../gpu/tsl.ts, in steps too fine to see but in the slope of a wide swell. */
export const readNoise = (at: N): N => {
  const p: N = at.toVar();
  const i: N = floor(p).toVar();
  const t: N = p.sub(i).toVar();
  return texture(cells(), i.add(t.mul(t).mul(float(3).sub(t.mul(2)))).add(0.5).div(CELLS)).level(0).r;
};

/** Pebbles, one to a cell: how high each stands, and a number of its own. Between them the height is 0, and the number that of the nearest. */
export const readPebbles = (at: N): N => {
  const read: N = texture(pebbles(), at.div(CELLS)).level(0).rg.toVar();
  return vec2(max(read.x.mul(1 + UNDER).sub(UNDER), 0), read.y);
};
