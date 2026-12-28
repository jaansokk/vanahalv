// A steep valley in the woods, for a level to lay over its own slopes: what grows on the side she
// slides down (`wooded-slope`), the storm-felled branches heaped along its foot (`storm-fall`), which
// give way under whoever falls in and close over them, and an old pine on the far bank, with long low
// limbs out over the heap towards the light (`bank-pine`). One of them runs along the lane, for a
// level to lay an undrawn shape with `grip: "branch"` along.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, PartPose, Reference } from "../contract";
import { darkening, deadwood, type DeadBough } from "../deadwood";
import { Leaves, along, bough, branch, clamp, clump, ease, grown, mix, plus, ridged, rolls, sprout, stem, toned, unit, wooden, type Branch, type Random } from "../growing";
import { ball, put, type Drawn, type V3 } from "../kit";
import { rootsOf, trunk, type Root } from "./trees";

const PI = Math.PI;
const COMMONS = "Wikimedia Commons";
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;
/** The wooded edge of the Piusa valley. */
const HARMA: Reference = {
  title: "File:Härma Mäemine müür ehk Keldri müür.JPG",
  maker: "Kadri Niinsalu",
  year: "2008",
  collection: COMMONS,
  url: commons("H%C3%A4rma_M%C3%A4emine_m%C3%BC%C3%BCr_ehk_Keldri_m%C3%BC%C3%BCr.JPG"),
  licence: "CC BY-SA 3.0",
  took: "How pines and spruces stand on a steep side: close together at the top, fewer towards the drop, some leaning out over it and some dead and grey, on ground dark with needles and moss that is bare only in narrow strips.",
};

// ---- The heap along the foot. ----

/**
 * The valley's floor as the heap lies in it, from its own origin: the near side comes down to 0 at
 * `foot` and on under it, `falls` for each metre, the far bank stands at `bank`, `high` over that, and
 * the bed is `low`.
 */
export const HOLLOW = { foot: -2.35, falls: Math.tan((36 * PI) / 180), bank: 2.75, high: 0.85, low: -1.3 } as const;
/** How far from front to back it reaches: on towards the camera, down out of the picture, and back along the valley. */
const DEEP = { back: -5.2, front: 4.3 } as const;

const floorAt = (x: number): number => (x > HOLLOW.bank ? HOLLOW.high : Math.max(HOLLOW.low, -(x - HOLLOW.foot) * HOLLOW.falls));

/** How high the heap lies: a little over the slope's foot, higher behind, and lower and lower towards the camera. */
function topAt(x: number, z: number): number {
  const lie = 0.2 + 0.32 * ease(-0.9, -3.2, z) - 1.0 * ease(1.3, 4.2, z);
  return lie + 0.13 * rolls(x * 0.9 + 3, 2, z * 0.9) + 0.22 * ease(1.6, 2.9, x) + 0.16 * ease(-1.7, -2.9, x);
}

/** A point of a bough as it lies: on the ground at least, and no higher over the lane's middle than whoever hangs over it has room for. */
function lying([x, y, z]: V3): V3 {
  const most = mix(0.55, 1.25, ease(-0.7, -2.4, z)) - 1.0 * ease(1.5, 4.0, z);
  const y1 = y > most ? most + 0.12 * Math.tanh((y - most) / 0.4) : y;
  return [x, Math.max(y1, floorAt(x) + 0.05), z];
}

/** Lighter on top, dark between, and never black. */
const tone = darkening(0.35, -0.85, 0.22);

/** The heap's three stretches along the lane, each of which can give way by itself. */
export const STRETCHES = ["near", "middle", "far"] as const;
type Stretch = (typeof STRETCHES)[number];
const [WEST, EAST] = [-2.9, 2.95];
const middleOf = (s: Stretch): number => mix(WEST, EAST, (STRETCHES.indexOf(s) + 0.5) / 3);

/** A spruce's bough torn off whole, with its needles, lying with its foot at `from`. */
function greenBough(needles: Leaves, random: Random, from: V3, way: V3, long: number): Branch {
  const line = grown(from, way, long, random, { crook: 0.1, lift: 0.03, sag: 0.02, steps: 5 }).map(lying);
  const b = branch(line, 0.03, 0.008, 0, 0);
  for (let i = 0; i < 9; i++) {
    const t = 0.16 + (0.8 * i) / 9;
    const { p, way: on } = along(b, t);
    const side = unit([-on[2], 0, on[0]]);
    for (const s of [1, -1]) bough(needles, random, p, plus(plus(on, side, s * 0.95), [0, 0.05, 0]), long * mix(0.42, 0.16, t) * (0.8 + 0.4 * random()), 0.12, { tufts: 5, wide: 0.34, tone: 0.72 + 0.4 * random(), hang: 0.18, narrow: 0.42 });
  }
  return b;
}

