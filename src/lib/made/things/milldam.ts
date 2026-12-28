// The wooden dam of a small mill, for the pond in ./millpond.ts: a row of posts, no two of a height, with
// a panel of loose planks in each bay, a log bridge behind them to lift the panels from, a floor of
// planks for the water to fall on, and banks of earth held up with logs. A little always runs over one
// panel. By the bank is one narrow gate. It hangs from the short end of a long beam on a forked post,
// with a stone tied on it that brings it down. The beam's other end is over the grass, worn pale by
// hands: whoever hangs there sinks with it, and the gate comes up. Of the mill only the footing is
// left, and a stone in the grass.
//
// Its origin is the gate, on the level the ground is at round the pond. The pond is towards -x, the
// brook goes on towards +x, and the beam reaches out towards +z.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing, PartPose } from "../contract";
import { clamp, ease, mix, rolls, stem, toned } from "../growing";
import { ball, bent, hewn, merged, put, rod, sheet, uneven, type Drawn, type V2, type V3 } from "../kit";
import { grownIn, restStone } from "../stones";
import { tuft } from "./folded";
import { HALF as HALF_LONG, INVERT } from "./culvert";
import { WATER, flow } from "./millpond";

const PI = Math.PI;
/** Half the gate's opening, how thick the posts are, and from where to where the two bays beside it go. */
const HALF = 0.33;
const POST = 0.19;
const BAYS = [[-1.51, -0.52], [-2.66, -1.7]] as const;
/** How high the bridge behind the posts is. */
const BRIDGE = 0.7;
/** Where the woodwork ends towards either bank. */
const [NORTH, SOUTH] = [BAYS[1][0] - POST, HALF + POST] as const;
/** The panels and the gate are on the water's side of the posts, pressed against them by it. */
const PANEL = -0.13;
/** The floor the water falls on: how high it is at the gate, how far it goes, and how far it drops on the way. */
const FLOOR = -0.6;
const APRON = 1.85;
/** What a level's own ground leaves out for the floor, between the logs on both sides of it. */
export const FOOTPRINT = { x: [0.2, 1.95], z: [NORTH - 0.06, SOUTH + 0.06] } as const;
/** The bed of the brook below it, and how high the brook stands there. */
export const BELOW = -0.7;
export const BROOK = BELOW + 0.1;

/** Where the beam turns: how far out from the gate and how high. */
const PIVOT = { y: 1.97, z: 1.35 } as const;
/** The beam's two ends, and its thickness where it is held, which is the same all along there. */
const ENDS = [-0.22, 4.62] as const;
const THICK = 0.098;
/** How far it tips to either side of level, in radians, and how far the gate comes up with that. */
const TIP = 0.133;
const LIFT = 2 * TIP * PIVOT.z;
/** From where to where along the beam Elli can hang, out from the gate, and how high its top is there while the gate is shut. */
export const HANG = { from: 3.6, to: 4.5, top: PIVOT.y + THICK + Math.sin(TIP) * (4.05 - PIVOT.z) } as const;
/** How far the gate stays up on the log that has gone under it. */
const JAMMED = 0.2;

/** The beam with the gate `up` by so much. */
const tipped = (up: number): PartPose => ({ turn: [-TIP + up / PIVOT.z, 0, 0], about: [0, PIVOT.y, PIVOT.z] });

const sawn = (at: V3, r: number, along: "x" | "y" | "z"): Drawn => ({ surface: "logEnd", geometry: toned(put(ball(r * 0.98, along === "x" ? [0.12, 1, 1] : along === "y" ? [1, 0.14, 1] : [1, 1, 0.12], 0, 3), at), 0.8) });
/** A log or a stake, a little crooked, from one point to another. */
function pole(from: V3, to: V3, r: number, seed: number, { taper = 0.15, sides = 9, crook = 0.02 } = {}): BufferGeometry {
  const line = Array.from({ length: 5 }, (_, i): V3 => {
    const t = i / 4;
    const off = (k: number) => (i === 0 || i === 4 ? 0 : crook * rolls(seed * 3.1 + k * 7, t * 3, seed));
    return [mix(from[0], to[0], t) + off(1), mix(from[1], to[1], t) + off(2), mix(from[2], to[2], t) + off(3)];
  });
  return stem(line, (t, a) => r * (1 - taper * t) * (1 + 0.08 * rolls(Math.cos(a) * 1.5 + seed, t * 6, Math.sin(a) * 1.5)), { sides, steps: 8, seed, end: "broken" });
}

/** Wet and dark by the water, and paler above it. */
const wet = (k: number, line = WATER) => (_x: number, y: number) => k * mix(0.4, 1, ease(line - 0.05, line + 0.14, y));

