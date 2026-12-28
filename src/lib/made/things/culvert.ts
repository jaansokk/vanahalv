// A culvert of concrete well rings: a brook goes through it under a road. Such rings, a metre across
// inside, are cast to line wells, and laid end to end they carry many a small Estonian road over a
// brook or a ditch.
//
// Its origin is under the middle of the road, on the level the ground lies at round it, and the brook
// runs through it along z. The road is the level's own: it rises to CULVERT.crest over the pipe, and the
// ground goes down from its edges, `road` out from the middle, to the brook's bed, `bed` out. The pipe
// comes out of that bank at both ends. At the end where one can look into it the level leaves its
// ground out (`MOUTH`), and what is there is drawn here.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ease, mix, rolls, toned } from "../growing";
import { ball, grained, merged, put, sheet, type Drawn, type V3 } from "../kit";
import { restStone } from "../stones";
import { tuft } from "./folded";

const PI = Math.PI;
/** The pipe: its radius inside, how thick it is and how high its middle; how long a ring is and how many there are; and the road over it. */
export const CULVERT = { inner: 0.5, wall: 0.1, y: -0.5, ring: 0.9, rings: 5, crest: 0.3, road: 1.8, bed: 2.4 } as const;
const OUTER = CULVERT.inner + CULVERT.wall;
/** How far out from the middle its two ends are. */
export const HALF = (CULVERT.ring * CULVERT.rings) / 2;
/** How low it is inside, and the brook's bed before it and after it. */
export const INVERT = CULVERT.y - CULVERT.inner;
export const BED = INVERT + 0.03;
/** Where the level draws no ground, at the end the brook comes out of: before the opening, no wider than the pipe is inside. */
export const MOUTH = { x: [-CULVERT.inner, CULVERT.inner], z: [CULVERT.road - 0.06, CULVERT.bed + 0.02] } as const;

/** One ring from `z0` to `z1`: its two round sides, and its ends with the lip that the next one sits in. */
function ringAt(z0: number, z1: number, seed: number): BufferGeometry {
  const round = (r: number, flip: boolean, from: number, to: number, along: number) =>
    sheet(48, along, (u, v): V3 => [Math.cos(u * 2 * PI) * r, Math.sin(u * 2 * PI) * r, mix(from, to, v)], { flip });
  const lip = 0.022;
  const mid = CULVERT.inner + CULVERT.wall * 0.52;
  const end = (z: number, way: 1 | -1) => {
    const face = (r0: number, r1: number, a: number, b: number) =>
      sheet(48, 1, (u, v): V3 => [Math.cos(u * 2 * PI) * mix(r0, r1, v), Math.sin(u * 2 * PI) * mix(r0, r1, v), mix(a, b, v)], { flip: way === -1 });
    // Its inner half stands back from its outer half, and its rims are worn.
    const back = z - way * lip;
    return [face(CULVERT.inner, CULVERT.inner + 0.01, back - way * 0.01, back), face(CULVERT.inner + 0.01, mid, back, back), face(mid, mid + 0.004, back, z), face(mid + 0.004, OUTER - 0.012, z, z), face(OUTER - 0.012, OUTER, z, z - way * 0.012)];
  };
  return grained(merged([round(OUTER, true, z0 + 0.012, z1 - 0.012, 3), round(CULVERT.inner, false, z0 + 0.03, z1 - 0.03, 3), ...end(z1, 1), ...end(z0, -1)]), seed, 0.1);
}

/** The rings, none quite in line with the next: pale outside, dark and wet within and along the water. */
function rings(): Drawn[] {
  const random = mulberry32(906);
  const all = Array.from({ length: CULVERT.rings }, (_, i) => {
    const from = -HALF + i * CULVERT.ring;
    const last = i === 0 || i === CULVERT.rings - 1;
    const off: V3 = [(random() - 0.5) * 0.024, CULVERT.y + (random() - 0.5) * 0.016 * (last ? 1 : 0.6), 0];
    return put(ringAt(from + 0.004, from + CULVERT.ring - 0.004, 60 + i), off);
  });
  const tone = (x: number, y: number, z: number) => {
    const r = Math.hypot(x, y - CULVERT.y);
    const inside = r < CULVERT.inner + 0.03;
    const deep = HALF - Math.abs(z);
    // Wet as high as the brook comes in a flood, with a green black edge to it.
    const wet = mix(0.5, 1, ease(INVERT + 0.3, INVERT + 0.42 + 0.05 * rolls(x * 3, 1, z * 3), y));
    // Earth has run down over its crown from the bank.
    const run = 1 - 0.22 * Math.max(0, rolls(x * 5, 4, z * 1.4)) * ease(CULVERT.y, CULVERT.y + OUTER, y);
    return wet * run * (inside ? mix(0.62, 0.03, ease(0, 1.05, deep)) : 1.05);
  };
  return [{ surface: "concrete", geometry: toned(merged(all), tone) }];
}

/** The bank as the level lays it between the road's edge and the brook's bed: `d` out from the middle. */
const bankAt = (d: number): number => {
  const [a, b] = [Math.max(1e-3, d - CULVERT.road) ** -4, Math.max(1e-3, CULVERT.bed - d) ** -4];
  return d <= CULVERT.road ? CULVERT.crest : d >= CULVERT.bed ? BED : (a * CULVERT.crest + b * BED) / (a + b);
};
/** How high the pipe's outside is, `x` from its middle. */
const shell = (x: number): number => (Math.abs(x) < OUTER ? CULVERT.y + Math.sqrt(OUTER * OUTER - x * x) : -Infinity);