/** Boughs over one stretch, lying every way, thick and thin, some of them still green. */
function lid(s: Stretch): Drawn[] {
  const n = STRETCHES.indexOf(s);
  const random = mulberry32(710 + n * 17);
  const [x0, x1] = [mix(WEST, EAST, n / 3), mix(WEST, EAST, (n + 1) / 3)];
  const boughs: DeadBough[] = [];
  const count = 42;
  for (let i = 0; i < count; i++) {
    const z = mix(DEEP.back, DEEP.front, (i + 0.7 * random()) / count);
    const x = mix(x0 - 0.3, x1 + 0.3, random());
    // Most lie across the valley's run or slantwise, as they slid down its sides; a few stick up out of it.
    const turn = random() * PI * 2;
    const up = i % 6 === 0 ? 0.55 + 0.35 * random() : -0.05 + 0.13 * random();
    const long = (i % 6 === 0 ? 0.9 : 1.5) + 1.5 * random();
    const from: V3 = [x - Math.cos(turn) * long * 0.45, topAt(x, z) - 0.05 - 0.24 * random(), z - Math.sin(turn) * long * 0.45];
    boughs.push({ from, way: [Math.cos(turn), up, Math.sin(turn)], long, thick: 0.02 + 0.042 * random() ** 1.6, crook: 0.2, lift: 0.05, sag: 0.03, forks: 5, twigs: 3 });
  }
  const needles = new Leaves();
  const wood: Drawn[] = [];
  for (let i = 0; i < 11; i++) {
    const z = mix(DEEP.back + 0.4, DEEP.front - 0.4, (i + random()) / 11);
    const x = mix(x0, x1, random());
    const turn = random() * PI * 2;
    const long = 1.1 + 0.9 * random();
    const b = greenBough(needles, random, [x - Math.cos(turn) * long * 0.5, topAt(x, z) + 0.04, z - Math.sin(turn) * long * 0.5], [Math.cos(turn), 0.05, Math.sin(turn)], long);
    wood.push({ surface: "deadwood", part: s, geometry: toned(wooden(b, 900 + n * 40 + i, 5, 6), 0.7) });
  }
  return [...deadwood(boughs, random, s, tone, 100 + n * 300, lying), ...wood, { surface: "needles", part: s, geometry: needles.geometry(31 + n) }];
}

/** What lies under them and stays as it is: older wood, a few thin trunks across from side to side, and the dark between. */
function under(): Drawn[] {
  const random = mulberry32(733);
  const boughs: DeadBough[] = Array.from({ length: 46 }, (_, i): DeadBough => {
    const z = mix(DEEP.back, DEEP.front, (i + random()) / 46);
    const x = mix(WEST + 0.3, EAST - 0.3, random());
    const turn = random() * PI * 2;
    const long = 1.6 + 1.6 * random();
    return { from: [x - Math.cos(turn) * long * 0.4, topAt(x, z) - 0.4 - 0.45 * random(), z - Math.sin(turn) * long * 0.4], way: [Math.cos(turn), 0.02, Math.sin(turn)], long, thick: 0.035 + 0.045 * random(), crook: 0.16, forks: 4, twigs: 1 };
  });
  const out = deadwood(boughs, random, "under", tone, 1200, lying);
  // Trunks that came down with them, broken off, from one side to the other.
  const TRUNKS: readonly (readonly [V3, V3, number])[] = [
    [[-3.3, 0.75, -2.6], [2.6, 0.62, -1.7], 0.12],
    [[3.0, 1.0, -3.9], [-2.7, 0.35, -4.7], 0.14],
    [[-3.0, 0.2, 1.5], [1.7, -0.62, 2.7], 0.1],
    [[2.9, 0.35, 1.3], [-0.6, -0.5, 3.2], 0.09],
  ];
  TRUNKS.forEach(([a, b, r], i) => {
    const line = [0, 0.25, 0.5, 0.75, 1].map((t): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t) - 0.14 * Math.sin(PI * t) * (i % 2 ? 1 : 0.4), mix(a[2], b[2], t) + 0.12 * Math.sin(PI * 2 * t + i)]);
    const t = branch(line, r, r * 0.5, 0, 0, true);
    const geometry = stem([...line].reverse(), (k, w) => mix(r * 0.55, r, k) * (0.93 + 0.12 * ridged(w, k * 5, 7, i)), { sides: 12, steps: 22, seed: 50 + i, end: "broken", tone: (k, w) => 0.5 + 0.6 * ridged(w, k * 5, 7, i) });
    out.push({ surface: "bark", part: "under", geometry });
    // Its own boughs, broken short.
    for (const s of sprout(t, random, { count: 9, from: 0.12, angle: [0.7, 1.2], long: 0.13, thick: 0.35, tip: 0.008, crook: 0.2, up: 0.6, steps: 3 })) out.push({ surface: "deadwood", part: "under", geometry: toned(wooden(s, 1500 + out.length, 4, 3), 0.8) });
  });
  // What keeps the light out from below, in lumps, so that no ground shows between the boughs.
  for (const [x, z, w, d] of [[-1.2, -3.4, 1.7, 1.7], [1.3, -3.2, 1.6, 1.8], [-0.9, -0.6, 1.6, 1.6], [1.2, -0.5, 1.6, 1.6], [-1.1, 1.6, 1.7, 1.2], [1.2, 1.7, 1.7, 1.2], [0.1, 3.2, 2.4, 0.9]] as const) out.push({ surface: "earth", part: "under", geometry: toned(put(ball(1, [w, 0.42, d], 0.3, 3, 2), [x, topAt(x, z) - 0.9, z]), 0.4) });
  return out;
}

/** A stretch as somebody's weight goes through it: pressed down in its middle and tipped towards them. */
const pressed = (s: Stretch, side: 1 | -1): PartPose => ({ about: [middleOf(s), -0.4, 0], at: [0, -0.62, 0.05], turn: [0.1 * side, 0.12 * side, 0.16 * side], scale: [0.94, 0.8, 1] });
/** And its neighbour, dragged a little after it. */
const dragged = (s: Stretch, side: 1 | -1): PartPose => ({ about: [middleOf(s), -0.4, 0], at: [0.05 * side, -0.12, 0], turn: [0, 0, 0.07 * side] });
const gives = (s: Stretch): Record<string, PartPose> => {
  const n = STRETCHES.indexOf(s);
  return Object.fromEntries(STRETCHES.flatMap((o, i) => (i === n ? [[o, pressed(o, i % 2 ? -1 : 1)]] : Math.abs(i - n) === 1 ? [[o, dragged(o, i < n ? -1 : 1)]] : [])));
};