function beam(): Drawn[] {
  const long = ENDS[1] - ENDS[0];
  const N = 30;
  const thick = (z: number) => mix(0.082, THICK, ease(0, 1.8, z));
  const line = Array.from({ length: N + 1 }, (_, i): V3 => {
    const z = ENDS[1] - (long * i) / N;
    const off = z < PIVOT.z ? Math.sin(((z - ENDS[0]) / (PIVOT.z - ENDS[0])) * PI) : 0;
    return [0.045 * off, PIVOT.y - 0.02 * off, z];
  });
  const wood = stem(line, (t, a) => {
    const z = ENDS[1] - long * t;
    const free = ease(PIVOT.z + 0.3, PIVOT.z + 0.6, z);
    const knots = 0.05 * rolls(Math.cos(a) * 1.4, z * 2.2, Math.sin(a) * 1.4) + 0.02 * rolls(Math.cos(a) * 5, z * 9, Math.sin(a) * 5);
    return thick(z) * (1 - 0.04 * Math.cos(4 * a)) * (1 + knots * (1 - 0.7 * free)) * (z > ENDS[1] - 0.03 ? 0.93 : 1);
  }, { sides: 14, steps: 54, seed: 4, end: "broken" });
  // Bark and weather, but for where hands have gone round it for longer than anybody remembers.
  const worn = (z: number) => ease(HANG.from - 0.5, HANG.from - 0.05, z) * ease(ENDS[1] + 0.05, ENDS[1] - 0.14, z);
  const out: Drawn[] = [{ surface: "logOld", geometry: toned(wood, (_x, y, z) => mix(0.74, 1.62, worn(z)) * (y > PIVOT.y ? 1.05 : 0.93)) }];
  out.push(sawn([0, PIVOT.y, ENDS[1]], THICK, "z"), sawn([0, PIVOT.y, ENDS[0]], thick(ENDS[0]), "z"));
  // An iron band where it is pinned.
  for (const dz of [-0.12, 0.12]) out.push({ surface: "ironRust", geometry: rod([0, PIVOT.y, PIVOT.z + dz - 0.018], [0, PIVOT.y, PIVOT.z + dz + 0.018], THICK * 1.03, THICK * 1.03, 16) });
  return out.map((d) => ({ ...d, part: "beam" }));
}

/** The post the beam turns on: a tree's own fork, dug into the bank, with a pin through it. */
function fork(): Drawn[] {
  const at = (y: number, x = 0, z = 0): V3 => [x, y, PIVOT.z + z];
  const bark = (r: number, seed: number) => (t: number, a: number) => r * (1 - 0.14 * t) * (1 + 0.08 * rolls(Math.cos(a) * 1.6 + seed, t * 5, Math.sin(a) * 1.6));
  const out: Drawn[] = [{ surface: "logOld", geometry: toned(stem([at(-0.3), at(0.45, 0.02, 0.02), at(1.05, -0.015, -0.01), at(1.66)], bark(0.132, 1), { sides: 13, steps: 16, seed: 8 }), 0.8) }];
  for (const s of [1, -1]) out.push({ surface: "logOld", geometry: toned(stem([at(1.36, s * 0.03), at(1.62, s * 0.13), at(1.88, s * 0.185), at(2.3 + 0.06 * s, s * 0.2, 0.02 * s)], bark(0.074, s + 3), { sides: 11, steps: 12, seed: 9 + s, end: "broken" }), 0.84) }, sawn(at(2.3 + 0.06 * s, s * 0.2, 0.02 * s), 0.062, "y"));
  out.push({ surface: "woodDark", geometry: rod(at(PIVOT.y, -0.31), at(PIVOT.y, 0.31), 0.026, 0.024, 9, 0.002) });
  for (const [x, z, size] of [[-0.17, 0.2, 0.24], [0.16, -0.21, 0.27], [0.2, 0.13, 0.19], [-0.2, -0.12, 0.2]] as const) out.push({ surface: "fieldstone", geometry: put(restStone(size * 1.3, size * 0.5, size, x * 40 + z, 3), at(0.08, x, z), [0, x * 9, 0]) });
  return out;
}