/** The turf that hangs over the pipe from the road's edge, in place of the ground left out there, and the stones set round it to hold the bank. */
function bank(way: 1 | -1): Drawn[] {
  const random = mulberry32(way === 1 ? 31 : 32);
  const wide = 0.98;
  /** How far out the turf goes: over the pipe it ends where the bank has come down to it, within its wall. */
  const LIP = HALF - 0.06;
  const at = (x: number, d: number) => {
    const sod = (0.035 + 0.02 * rolls(x * 3, d * 3, way)) * ease(wide, wide - 0.25, Math.abs(x));
    return Math.max(bankAt(d + 0.05 * rolls(x * 4, way, 3)) + sod, shell(x) - CULVERT.wall * 0.6);
  };
  const turf = sheet(44, 20, (u, v): V3 => {
    const x = mix(-wide, wide, u);
    const d = mix(CULVERT.road - 0.12, LIP, v);
    // On the road's side it goes in under the road.
    return [x, at(x, d) - 0.06 * ease(0.12, 0, v), way * d];
  }, { flip: way === -1 });
  // It thins out into the level's own grass beside the pipe and by the road.
  toned(turf, (x, _, z) => ease(wide, 0.66, Math.abs(x)) * ease(CULVERT.road - 0.12, CULVERT.road + 0.02, Math.abs(z)));
  const grass: BufferGeometry[] = [];
  for (let i = 0; i < 170; i++) {
    const x = (random() * 2 - 1) * wide * 1.1;
    const d = mix(CULVERT.road + 0.02, LIP - 0.02, random() ** 0.8);
    // Most of it along the edge, where it hangs out over the ring.
    if (at(x, d) < shell(x) - 0.01) continue;
    grass.push(put(tuft(0.07 + 0.13 * random() ** 2, 8, 700 + i * 2 + (way === 1 ? 0 : 1), 1, 0.012), [x, at(x, d) - 0.012, way * d]));
  }
  const stones: BufferGeometry[] = [];
  // Set in along its foot, flat and half sunk, so that the brook doesn't wash the bank out.
  for (const s of [-1, 1]) for (const [x, y, d, size] of [[0.74, 0.03, 2.3, 0.3], [0.72, 0.02, 2.62, 0.26], [0.98, 0.1, 2.36, 0.28], [0.78, 0.2, 2.2, 0.24], [0.8, 0.02, 2.95, 0.2]] as const) {
    const k = size * (0.85 + 0.3 * random());
    stones.push(toned(put(restStone(k * 1.5, k * 0.6, k * 1.1, 300 + Math.round(random() * 900), 3), [s * (x + 0.06 * random()), BED + y - k * 0.2, way * d], [0.1 * (random() - 0.5), random() * 6, 0.1 * (random() - 0.5)]), 0.62 + 0.24 * random()));
  }
  return [{ surface: "turfEdge", geometry: turf }, { surface: "turf", geometry: merged(grass) }, { surface: "fieldstone", geometry: merged(stones) }];
}

/** The bed right before the opening, up to where the level's ground goes on: gravel the brook has washed out of the pipe. */
function bed(): Drawn[] {
  const random = mulberry32(44);
  const floor = sheet(10, 8, (u, v): V3 => {
    const [x, z] = [mix(-0.72, 0.72, u), mix(HALF - 0.1, CULVERT.bed + 0.3, v)];
    return [x, BED - 0.012 - 0.09 * ease(0.42, 0.72, Math.abs(x)) - 0.09 * ease(0.65, 1, v) + 0.012 * rolls(x * 6, 1, z * 6), z];
  });
  const pebbles = Array.from({ length: 46 }, () => {
    const size = 0.022 + 0.05 * random() ** 2;
    return toned(put(ball(size, [1.25, 0.6, 1], 0.2, 1), [(random() - 0.5) * 1.1, BED + size * 0.1, HALF + 0.06 + 1 * random()], [0, random() * 6, 0]), 0.7 + 0.35 * random());
  });
  return [{ surface: "mud", geometry: toned(floor, 1.3) }, { surface: "fieldstone", geometry: merged(pebbles) }];
}

const culvert: MadeThing = {
  id: "road-culvert",
  name: "Culvert of well rings under a road",
  category: "terrain",
  settings: ["water", "road", "field"],
  draw: () => [...rings(), ...bank(1), ...bank(-1), ...bed()],
  // The pipe's four sides, and the bank beside it, all of it lower than the road.
  body: [
    { at: [0, CULVERT.y + OUTER - CULVERT.wall / 2, 0], size: [2 * CULVERT.inner, CULVERT.wall, 2 * HALF] },
    { at: [0, INVERT - CULVERT.wall / 2, 0], size: [2 * CULVERT.inner, CULVERT.wall, 2 * HALF] },
    ...[-1, 1].map((s): BodyBox => ({ at: [s * (CULVERT.inner + 0.3), CULVERT.y, 0], size: [0.6, 2 * OUTER, 2 * HALF] })),
  ],
  references: [],
  changed: "",
  guessed: "It was made without a picture, from the measures of a well ring as they are cast: a metre across inside and 10 cm thick. How long each is, how they lie and the stones round the ends are guessed.",
};

export default [culvert];