const stormFall: MadeThing = {
  id: "storm-fall",
  name: "Storm-felled branches along a valley's foot",
  category: "foliage",
  settings: ["forest"],
  draw: () => [...under(), ...STRETCHES.flatMap(lid)],
  states: {
    still: { label: "Lying still", seconds: 0.75 },
    ...Object.fromEntries(STRETCHES.map((s) => [`${s}-gives`, { label: `Giving way, ${s}`, seconds: 0.28, parts: gives(s) }])),
  },
  // Nothing in it is solid: this lies in the ground under it, and stops nobody.
  body: [{ at: [0, HOLLOW.low - 0.25, 0], size: [2, 0.1, 2] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: boughs, green ones among them, and thin trunks, as a storm leaves them where two slopes meet, and how they give way. They are grown in the way the trees here are.",
};

// ---- What grows low in a wood. ----

/** A fern: fronds out from one foot, over and down. */
function fern(leaves: Leaves, random: Random, at: V3, long: number): void {
  const n = 6 + Math.floor(random() * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * PI * 2 + random() * 0.4;
    const way: V3 = [Math.cos(a), 0.75, Math.sin(a)];
    const side: V3 = [-Math.sin(a), 0, Math.cos(a)];
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.6) / 7;
      const p: V3 = [at[0] + way[0] * long * t, at[1] + long * (0.75 * t - 0.75 * t * t), at[2] + way[2] * long * t];
      const w = long * 0.34 * Math.sin(PI * (0.2 + 0.75 * (1 - t)));
      for (const s of [1, -1]) leaves.leaf(p, plus([side[0] * s, -0.1, side[2] * s], way, 0.45), [way[0] * 0.3, 1, way[2] * 0.3], w, w * 0.42, 0.85 + 0.45 * random(), 0.1);
    }
  }
}

/** Bilberry in a low cushion. */
function bilberry(leaves: Leaves, random: Random, at: V3, size: number): void {
  for (let j = 0; j < 46; j++) {
    const a = j * 2.4 + random();
    const r = size * Math.sqrt(random());
    const p: V3 = [at[0] + Math.cos(a) * r * 1.4, at[1] + size * 0.75 * (1 - (r / size) ** 2) + 0.02, at[2] + Math.sin(a) * r * 1.4];
    leaves.leaf(p, [Math.cos(a) * 0.7, 0.8, Math.sin(a) * 0.7], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.075, 0.05, 0.6 + 0.55 * random(), 0.1);
  }
}

/** A tuft of grass, its blades bent the way `over` says, as down a slope. */
function grass(leaves: Leaves, random: Random, at: V3, tall: number, over = 0.35): void {
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4 + random();
    const p: V3 = [at[0] + 0.07 * Math.cos(a), at[1], at[2] + 0.07 * Math.sin(a)];
    leaves.leaf(p, [0.35 * Math.cos(a) + over, 1, 0.35 * Math.sin(a)], [Math.cos(a), 0.4, Math.sin(a)], tall * (0.7 + 0.5 * random()), 0.018, 0.9 + 0.8 * random(), 0.05, 0.6);
  }
}

// ---- The old pine on the far bank. ----

/** Where the bank's edge is, along x from its foot. */
const LIP = -2.75;
/** How high the top of the limb to hang from is over the pine's foot, how far out it is straight enough to hold, along x, and how far before the trunk it runs. */
export const LIMB = { top: 1.65, from: -6.95, to: -1.9, z: 1.7 } as const;

const PINE_LINE: V3[] = [[0.12, -0.35, -0.03], [0.05, 0.5, 0], [-0.08, 1.4, 0.04], [-0.28, 2.6, 0.08], [-0.5, 4.0, 0.05], [-0.62, 5.5, -0.05], [-0.58, 7.0, -0.12], [-0.72, 8.4, -0.05], [-0.66, 9.7, -0.1], [-0.78, 11, -0.05], [-0.92, 12.5, 0.02], [-0.84, 14, -0.06], [-0.98, 15.6, 0]];
const PINE_ROOTS: readonly Root[] = [[0.3, 0.9, 0.1], [1.5, 0.75, 0.09], [2.5, 1.1, 0.11], [3.5, 1.25, 0.12], [4.6, 0.9, 0.09], [5.6, 0.8, 0.09]];
const pineThick = (t: number) => mix(0.33, 0.275, ease(0, 0.14, t)) * mix(1, 0.16, ease(0.2, 1, t));
/** What share of its height the point `i` of its line is at. */
const pineUp = (i: number) => (PINE_LINE[i]![1] - PINE_LINE[0]![1]) / (PINE_LINE.at(-1)![1] - PINE_LINE[0]![1]);

/** The limb's thickness at x: stout where it leaves the trunk, and a wrist's at its end. */
const limbThick = (x: number) => mix(0.05, 0.105, ease(-7.4, -1.2, x));
/** How far its top is from level at x: it sags and rises a little, no more than hands on it bridge. */
const limbBend = (x: number) => 0.045 * Math.sin((x + 2) * 1.5) + 0.018 * Math.sin(x * 4.1);