/** The posts, each of another height and grey in its own way, the panels in the bays, the bridge behind and the floor. */
function frame(): Drawn[] {
  const out: Drawn[] = [];
  const old = (geometry: BufferGeometry, k: number): void => void out.push({ surface: "plankOld", geometry: toned(geometry, wet(k)) });
  for (const [z, top, lean, k] of [[HALF + POST / 2, 1.2, 0.01, 1.12], [-HALF - POST / 2, 1.02, -0.014, 1.2], [BAYS[0][0] - POST / 2, 1.13, 0.02, 1.02], [NORTH + POST / 2, 0.86, -0.02, 1.15]] as const) {
    old(put(hewn(POST * 1.1, top + 0.95, POST, 0.016, 0.006), [0, (top - 0.95) / 2, z], [lean, 0, -lean * 0.6]), k);
    // Its head weathered to a rough slant, so that rain runs off.
    out.push({ surface: "plankOld", geometry: toned(put(ball(POST * 0.6, [1.05, 0.34, 0.95], 0.2, 2), [0, top, z + lean * top * 0.5]), k * 0.9) });
  }
  // A panel in each bay: loose planks one on the next, none of them quite straight, on a stem with holes for a bar.
  BAYS.forEach(([from, to], n) => {
    const [mid, wide] = [(from + to) / 2, to - from + 0.1];
    const top = n === 0 ? WATER - 0.012 : 0.15;
    for (let i = 0; i < 4; i++) {
      const high = 0.172 - 0.02 * Math.sin(i * 5 + n * 3);
      old(put(hewn(0.05, high - 0.006, wide, 0.01, 0.004), [PANEL + 0.004 * Math.sin(i * 4 + n), top - 0.086 - i * 0.172, mid], [0.01 * Math.sin(i * 5 + 1 + n * 2), 0, 0.02 * Math.sin(i * 3 + n)]), 0.86 + 0.12 * Math.sin(i * 7 + n * 4));
    }
    old(put(hewn(0.055, 1.2 + 0.16 * n, 0.095, 0.01, 0.004), [PANEL + 0.055, (n === 0 ? 0.5 : 0.66) - 0.6 - 0.08 * n, mid + 0.04 * (n === 0 ? 1 : -1)], [0.02 * (n === 0 ? 1 : -1), 0, 0.012]), 1.28);
    for (const y of [0.22, 0.38]) out.push({ surface: "woodDark", geometry: ball(0.02, [2.1, 1, 1], 0, 1).translate(PANEL + 0.055, y + 0.1 * n, mid + 0.04 * (n === 0 ? 1 : -1)) });
  });
  // The bridge behind the posts, from the far bank as far as the gate: two long logs hewn flat on top, on pegs through the posts.
  for (const [x, from, to, y] of [[0.205, NORTH - 0.95, -HALF + 0.02, BRIDGE], [0.375, NORTH - 0.7, -HALF - 0.09, BRIDGE - 0.012]] as const) {
    old(put(uneven(hewn(0.158, 0.13, to - from, 0.03, 0.006), 0.02, 1.4), [x, y, (from + to) / 2], [-0.03, 0.012 * (x > 0.3 ? 1 : -1), 0.03]), 1.1);
  }
  for (const [z, y] of [[-HALF - POST / 2, 0.03], [BAYS[0][0] - POST / 2, 0], [NORTH + POST / 2, -0.03]] as const) out.push({ surface: "logOld", geometry: toned(pole([-0.12, BRIDGE - 0.1 - y, z + 0.02], [0.5, BRIDGE - 0.115 - y, z - 0.01], 0.045, 90 + z * 7), 0.8) });
  // The bar the panels are lifted with, left where it was last put down.
  out.push({ surface: "logOld", geometry: toned(pole([0.9, -0.55, -2.1], [0.45, 1.42, -1.78], 0.026, 97, { taper: 0.25, crook: 0.012 }), 1.25) });
  // The sill under all of it, and a floor of planks from there out, its far ends worn uneven.
  out.push({ surface: "logOld", geometry: toned(pole([-0.04, FLOOR - 0.1, NORTH - 0.3], [0, FLOOR - 0.1, SOUTH + 0.3], 0.14, 15, { taper: 0.1 }), 0.5) });
  let z = NORTH + 0.03;
  for (let i = 0; z < SOUTH - 0.04; i++) {
    const w = 0.21 + 0.05 * Math.sin(i * 5.3);
    const long = APRON - 0.14 * Math.abs(Math.sin(i * 2.7)) - (i === 6 || i === 11 ? 0.34 : 0);
    out.push({ surface: "plankOld", geometry: toned(put(hewn(long, 0.05, w - 0.014, 0.01, 0.004), [0.06 + long / 2, FLOOR - 0.03 - 0.03 * (long / 2), z + w / 2], [0.02 * Math.sin(i * 3), 0.008 * Math.sin(i * 4), -0.045]), 0.5 + 0.08 * Math.sin(i * 7)) });
    z += w;
  }
  // The brook's bed from the floor's end on, dug out by what falls there.
  out.push({ surface: "mud", geometry: toned(sheet(30, 44, (u, v) => {
    const [x, z] = [mix(-0.34, 2.9, u), mix(NORTH - 0.75, SOUTH + 0.75, v)];
    // Bare earth on both sides, up to under the turf.
    const beside = Math.max(NORTH + 0.02 - z, z - SOUTH + 0.02);
    const bank = mix(-0.08, BELOW - 0.12, ease(0.5, 2.7, x));
    return [x, mix(BELOW - 0.04, bank, ease(0.02, 0.36, beside)) + 0.03 * rolls(x * 4, 3, z * 4) - 0.14 * ease(2.45, 2.85, x), z];
  }), 1.7) });
  out.push({ surface: "logOld", geometry: toned(pole([APRON - 0.1, FLOOR - 0.13, NORTH - 0.3], [APRON - 0.06, FLOOR - 0.14, SOUTH + 0.36], 0.08, 14), 0.5) });
  return out;
}