/** The limb's middle: out of the trunk towards the lane, along it, and up at its end. */
function limbLine(): V3[] {
  const out: V3[] = [[-0.05, 1.18, 0.05], [-0.2, 1.3, 0.42], [-0.52, 1.45, 0.92], [-1.02, 1.53, 1.36], [-1.5, 1.56, 1.6]];
  for (let i = 0; i <= 12; i++) {
    const x = mix(LIMB.to, LIMB.from, i / 12);
    out.push([x, LIMB.top - limbThick(x) + limbBend(x), LIMB.z + 0.05 * Math.sin(x * 1.3) + 0.012 * Math.sin(x * 3.9)]);
  }
  return [...out, [-7.3, 1.69, 1.63], [-7.6, 1.83, 1.56], [-7.85, 2.02, 1.52]];
}

function pine(): Drawn[] {
  const random = mulberry32(2210);
  const low = branch(limbLine(), 0.12, 0.018, 1, 0.24);
  const wood: BufferGeometry[] = [];
  wood.push(stem(low.line, (t, a) => {
    const { p } = along(low, t);
    const swell = 1 + 0.75 * Math.exp((-t * low.long) / 0.3);
    return limbThick(p[2] < 1.55 && p[0] > -2 ? -1.2 : p[0]) * swell * (0.92 + 0.12 * ridged(a, t * low.long, 6, 5)) * (1 + 0.06 * rolls(Math.cos(a) * 1.4, t * 24, Math.sin(a) * 1.4));
  }, { sides: 14, steps: 70, seed: 33, tone: (t, a) => 0.55 + 0.6 * ridged(a, t * low.long, 6, 5) }));

  // The crown: long limbs into the open over the heap, and shorter ones towards the wood behind it.
  const up = branch(PINE_LINE.slice(3), 0.26, 0.05, 0, 0.2);
  const LIMBS: readonly (readonly [y: number, turn: number, rise: number, long: number, thick: number])[] = [
    // Nearly as long as the low one, one over another, and two the other way: it has stood in the open for most of its life.
    [2.3, 3.42, 0.1, 6.3, 0.118], [3.05, 3.02, 0.13, 6.8, 0.125], [2.75, 0.28, 0.12, 4.6, 0.105], [3.95, 3.55, 0.15, 5.7, 0.11], [4.5, 6.02, 0.16, 5, 0.105], [4.95, 3.08, 0.17, 6.2, 0.112], [6.1, 2.8, 0.2, 5.2, 0.1],
    [6.7, 1.3, 0.2, 2.6, 0.08], [7.2, 3.7, 0.24, 4.2, 0.095], [7.9, 0.45, 0.24, 3.4, 0.085], [8.6, 2.95, 0.28, 3.7, 0.088], [9.3, 5.3, 0.3, 2.6, 0.075], [10, 3.45, 0.32, 3, 0.08], [10.7, 1.1, 0.34, 2.3, 0.07],
    [11.4, 2.6, 0.38, 2.6, 0.07], [12.1, 4.2, 0.4, 2.1, 0.062], [12.8, 0.2, 0.42, 1.9, 0.058], [13.5, 3.1, 0.48, 1.9, 0.055], [14.2, 1.7, 0.55, 1.5, 0.048], [14.8, 4.7, 0.65, 1.2, 0.04],
  ];
  const trunkAt = (y: number): V3 => {
    const i = Math.max(1, PINE_LINE.findIndex((p) => p[1] >= y));
    const [a, b] = [PINE_LINE[i - 1]!, PINE_LINE[i]!];
    const t = (y - a[1]) / (b[1] - a[1]);
    return [mix(a[0], b[0], t), y, mix(a[2], b[2], t)];
  };
  const limbs = LIMBS.map(([y, turn, rise, long, thick]) => branch(grown(trunkAt(y), [Math.cos(turn), rise, Math.sin(turn)], long, random, { crook: 0.16, lift: long > 4 ? 0.1 : 0.16, sag: 0.05, steps: long > 4 ? 10 : 7 }), thick, 0.018, 1, 0.16));
  const second = limbs.flatMap((l) => sprout(l, random, { count: l.long > 4 ? 10 : 6, from: l.long > 4 ? 0.34 : 0.42, angle: [0.5, 1], long: l.long > 4 ? 0.24 : 0.36, thick: 0.5, tip: 0.01, crook: 0.2, lift: 0.3, up: 0.85 }));
  // Off the low limb they go back and up, clear of hands, and at its end every way.
  const back: Branch[] = [];
  for (const [x, long, z, y, r] of [[-2.4, 0.5, -0.8, 0.4, 0.022], [-3.1, 1.35, -0.75, 0.2, 0.04], [-4.05, 0.7, -0.5, 0.6, 0.026], [-4.6, 1.25, -0.8, 0.12, 0.036], [-5.35, 0.6, -0.4, 0.75, 0.024], [-5.95, 1.0, -0.9, 0.3, 0.03]] as const) {
    const from: V3 = [x, LIMB.top - limbThick(x) * 1.2, LIMB.z - 0.02];
    const b = branch(grown(from, [-1, y, z], long, random, { crook: 0.22, lift: 0.2, steps: 5 }), r, 0.009, 2, limbThick(x));
    back.push(b, ...(long > 0.9 ? sprout(b, random, { count: 3, from: 0.35, angle: [0.5, 0.9], long: 0.42, thick: 0.55, tip: 0.007, crook: 0.2, lift: 0.2, up: 0.8 }) : []));
  }
  const last = branch(low.line.slice(-4), 0.05, 0.016, 1, 0.05);
  const ends = sprout(last, random, { count: 6, from: 0.1, angle: [0.45, 0.9], long: 0.5, thick: 0.5, tip: 0.008, crook: 0.2, lift: 0.35, up: 0.9 });
  // Dead stubs where the trunk has shed its own.
  const stubs = [0.95, 1.75, 2.1, 2.9, 3.6].map((y, i) => {
    const a = 1.1 + i * 2.3;
    const p = trunkAt(y);
    return branch([p, plus(p, [0.3 * Math.cos(a), 0.03, 0.3 * Math.sin(a)]), plus(p, [0.55 * Math.cos(a), 0.0, 0.55 * Math.sin(a)])], 0.03, 0.014, 1, 0.2, true);
  });

  const needles = new Leaves();
  const cores: BufferGeometry[] = [];
  /** A pad of needles, flat below and rounded over. */
  const tuft = (at: V3, size: number, k = 1) => {
    const light = mix(0.8, 1.15, clamp((at[1] - 1.5) / 8)) * k;
    const core = clump(needles, random, { at, size: [size, size * 0.5, size], // Thinner high up, where nobody comes near it.
      tufts: Math.round((165 * size * size + 10) * mix(1, 0.45, ease(6, 9, at[1]))), each: 5, leaf: [0.17, 0.027], tone: [0.6 * light, 1.35 * light], droop: -0.25 }, 0.36);
    // The small ones are thin enough to see through.
    if (size > 0.32) cores.push(core);
  };
  for (const s of second) for (const [t, k] of [[0.55, 0.75], [0.8, 0.9], [1, 1]] as const) tuft(plus(along(s, t).p, [0, 0.07, 0]), (0.24 + 0.14 * random()) * k);
  for (const l of limbs) for (const t of [0.86, 1]) tuft(plus(along(l, t).p, [0, 0.1, 0]), 0.32 + 0.14 * random());
  for (const t of [0.86, 0.95, 1]) tuft(plus(along(up, t).p, [0, 0.1, 0]), 0.42);
  for (const b of [...back, ...ends]) for (const [t, k] of [[0.5, 0.7], [0.75, 0.9], [1, 1]] as const) tuft(plus(along(b, t).p, [0, 0.03, 0]), (0.15 + 0.08 * random()) * k, 1.1);

  wood.push(
    trunk(PINE_LINE.slice(0, 5), (t) => pineThick(t * pineUp(4)), 4.4, PINE_ROOTS, { sides: 40, steps: 24, ridges: 11, deep: 0.1, seed: 19, spread: 0.5, high: 0.24 }),
    ...rootsOf([0.1, 0, 0], PINE_ROOTS, random, 0.18).map((r, i) => wooden(r, i + 31, 8, 7)),
    ...[...back, ...ends].map((s, i) => wooden(s, i + 60, 4, 5)),
    ...stubs.map((s, i) => wooden(s, i + 300, 5, 3)),
  );
  // Higher up its bark is thin and orange.
  const high = [
    stem(PINE_LINE.slice(3), (t, a) => pineThick(mix(pineUp(3), 1, t)) * (0.95 + 0.08 * ridged(a, t * 7, 7, 21)), { sides: 18, steps: 42, seed: 20, tone: (t, a) => 0.6 + 0.5 * ridged(a, t * 7, 7, 21) }),
    ...limbs.map((l, i) => wooden(l, i + 11, 8, 12)),
    ...second.map((s, i) => wooden(s, i + 120, 4, 5)),
  ];
  // The bank's edge, grown over: moss and grass hanging down it, and ferns below.
  const leaves = new Leaves();
  const moss: BufferGeometry[] = [];
  const bankAt = (x: number) => (x > LIP ? 0 : (x - LIP) * 1.34);
  for (let i = 0; i < 46; i++) {
    const z = mix(-3.2, 5.6, (i + random()) / 46);
    const x = LIP + mix(-0.75, 0.75, random());
    const size = 0.24 + 0.3 * random();
    moss.push(put(ball(1, [size * 1.2, size * 0.4, size * 1.3], 0.35, 2, 2.4), [x, bankAt(x) - 0.06, z], [0, 0, x < LIP ? 0.9 : x < LIP + 0.3 ? 0.4 : 0]));
  }
  for (let i = 0; i < 170; i++) {
    const x = LIP + 1.1 * random() ** 1.6 * (i % 3 ? 1 : -1);
    grass(leaves, random, [x, bankAt(x) - 0.02, mix(-3.2, 5.8, random())], 0.2 + 0.2 * random(), x < LIP + 0.25 ? -0.8 : -0.1);
  }
  for (let i = 0; i < 34; i++) {
    const x = LIP - 0.1 - 0.9 * random();
    fern(leaves, random, [x, bankAt(x) - 0.02, mix(-3, 5.4, random())], 0.3 + 0.2 * random());
  }
  // And round its foot, and before the road.
  for (let i = 0; i < 150; i++) {
    const at: V3 = [mix(LIP + 0.4, 3.4, random()), -0.02, i % 3 ? 2.7 + 3.2 * random() : -1.9 + 2.3 * random()];
    if (i % 5 === 0) bilberry(leaves, random, at, 0.2 + 0.14 * random());
    else if (i % 9 === 0) fern(leaves, random, at, 0.35 + 0.15 * random());
    else grass(leaves, random, at, 0.18 + 0.2 * random(), 0);
  }
  return [
    { surface: "leaves", geometry: leaves.geometry(15) },
    ...moss.map((geometry): Drawn => ({ surface: "moss", geometry })),
    ...wood.map((geometry): Drawn => ({ surface: "bark", geometry })),
    ...high.map((geometry): Drawn => ({ surface: "barkPine", geometry })),
    { surface: "needles", geometry: needles.geometry(14) },
    ...cores.map((geometry): Drawn => ({ surface: "needles", geometry })),
  ];
}

const bankPine: MadeThing = {
  id: "bank-pine",
  name: "Old pine with long low limbs",
  category: "foliage",
  settings: ["forest", "water"],
  draw: pine,
  // Only its trunk, behind the lane. The limb is a level's to lay, as a shape she can hang from.
  body: [{ at: [0, 1.2, 0], size: [0.6, 2.4, 0.6] }],
  references: [HARMA],
  changed: "It stands on earth and not over a wall of sandstone, and leans less than the ones at that edge do.",
  guessed: "That it has kept long low limbs on the side the light comes from. The lowest runs straighter than most would, for hanging along.",
};

// ---- What grows on the slope. ----

/** The slope's height at x, from its foot at the origin up to its brow. */
export const SIDE = { falls: HOLLOW.falls, brow: 4.3 } as const;
const sideAt = (x: number): number => Math.min(SIDE.brow + clamp((-SIDE.brow / SIDE.falls - x) * 0.254, 0, 0.3), -x * SIDE.falls);
/** Where the roots cross the way down, which says when to jump. */
export const ROOTS_AT = -2.3;

/** A spruce from its foot up: boughs all round it, out and down, long low down and short under the top, no two alike. */
function spruce(needles: Leaves, random: Random, at: V3, tall: number, from: number, wide: number, lean = 0.05): Branch {
  // It leaves the slope outwards, bends up, and still leans down the slope a little.
  const middle = (y: number): V3 => plus(at, [0.22 * (1 - Math.exp(-Math.max(0, y) / 0.7)) + lean * y - lean * 0.45 * (y * y) / tall, y, 0.03 * Math.sin(y * 0.9)]);
  const t = branch([-0.4, 0, 0.35, 0.8, 1.6, tall * 0.35, tall * 0.55, tall * 0.8, tall].map(middle), tall * 0.022, 0.008, 0, 0);
  const n = Math.round((tall - from) / 0.062);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const y = mix(from, tall * 0.99, u) + 0.12 * (random() - 0.5);
    const a = i * 2.4 + 0.5 * random();
    // The lowest have lost their light, and are thin and short again.
    const long = wide * mix(1, 0.13, u ** 0.85) * (0.6 + 0.55 * random()) * mix(0.72, 1, ease(0, 0.12, u));
    const rise = mix(-0.28, 0.42, u) + 0.14 * (random() - 0.5);
    bough(needles, random, middle(y), [Math.cos(a), rise, Math.sin(a)], long, 0.12 + 0.2 * random(), { tufts: long > 1 ? 9 : long > 0.5 ? 6 : 4, wide: 0.3, tone: mix(0.72, 1.15, u) * (0.8 + 0.35 * random()), hang: 0.75, narrow: 0.4 });
  }
  return t;
}