const HIGH = { from: FLOOR, to: 0.13 };
/** The gate: three upright boards on two battens, black where the water has stood, on a stem that goes up to the beam's end. */
function gate(): Drawn[] {
  const out: Drawn[] = [];
  const x = PANEL;
  for (let i = 0; i < 3; i++) {
    const w = (2 * HALF + 0.1) / 3;
    const top = HIGH.to + 0.025 * Math.sin(i * 5);
    out.push({ surface: "plankOld", geometry: toned(put(hewn(0.046, top - HIGH.from, w - 0.008, 0.006, 0.003), [x, (top + HIGH.from) / 2, -HALF - 0.05 + w * (i + 0.5)]), wet(0.9 + 0.09 * Math.sin(i * 3))) });
  }
  for (const y of [-0.42, 0.02]) out.push({ surface: "plankOld", geometry: toned(put(hewn(0.034, 0.1, 2 * HALF - 0.06, 0.008, 0.003), [x + 0.038, y, 0], [0.01, 0, 0]), wet(0.8)) });
  // The stem, with holes for a peg up it, and the loop of rope it hangs from the beam's end by.
  const head = PIVOT.y - Math.sin(TIP) * PIVOT.z;
  out.push({ surface: "logOld", geometry: toned(pole([x + 0.05, -0.46, 0], [-0.01, head - 0.2, 0.015], 0.052, 6, { taper: 0.12, crook: 0.012 }), wet(1.15)) }, sawn([0, head - 0.2, 0.015], 0.046, "y"));
  // The field stone tied on it, which brings it down.
  const [hung, size] = [0.72, 0.2];
  out.push({ surface: "fieldstone", geometry: toned(put(ball(size, [0.72, 0.95, 1.05], 0.2, 3), [0.13, hung, 0.02], [0.2, 0.4, 0.1]), 1.1) });
  for (const [turn, y] of [[0, 0.02], [PI / 2, 0]] as const) out.push({ surface: "rope", geometry: bent(Array.from({ length: 18 }, (_, i): V3 => {
    const a = (i / 18) * PI * 2;
    // One round it and the stem level, and one up and over.
    const flat: V3 = [0.055 + 0.215 * Math.cos(a) * 0.93, hung + y + 0.015 * Math.sin(a * 2), 0.015 + 0.215 * Math.sin(a)];
    const up: V3 = [0.055 + 0.2 * Math.cos(a), hung + 0.2 * Math.sin(a), 0.015 + 0.03 * Math.sin(a * 2 + 1)];
    return turn === 0 ? flat : up;
  }), 0.012, 6, 44, true) });
  out.push({ surface: "woodDark", geometry: rod([0, head - 0.29, -0.13], [0, head - 0.285, 0.15], 0.017, 0.015, 7, 0.002) });
  for (const s of [1, -1]) {
    const loop = Array.from({ length: 16 }, (_, i): V3 => {
      const a = (i / 15) * PI * 2;
      return [0.03 * s + 0.09 * Math.sin(a) * (1 - 0.35 * Math.cos(a)), head - 0.1 + 0.2 * Math.cos(a), 0.035 * s + 0.012 * Math.sin(a * 2)];
    });
    out.push({ surface: "rope", geometry: bent(loop, 0.0135, 6, 40, true) });
  }
  return out.map((d) => ({ ...d, part: "gate" }));
}

/** How high the earth of the dam is over the ground round it, on either side of its woodwork. */
function bankTop(x: number, z: number): number {
  const over = z > 0 ? z - SOUTH : NORTH - z;
  // Highest by the woodwork on the far side, down to the ground where the bank ends. On the near one people come and go, and it is trodden level.
  const crest = (z > 0 ? 0.03 : 0.24) * ease(z > 0 ? 2.1 : 2.6, 0.1, over);
  const lumps = (z > 0 ? 0.012 : 0.035) * rolls(x * 2.6, 4, z * 2.6);
  return crest * ease(-0.32, -0.1, x) - 0.72 * ease(0.62, 2.7, x) + lumps * ease(-0.3, 0, x) - (z > 0 ? 0.004 : 0.02);
}

/** The banks: logs laid on one another to hold the earth, on the water's side and down along the floor, and turf over them. */
function banks(): Drawn[] {
  const random = mulberry32(8);
  const [logs, turf, grass]: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [[], [], []];
  const out: Drawn[] = [];
  for (const s of [1, -1] as const) {
    const near = s === 1 ? SOUTH + 0.02 : NORTH - 0.02;
    const far = near + s * (s === 1 ? 1.35 : 0.8);
    const last = s === 1 ? 3 : -5.4;
    // Along the water.
    for (const [y, r, more] of [[-0.24, 0.11, 0.1], [-0.02, 0.105, -0.14]] as const) {
      logs.push(toned(pole([-0.2, y, near], [-0.24 - 0.04 * s, y - 0.02, far + s * more], r, 20 + y * 10 + s, { taper: 0.2, crook: 0.05 }), 0.6 + y));
      out.push(sawn([-0.24 - 0.04 * s, y - 0.02, far + s * more], r * 0.8, "z"));
    }
    for (const k of [0.32, 0.86]) logs.push(toned(pole([-0.35, -0.8, mix(near, far, k)], [-0.37 + 0.03 * s, 0.13 + 0.07 * k * s, mix(near, far, k) + 0.02], 0.052, 40 + k * 10 + s), wet(0.95)));
    // Down along the floor, a step lower at each log's end.
    for (let i = 0; i < 4; i++) {
      const y = -0.54 + i * 0.185;
      const end = APRON - 0.1 - i * 0.36 + 0.06 * Math.sin(i * 9 + s);
      logs.push(toned(pole([-0.1, y, near + s * 0.09], [end, y - 0.03, near + s * (0.12 + 0.05 * Math.sin(i * 3))], 0.1, 60 + i * 3 + s, { taper: 0.14, crook: 0.03 }), 0.56 + 0.1 * i));
      out.push(sawn([end, y - 0.03, near + s * (0.12 + 0.05 * Math.sin(i * 3))], 0.088, "x"));
    }
    for (const [x, top] of [[0.62, 0.2], [1.36, -0.16]] as const) logs.push(toned(pole([x, -0.85, near - s * 0.03], [x + 0.02, top, near - s * 0.05], 0.045, 80 + x * 10 + s), wet(0.85, -0.45)));
    // The earth and the turf over them, going down to whatever ground is round it, and under that at its edges.
    const over = (x: number, z: number) => {
      const edge = Math.min(ease(3, 2.35, x), ease(Math.abs(last), Math.abs(last) - 0.5, Math.abs(z)), ease(-0.34, -0.24, x));
      const cut = ease(near + s * 0.02, near + s * 0.2, z);
      return mix(-0.9, bankTop(x, z), Math.min(edge, 0.55 + 0.45 * (s === 1 ? cut : 1 - ease(near - 0.2, near - 0.02, z))));
    };
    turf.push(sheet(30, 26, (u, v) => {
      const x = mix(-0.34, 3, u);
      const z = mix(near + s * 0.1, last, v);
      return [x, over(x, z), z];
    }, { flip: s === 1 }));
    for (let i = 0; i < 110; i++) {
      const [x, z] = [mix(-0.2, 2.3, random()), mix(near + s * 0.14, last - s * 0.6, random())];
      // Trodden about the forked post and down the slope from it.
      if (z > 1 && random() < 0.6) continue;
      grass.push(put(tuft(0.1 + 0.2 * random() ** 2, 8, i + s * 140, 0.8, 0.012), [x, over(x, z) - 0.01, z]));
    }
  }
  // Grass hanging in over the cut, where the ground breaks off to the brook, and stones that have come out of it.
  const stones: BufferGeometry[] = [];
  for (let i = 0; i < 96; i++) {
    const t = random();
    const end = i % 3 === 0;
    const [x, z] = end ? [1.85 + 0.35 * random(), i % 2 ? mix(NORTH - 0.7, NORTH + 0.35, t) : mix(SOUTH - 0.3, SOUTH + 0.6, t)] : [mix(0.3, 2.1, t), i % 2 ? NORTH - 0.08 - 0.22 * random() : SOUTH + 0.06 + 0.2 * random()];
    const y = mix(0, BELOW, ease(0.62, 2.7, x)) - 0.03;
    if (i % 8 === 3) stones.push(put(ball(0.07 + 0.09 * random(), [1.2, 0.75, 1], 0.2, 2), [x, y, z], [0, random() * 6, 0]));
    else grass.push(put(tuft(0.13 + 0.16 * random(), 9, i + 600, 1.1, 0.012), [x, y, z]));
  }
  out.push({ surface: "logOld", geometry: merged(logs) }, { surface: "turf", geometry: merged([...turf, ...grass]) }, { surface: "fieldstone", geometry: merged(stones) });
  return out;
}