/** A juniper: a few upright shoots close together, dense and pointed. */
function juniper(needles: Leaves, random: Random, at: V3, tall: number): BufferGeometry[] {
  const shoots = 3 + Math.floor(random() * 3);
  return Array.from({ length: shoots }, (_, i) => {
    const a = (i / shoots) * PI * 2 + random();
    const h = tall * (i === 0 ? 1 : 0.55 + 0.35 * random());
    const r = tall * (i === 0 ? 0 : 0.17);
    const foot = plus(at, [Math.cos(a) * r, 0, Math.sin(a) * r]);
    for (let j = 0; j < 90; j++) {
      const u = (j + random()) / 90;
      const w = h * 0.17 * Math.sin(PI * (0.16 + 0.82 * (1 - u) ** 0.8)) ** 0.8 + 0.02;
      const b = j * 2.4 + random();
      const p: V3 = [foot[0] + Math.cos(b) * w * 0.7 + Math.cos(a) * u * r * 0.8, foot[1] + h * u, foot[2] + Math.sin(b) * w * 0.7 + Math.sin(a) * u * r * 0.8];
      const out: V3 = [Math.cos(b), 0.35, Math.sin(b)];
      for (let l = 0; l < 3; l++) needles.leaf(p, [out[0] * 0.6 + (random() - 0.5) * 0.7, 1.1, out[2] * 0.6 + (random() - 0.5) * 0.7], out, 0.13 + 0.1 * random(), 0.055, mix(0.8, 1.7, u) * (0.8 + 0.4 * random()));
    }
    return toned(put(ball(1, [h * 0.1, h * 0.42, h * 0.1], 0.2, 2, 2), plus(foot, [Math.cos(a) * r * 0.4, h * 0.45, Math.sin(a) * r * 0.4])), 0.4);
  });
}

/** A hazel: rods from one foot, bent out and over, with broad leaves in their upper half. */
function hazel(leaves: Leaves, random: Random, at: V3, tall: number, rods: number): Branch[] {
  return Array.from({ length: rods }, (_, i) => {
    const a = (i / rods) * PI * 2 + random() * 0.8;
    const lean = 0.25 + 0.55 * random();
    const b = branch(grown(plus(at, [Math.cos(a) * 0.08, -0.1, Math.sin(a) * 0.08]), [Math.cos(a) * lean, 1, Math.sin(a) * lean], tall * (0.7 + 0.45 * random()), random, { crook: 0.13, lift: -0.1, steps: 5 }), 0.02, 0.006, 1, 0);
    for (let j = 0; j < 20; j++) {
      const { p, way } = along(b, 0.35 + 0.65 * (j / 19));
      const c = j * 2.4 + i;
      const out: V3 = [Math.cos(c), 0.1, Math.sin(c)];
      leaves.leaf(plus(p, out, 0.05), plus(out, way, 0.35), unit([-out[0] * 0.3, 1, -out[2] * 0.3]), 0.15 + 0.06 * random(), 0.12 + 0.04 * random(), 0.75 + 0.5 * random(), 0.12);
    }
    return b;
  });
}