/** Where the road goes over the brook: the middle of the culvert it goes through there (./culvert.ts). */
export const CROSSING = { x: 3.55, z: 5.2 } as const;
/** The way the brook goes on below the dam, straight through the culvert and off towards +z. */
export const BROOK_ON: readonly V2[] = [[1.5, -0.45], [2.15, -0.1], [2.9, 0.95], [3.42, 2.1], [CROSSING.x, CROSSING.z - 2.2], [CROSSING.x, CROSSING.z + 2.2], [3.3, 8.6], [2.4, 10], [1.3, 11.5], [0.9, 13.4]];
/** How high the brook stands, `z` on from the gate: it runs down to the culvert, and is as good as level through it. */
export const downstream = (z: number) => mix(BROOK, INVERT + 0.21, ease(0.6, 2.6, z)) - 0.03 * ease(7, 8.2, z) - 0.02 * Math.max(0, z - 8);
/** Whether it is inside the culvert there. */
const piped = (z: number) => Math.abs(z - CROSSING.z) < HALF_LONG;

function water(): Drawn[] {
  const out: Drawn[] = [];
  const mid = (BAYS[0][0] + BAYS[0][1]) / 2;
  const half = (BAYS[0][1] - BAYS[0][0]) / 2;
  // Over the planks in a thin sheet, and down on the floor. It stands a little off them, as falling water does.
  const over: V3[] = [[-0.26, WATER + 0.006, mid], [-0.12, WATER + 0.004, mid], [-0.05, WATER - 0.04, mid], [0, WATER - 0.2, mid], [0.04, WATER - 0.4, mid], [0.09, FLOOR + 0.02, mid], [0.5, FLOOR + 0.02, mid + 0.02]];
  out.push(flow(over, () => half - 0.03, { surface: "waterVeil", seed: 71, part: "veil", ends: [0.12, 0.3], across: 12, each: 0.05 }));
  // It seeps past the gate and between the other panel's planks.
  for (const [z, y] of [[HALF - 0.04, -0.24], [-HALF + 0.05, -0.2], [BAYS[1][0] + 0.2, -0.2], [BAYS[1][0] + 0.62, -0.36], [BAYS[1][1] - 0.13, -0.2]] as const) out.push(flow([[PANEL + 0.03, y, z], [PANEL + 0.07, y - 0.12, z], [PANEL + 0.12, FLOOR + 0.015, z - 0.01], [0.5, FLOOR - 0.005, z - 0.06]], () => 0.045, { surface: "waterVeil", seed: 73 + z, part: "veil", ends: [0.08, 0.25], across: 3, each: 0.06 }));
  // Thin over the floor, and on as a brook.
  out.push(flow([[0.02, FLOOR + 0.012, -1.15], [0.8, FLOOR - 0.012, -1.12], [1.5, FLOOR - 0.03, -0.95], [2.1, BROOK, -0.55]], (s) => 1.55 - 0.42 * s, { surface: "waterBrook", seed: 75, ends: [0.2, 0.5], across: 10 }));
  const on = BROOK_ON.map(([x, z]): V3 => [x, downstream(z), z]);
  // In the culvert it is as narrow as the pipe is there. How far along it that is, from its first point.
  const [into] = [on.slice(0, 5)].map((ps) => ps.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - ps[i]![0], p[2] - ps[i]![2]), 0));
  const narrowed = (wide: number, s: number) => mix(wide, 0.4, ease(-0.5, 0.1, s - into!) * (1 - ease(4.4, 5.2, s - into!)));
  out.push(flow(on, (s) => narrowed(0.66 + 0.14 * Math.sin(s * 1.1 + 0.6), s), { surface: "waterBrook", seed: 76, ends: [0.9, 1.4], each: 0.2 }));
  // White from under the gate once it is up, and the brook swollen as far as it goes.
  const gush: V3[] = [[-0.1, FLOOR + 0.2, 0], [0.2, FLOOR + 0.2, 0], [0.55, FLOOR + 0.13, -0.02], [1, FLOOR + 0.13, -0.06], [1.5, FLOOR + 0.05, -0.12], [2.1, BROOK + 0.09, -0.12], [2.7, BROOK + 0.07, 0.6]];
  out.push(flow(gush, (s) => (HALF - 0.02) * (1 + 0.9 * ease(0.1, 1.7, s)), { surface: "waterWhite", seed: 77, part: "gush", ends: [0.1, 0.9], across: 12, each: 0.08 }));
  const first = Math.hypot(on[1]![0] - on[0]![0], on[1]![2] - on[0]![2]);
  out.push(flow(on.slice(1), (s) => narrowed(0.86 + 0.14 * Math.sin(s * 1.1 + 0.6), s + first), { surface: "waterSpate", seed: 78, part: "spate", ends: [0.5, 1.6], each: 0.2, across: 10 }));
  // What it throws up as it drops: torn sheets and drops, on both sides of it, that go up and fall again.
  for (const [part, x, reach, count, seed] of [["splash", 0.06, 1, 60, 5], ["splash-far", 0.34, 1.7, 44, 6]] as const) {
    const r = mulberry32(seed);
    const bits: BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const z = (r() * 2 - 1) * 0.42 * reach;
      const up = r() ** 1.8;
      const out1 = x + (r() - 0.3) * 0.35 * reach;
      bits.push(put(ball(0.012 + 0.026 * (1 - up) * r() + 0.008, [0.8, 1.9, 0.8], 0.4, 1), [out1, FLOOR - 0.12 + up * 0.34, z], [(r() - 0.5) * 1.2, 0, (r() - 0.7) * 1.1]));
    }
    // Two torn sheets of it.
    for (const s of [1, -1]) bits.push(sheet(9, 5, (u, v) => {
      const a = (u - 0.5) * 2;
      const tall = 0.3 * (1 - a * a * 0.7) * (0.55 + 0.45 * Math.abs(rolls(u * 6, seed, s * 3)));
      return [x + s * 0.05 + v * 0.1 * s + 0.03 * rolls(u * 5, v * 3, seed), FLOOR - 0.14 + v * tall, a * 0.42 * reach * 0.86];
    }));
    out.push({ part, surface: "foam", geometry: merged(bits) });
  }
  return out;
}