function slope(): Drawn[] {
  const random = mulberry32(3636);
  const needles = new Leaves();
  const leaves = new Leaves();
  const bark: BufferGeometry[] = [];
  const cores: BufferGeometry[] = [];
  const on = (x: number, z: number, down = 0.04): V3 => [x, sideAt(x) - down, z];

  // The tall spruce beside the way down, and the roots it holds the slope with. Two of them cross it.
  const big = on(ROOTS_AT + 0.1, -2.75, 0.1);
  const main = spruce(needles, random, big, 9.6, 3.3, 1.75);
  bark.push(stem(main.line, (t, a) => mix(0.21, 0.012, t ** 0.85) * (1 + 0.45 * Math.exp((-t * 9.6) / 0.3)) * (0.93 + 0.1 * ridged(a, t * 9.6, 8, 3)), { sides: 16, steps: 34, seed: 8, tone: (t, a) => 0.45 + 0.6 * ridged(a, t * 9.6, 8, 3) }));
  for (let i = 0; i < 12; i++) {
    const y = 0.9 + i * 0.22;
    const a = i * 2.4;
    const p = along(main, (y + 0.4) / 10).p;
    bark.push(wooden(branch([p, plus(p, [0.3 * Math.cos(a), -0.03, 0.3 * Math.sin(a)]), plus(p, [(0.5 + 0.3 * random()) * Math.cos(a), -0.1, (0.5 + 0.3 * random()) * Math.sin(a)])], 0.018, 0.006, 1, 0.15), 400 + i, 4, 3));
  }
  /** A root along the ground, from one place to the next, `out` of it at each. */
  const root = (spots: readonly (readonly [x: number, z: number, out: number])[], r0: number, r1: number, seed: number) =>
    bark.push(wooden(branch(spots.map(([x, z, out]): V3 => [x, sideAt(x) + out, z]), r0, r1, 1, 0.05), seed, 8, 16));
  const R = ROOTS_AT;
  // Low where she slides over them, and arched before and behind her.
  root([[R + 0.1, -2.6, 0.25], [R + 0.0, -2.0, 0.17], [R + 0.12, -1.3, 0.1], [R - 0.02, -0.55, 0.03], [R + 0.06, 0.1, 0.0], [R - 0.08, 0.75, 0.1], [R + 0.1, 1.5, 0.15], [R + 0.02, 2.2, 0.08], [R + 0.3, 2.9, -0.1]], 0.17, 0.07, 71);
  root([[R + 0.25, -2.6, 0.2], [R + 0.55, -1.9, 0.1], [R + 0.45, -1.1, 0.06], [R + 0.62, -0.4, 0.0], [R + 0.52, 0.4, 0.01], [R + 0.75, 1.1, 0.08], [R + 0.7, 1.8, 0.03], [R + 1.0, 2.3, -0.08]], 0.12, 0.045, 72);
  root([[R - 0.1, -2.6, 0.2], [R - 0.5, -2.1, 0.1], [R - 0.7, -1.4, 0.07], [R - 0.9, -0.95, 0.0], [R - 1.0, -0.8, -0.1]], 0.11, 0.04, 73);
  root([[R + 0.1, -2.9, 0.2], [R + 0.7, -3.4, 0.06], [R + 1.3, -3.5, 0.02], [R + 1.8, -3.9, -0.1]], 0.1, 0.03, 74);

  // Two more behind it, so that there is sky and mist between them, and young ones.
  for (const [x, z, tall, from] of [[-5.5, -6.4, 7.4, 1.0], [-6.5, -5.2, 2.1, 0.15], [-3.4, -7.8, 6.2, 0.9], [-3.9, -4.7, 1.1, 0.1]] as const) {
    const t = spruce(needles, random, on(x, z, 0.1), tall, from, tall * 0.24, 0.02 + 0.07 * random());
    bark.push(wooden(t, Math.round(x * 10) + 200, 8, 8));
  }
  // One long dead, leaning out grey over the slope, and one that has come down across it.
  const dead = branch([on(-4.9, -3.1, 0.3), on(-4.75, -3.12, -0.5), on(-4.3, -3.2, -1.9), on(-3.7, -3.25, -3.3), on(-3.2, -3.3, -4.2)], 0.09, 0.03, 0, 0);
  const lying = branch([on(-6.1, -2.0, -0.02), on(-5.2, -2.7, -0.14), on(-4.0, -3.5, -0.16), on(-2.7, -4.4, -0.1), on(-1.6, -5.2, -0.05)], 0.12, 0.05, 0, 0);
  const grey: BufferGeometry[] = [dead, lying].flatMap((t, i) => [
    stem([...t.line].reverse(), (k, a) => mix(t.r1, t.r0, k) * (0.9 + 0.16 * ridged(a, k * 6, 6, i)), { sides: 10, steps: 18, seed: 80 + i, end: "broken" }),
    ...sprout(t, random, { count: 11, from: 0.3, angle: [0.9, 1.4], long: 0.2, thick: 0.3, tip: 0.006, crook: 0.2, up: 0.4 }).map((s, j) => wooden(s, 900 + i * 40 + j, 4, 4)),
  ]);

  // Junipers, on the brow and down the slope, and hazels where it is wetter.
  for (const [x, z, tall] of [[-5.4, -2.7, 1.0], [-5.05, -3.05, 0.7], [-4.2, -2.6, 0.75], [-3.4, -4.0, 1.35], [-5.6, 2.6, 0.55], [-3.6, 3.0, 0.6], [-1.3, 2.9, 0.5], [-6.6, 5.6, 0.8], [-6.1, 6.1, 0.55], [-3.0, 5.4, 0.7], [-0.6, 6.4, 0.75], [-1.0, 5.9, 0.5]] as const) cores.push(...juniper(needles, random, on(x, z), tall));
  const rods: Branch[] = [];
  for (const [x, z, tall, n] of [[-3.75, -2.9, 1.1, 7], [-0.35, -3.4, 0.8, 7], [-5.9, -3.6, 1.7, 8], [-1.3, -4.3, 0.9, 7], [-4.6, 3.3, 0.55, 5], [-2.4, 2.8, 0.45, 5]] as const) rods.push(...hazel(leaves, random, on(x, z), tall, n));
  bark.push(...rods.map((b, i) => wooden(b, 600 + i, 4, 5)));

  // Ferns, bilberry and grass along both sides of the way, close enough to brush her.
  for (let i = 0; i < 110; i++) {
    const near = i % 2 === 0;
    const at = on(mix(-7.4, 0.3, random()), near ? 1.0 + 2.6 * random() : -(1.9 + 3.6 * random()), 0.02);
    const size = near ? 0.16 + 0.1 * random() : 0.2 + 0.22 * random();
    if (i % 4 < 2) fern(leaves, random, at, size * 1.7);
    else bilberry(leaves, random, at, size);
  }
  for (let i = 0; i < 260; i++) grass(leaves, random, on(mix(-6.6, 0.1, random()), i % 5 < 3 ? 0.8 + 3.4 * random() ** 1.2 : -(0.8 + 3 * random()), 0.02), 0.16 + 0.2 * random());
  // Nearer the camera, where the slope fills the picture's corner.
  for (let i = 0; i < 420; i++) {
    const at = on(mix(-9.5, 1.2, random()), mix(3.4, 9.6, random() ** 1.25), 0.02);
    if (i % 7 === 0) bilberry(leaves, random, at, 0.22 + 0.2 * random());
    else if (i % 6 === 0) fern(leaves, random, at, 0.4 + 0.25 * random());
    else grass(leaves, random, at, 0.18 + 0.22 * random());
  }
  // And back over the brow, thicker on both sides of the road.
  for (let i = 0; i < 260; i++) {
    const back = random() ** 1.3;
    const at = on(mix(-6.2, -12.4, back), i % 4 ? 1.35 + 3.8 * random() ** 1.4 : -(2.1 + 1.8 * random()), 0.02);
    if (i % 9 === 0) bilberry(leaves, random, at, 0.2 + 0.16 * random());
    else if (i % 14 === 0) fern(leaves, random, at, 0.35 + 0.15 * random());
    else grass(leaves, random, at, 0.14 + 0.2 * random(), 0.1);
  }
  const out: Drawn[] = [
    ...bark.map((geometry): Drawn => ({ surface: "bark", geometry })),
    ...grey.map((geometry): Drawn => ({ surface: "deadwood", geometry })),
    { surface: "needles", geometry: needles.geometry(3) },
    ...cores.map((geometry): Drawn => ({ surface: "needles", geometry })),
    { surface: "leaves", geometry: leaves.geometry(4) },
  ];
  // Moss, over the roots, the tree's foot and the stones that show, in cushions sunk in the ground.
  const moss = (at: V3, size: V3) => out.push({ surface: "moss", geometry: put(ball(1, size, 0.35, 2, 2.4), at, [0, 0, -0.6]) });
  for (let i = 0; i < 58; i++) {
    const x = mix(-7.2, 0.2, random());
    const z = i % 3 === 0 ? 0.75 + 2.2 * random() : i % 3 === 1 ? 3 + 5.5 * random() : -(0.75 + 3.4 * random());
    const r = 0.16 + 0.26 * random();
    moss(on(x, z, r * 0.1), [r * 1.5, r * (Math.abs(z) < 1.9 ? 0.16 : 0.32), r]);
  }
  for (const [dx, z, r] of [[0.05, -2.35, 0.24], [0.1, -1.55, 0.13], [0.5, -1.5, 0.1], [-0.02, 0.85, 0.1]] as const) moss([R + dx, sideAt(R + dx) + 0.05, z], [r, r * 0.45, r]);
  return out;
}

const woodedSlope: MadeThing = {
  id: "wooded-slope",
  name: "What grows on a steep valley side",
  category: "foliage",
  settings: ["forest"],
  draw: slope,
  // Nobody comes near what is stout enough to stop them.
  body: [{ at: [ROOTS_AT + 0.1, sideAt(ROOTS_AT) + 1, -2.75], size: [0.4, 2.2, 0.4] }],
  references: [
    HARMA,
    {
      title: "File:Hinni canyon - Simmuli, Simmuli küla, Võrumaa.jpg",
      maker: "Lauri",
      year: "2023",
      collection: COMMONS,
      url: commons("Hinni_canyon_-_Simmuli,_Simmuli_k%C3%BCla,_V%C3%B5rumaa.jpg"),
      licence: "public domain",
      took: "How steep the sides of a narrow ravine are, dark, with ferns and low plants all over them, and thin trees that grow out of the slope and lean over it.",
    },
  ],
  changed: "The walls of sandstone are left out, and the ravine is wider. Its trees are spruces, junipers and hazels.",
  guessed: "Where each plant stands, and the roots of the tallest spruce over the way down.",
};

export default [stormFall, bankPine, woodedSlope];