/** The log that floats against the gate, and goes under it with the last of the water. */
function drift(): Drawn[] {
  const log = pole([-0.42, WATER - 0.02, -0.4], [-0.5, WATER + 0.0, 0.5], 0.085, 33, { taper: 0.25, crook: 0.06 });
  const twig = pole([-0.46, WATER + 0.04, 0.16], [-0.62, WATER + 0.2, 0.3], 0.022, 34, { taper: 0.6 });
  return [{ part: "drift", surface: "logOld", geometry: toned(merged([log, twig]), 0.72) }, { part: "drift", ...sawn([-0.42, WATER - 0.02, -0.41], 0.08, "z") }];
}

/** What is left of the mill beyond the brook: the footing of two walls, field stones without mortar, sunk and grown over. */
function footing(): Drawn[] {
  const random = mulberry32(61);
  const [stones, grass]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const [corner, along, back]: V2[] = [[2.7, -3.5], [5.9, -4.1], [2.1, -6.6]];
  for (const [[ax, az], [bx, bz], gone] of [[corner!, along!, 0.62], [corner!, back!, 0.8]] as const) {
    const long = Math.hypot(bx - ax, bz - az);
    for (let row = 0; row < 3; row++) for (let s = 0; s < long; s += 0.42 + 0.16 * random()) {
      const t = s / long;
      if (row > 0 && t > gone - row * 0.22 + 0.15 * rolls(s * 3, row, 1)) continue;
      const size = 0.44 + 0.16 * random() - row * 0.04;
      const [x, z] = [mix(ax, bx, t) + (random() - 0.5) * 0.12, mix(az, bz, t) + (random() - 0.5) * 0.12];
      stones.push(toned(put(restStone(size * 1.25, 0.36, size, 200 + row * 40 + s * 7, 3), [x, -0.42 + row * 0.27, z], [0.08 * (random() - 0.5), random() * 6, 0.08 * (random() - 0.5)]), 0.86 + 0.2 * random()));
      if (random() < 0.6) grass.push(put(grownIn(size * 1.3, size * 1.2, 300 + s * 9 + row, 3, 0.2), [x, -0.36 + row * 0.24, z]));
    }
  }
  return [{ surface: "fieldstone", geometry: merged(stones) }, { surface: "turf", geometry: merged(grass) }];
}

/** Stones in the brook, and the ones washed clean below the floor. */
function bedStones(): Drawn {
  const random = mulberry32(72);
  const stones: BufferGeometry[] = [];
  for (let i = 0; i < 54; i++) {
    const k = random() ** 1.3 * (BROOK_ON.length - 1.01);
    const n = Math.floor(k);
    const [a, b] = [BROOK_ON[n]!, BROOK_ON[n + 1]!];
    const off = (random() - 0.5) * 1.7;
    const [x, z] = [mix(a[0], b[0], k - n) + off * 0.85, mix(a[1], b[1], k - n) - off * 0.4];
    if (piped(z)) continue;
    const size = 0.07 + 0.17 * random() ** 2.4;
    stones.push(toned(put(ball(size, [1.25, 0.66, 1], 0.22, 2), [x, downstream(z) - 0.1 + size * 0.16, z], [0, random() * 6, 0]), 0.8 + 0.3 * random()));
  }
  return { surface: "fieldstone", geometry: merged(stones) };
}

const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<BodyBox> = {}): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], ...more });

/** Under the floor, and not to be seen. */
const DOWN = { at: [0, -0.34, 0] } as const;
/** What the gate's drop throws up goes up and comes down again on its way to where it was. */
const thrown = (up: number, out: number): PartPose => ({ at: [0, -0.3, 0], arc: [out, up, 0] });
const QUIET = { gush: { at: [0.1, -0.24, 0], scale: [1, 1, 0.55], hidden: true }, spate: { at: [0, -0.16, 0], hidden: true } } as const satisfies Record<string, PartPose>;
/** The water gone from it, and a log that came down with the last of it lying under the gate. */
const EMPTY = { ...QUIET, splash: DOWN, "splash-far": DOWN, veil: { at: [0.1, -0.1, 0], hidden: true }, drift: { at: [0.34, FLOOR - WATER + 0.12, -0.03], turn: [0.06, -0.09, 0] } } as const satisfies Record<string, PartPose>;
const FALLS = { gate: 0.34, beam: 0.42, gush: 0.8, spate: 3.4, splash: 0.85, "splash-far": 1.15 } as const;

const dam: MadeThing = {
  id: "mill-dam",
  name: "Mill dam with a beam over its gate",
  category: "terrain",
  settings: ["water", "village", "road"],
  draw: () => [...frame(), ...gate(), ...beam(), ...fork(), ...banks(), ...water(), ...drift(), ...footing(), bedStones()],
  states: {
    shut: { label: "Gate down", seconds: 0.4, takes: FALLS, parts: { beam: tipped(0), ...QUIET, splash: thrown(0.95, 0.25), "splash-far": thrown(0.62, 0.5) } },
    tried: { label: "Gate lifted a little by hand", seconds: 0.7, takes: { spate: 1.2 }, parts: { beam: tipped(0.2), gate: { at: [0, 0.2, 0] }, gush: { at: [0, -0.1, 0], scale: [1, 1, 0.96] }, spate: QUIET.spate, splash: DOWN, "splash-far": DOWN } },
    lifted: { label: "Beam down, gate up", seconds: 0.95, takes: { spate: 1.8, gush: 0.6 }, parts: { beam: tipped(LIFT), gate: { at: [0, LIFT, 0] }, splash: DOWN, "splash-far": DOWN } },
    jammed: {
      label: "Gate held up by a log, the pond gone",
      seconds: 0.5,
      takes: { drift: 0.9, gush: 1.2, spate: 3.4, veil: 0.8 },
      parts: { beam: tipped(JAMMED), gate: { at: [0, JAMMED, 0] }, ...EMPTY },
    },
    emptied: { label: "Beam down, gate up, the pond gone", seconds: 0.5, takes: { drift: 0.9, gush: 1.2, spate: 3.4, veil: 0.8 }, parts: { beam: tipped(LIFT), gate: { at: [0, LIFT, 0] }, ...EMPTY } },
  },
  body: [
    span(PANEL - 0.03, PANEL + 0.06, FLOOR, HIGH.to, -HALF, HALF, { in: ["shut", "tried"] }),
    span(PANEL - 0.03, PANEL + 0.06, FLOOR + JAMMED, HIGH.to + JAMMED, -HALF, HALF, { in: ["lifted", "jammed", "emptied"] }),
    span(-0.11, 0.11, FLOOR, 1.2, HALF, SOUTH),
    span(-0.11, 0.11, FLOOR, 1.02, -HALF - POST, -HALF),
    span(-0.11, 0.11, FLOOR, 1.13, BAYS[1][1], BAYS[0][0]),
    span(-0.11, 0.11, FLOOR, 0.86, NORTH, BAYS[1][0]),
    ...BAYS.map(([from, to]) => span(PANEL - 0.03, PANEL + 0.03, FLOOR, 0.05, from, to)),
    span(0.12, 0.46, BRIDGE - 0.07, BRIDGE + 0.07, NORTH - 0.9, -HALF),
    span(-0.13, 0.13, 0, 1.75, PIVOT.z - 0.13, PIVOT.z + 0.13),
  ],
  references: [
    { title: "WMEE-exp2019-(036) Kaugu veski", maker: "Ivo Kruusamägi", year: "2019", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:WMEE-exp2019-%28036%29_Kaugu_veski.jpg", licence: "CC BY-SA 4.0", took: "The row of square posts, no two of a height or a colour, the panel of two or three planks in each bay with a thinner stem up its middle, and the bridge of long logs behind them" },
    { title: "Pillilän vesimyllyn ja pärehöylän patolaitteita 1928 (KK2102-133)", maker: "Toivo Kaukoranta", year: "1928", collection: "Finnish Heritage Agency, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Pillil%C3%A4n_vesimyllyn_ja_p%C3%A4reh%C3%B6yl%C3%A4n_patolaitteita_1928_%28KK2102-133%29.tif", licence: "CC BY 4.0", took: "The long logs laid along the waterline and held by short stakes" },
    { title: "Karmenkynna 2", maker: "Zejo", year: "2011", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Karmenkynna_2.jpg", licence: "CC0", took: "The long pole over a tall post by a small mill's water, to lift its gate with" },
  ],
  changed: "Three openings and not seven, its pillars of logs and earth and not of concrete, and all of it lower, for a child.",
  guessed: "The beam: gates lifted by one like a well's sweep are told of at small mills in Sweden and Norway, and no Estonian source for one was found. The narrow gate, the stone tied on it, the fork and the measures.",
};

/** How wide the old stone is, and how high it lies. */
const [ACROSS, LIES] = [0.98, 0.17] as const;

/** A worn-out millstone, left in the grass for longer than the mill has been gone: a stone for hands and feet by now. */
function oldStone(): Drawn[] {
  const R = ACROSS / 2;
  const [ROUND, RINGS] = [72, 14];
  const eye = 0.09;
  /** Its height at a point of its top: dished with wear, chipped at the rim, and split along one side. */
  const top = (turn: number, r: number) => {
    const [x, z] = [Math.cos(turn) * r, Math.sin(turn) * r];
    const lip = 0.03 * ease(R - 0.05, R, r) ** 2 + 0.03 * ease(eye + 0.03, eye, r);
    // The furrows it once ground with, mostly gone: in eight fields, each cut one way.
    const field = Math.floor((turn / (2 * PI)) * 8);
    const way = ((field + 0.5) / 8) * 2 * PI;
    const across = -Math.sin(way) * x + Math.cos(way) * z;
    const furrow = 0.007 * ease(0.55, 0.95, Math.cos(across * 78)) * ease(0.12, 0.2, r) * clamp(0.6 + rolls(x * 3, 1, z * 3));
    const split = 0.05 * ease(0.022, 0.006, Math.abs(z - 0.1 - 0.05 * x - 0.02 * rolls(x * 9, 2, 1))) * ease(-0.02, 0.06, x);
    return LIES - 0.016 * (1 - (r / R) ** 2) - lip - furrow - split + 0.006 * rolls(x * 6, 5, z * 6);
  };
  const rim = (turn: number) => R * (1 + 0.012 * rolls(Math.cos(turn) * 4, 1, Math.sin(turn) * 4)) - 0.05 * ease(0.55, 0.9, rolls(Math.cos(turn) * 2.6 + 4, 3, Math.sin(turn) * 2.6));
  const face = sheet(ROUND, RINGS, (u, v) => {
    const turn = -u * 2 * PI;
    const r = mix(rim(turn), eye, v);
    return [Math.cos(turn) * r, top(((turn % (2 * PI)) + 2 * PI) % (2 * PI), Math.min(r, R)), Math.sin(turn) * r];
  }, { flip: true });
  const side = sheet(ROUND, 5, (u, v) => {
    const turn = -u * 2 * PI;
    const r = rim(turn) + 0.012 * Math.sin(v * PI);
    const high = top(((turn % (2 * PI)) + 2 * PI) % (2 * PI), Math.min(rim(turn), R));
    return [Math.cos(turn) * r, mix(-0.06, high, v), Math.sin(turn) * r];
  }, { flip: true });
  const hole = sheet(24, 2, (u, v) => {
    const turn = u * 2 * PI;
    return [Math.cos(turn) * eye, mix(-0.02, LIES - 0.045, v), Math.sin(turn) * eye];
  }, { flip: true });
  const grass = [grownIn(ACROSS * 1.02, ACROSS * 1.02, 411, 26, 0.17), put(tuft(0.16, 9, 415, 0.6), [0.01, 0.04, 0.02]), put(tuft(0.1, 7, 416, 0.8), [0.25, 0.1, 0.115])];
  return [
    { surface: "fieldstone", geometry: toned(merged([face, side]), (x, y, z) => (y < LIES - 0.05 ? 0.78 : 1.16) * (Math.hypot(x, z) < 0.3 ? 1.05 : 1)) },
    { surface: "earth", geometry: merged([hole, sheet(12, 1, (u, v) => [Math.cos(-u * 2 * PI) * eye * (1 - v), 0.03, Math.sin(-u * 2 * PI) * eye * (1 - v)], { flip: true })]) },
    { surface: "turf", geometry: merged(grass) },
  ];
}

const stone: MadeThing = {
  id: "old-millstone",
  name: "Old millstone in the grass",
  category: "prop",
  settings: ["water", "village", "field"],
  draw: oldStone,
  body: [span(-0.42 * ACROSS, 0.42 * ACROSS, 0, LIES - 0.02, -0.42 * ACROSS, 0.42 * ACROSS)],
  references: [],
  changed: "",
  guessed: "All of it: it was made without a picture, as an old upper stone is known to look, dished, furrowed and split.",
};

export default [dam, stone];
