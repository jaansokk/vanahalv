// What lies and waits along a road: a dark hump that opens its eyes at night, the print of a foot far
// too large, and stones to rest on.

import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { deadwood } from "../deadwood";
import { eyes, shutEyes, type EyePair } from "../eyes";
import { Leaves, clamp, ease, every, mix, plus, rolls, skin, strewn } from "../growing";
import { ball, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { grownIn, restStone } from "../stones";

const PI = Math.PI;

// ---- The hump. ----

const HUMP = { high: 1.2, wide: 0.47 };

/** A point of its outside, `a` round from +x towards the front, `y` up it, `out` metres off it. It has slumped to one side, and is as much a stump as a haycock. */
function onHump(a: number, y: number, out = 0): V3 {
  const u = clamp(y / HUMP.high);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const lump = 1 + 0.2 * rolls(c * 1.5 + 3, y * 2.4, s * 1.5) + 0.08 * rolls(c * 4, y * 5, s * 4);
  // A shoulder low on the left, and a top that leans to the right and back.
  const shoulder = 0.13 * Math.max(0, -c) * ease(0.62, 0.3, u);
  const r = HUMP.wide * (1 - u ** 2.2) ** 0.62 * mix(1.02, 0.9, ease(0, 0.5, u)) * lump + shoulder + out;
  return [c * r + 0.13 * u ** 1.6, y, s * r - 0.08 * u * u];
}

const NIGHT_EYES: EyePair = { size: 0.05, gap: 0.25, at: plus(onHump(PI / 2, 0.72), [0.01, 0, 0.03]), way: [0, 0.12, 1] };

function hump(): Drawn[] {
  const random = mulberry32(66);
  const [round, up] = [40, 22];
  const points: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  const grain: number[] = [];
  const down = ([x, y, z]: V3): V3 => [Math.atan2(z, x) * 0.45, y * 1.2, 0];
  for (let j = 0; j <= up; j++) for (let i = 0; i < round; i++) {
    const a = (i / round) * PI * 2;
    const p = onHump(a, HUMP.high * (j / up) ** 0.8 * 0.999 - (j === 0 ? 0.04 : 0));
    points.push(...p);
    grain.push(...down(p));
    tones.push(0.75 + 0.25 * smooth(Math.cos(a) * 5, p[1] * 3, Math.sin(a) * 5));
    if (j === up) continue;
    const [q, r] = [j * round + i, j * round + ((i + 1) % round)];
    faces.push(q, q + round, r, r, q + round, r + round);
  }
  // It hangs in locks from the top down, ragged at the foot, as old grass over a stump does.
  const locks = new Leaves(down);
  for (let i = 0; i < 620; i++) {
    const a = i * 2.39996 + random() * 0.3;
    const y = HUMP.high * (1 - ((i + 0.5) / 620) ** 0.62 * 0.95);
    const from = onHump(a, y, 0.004);
    // None hangs over its eyes.
    if (from[2] > 0 && Math.abs(from[0]) < 0.24 && Math.abs(y - 0.8) < 0.15) continue;
    const l = 0.16 + 0.24 * random();
    const to = onHump(a + (random() - 0.5) * 0.3, Math.max(-0.01, y - l), 0.02 + 0.07 * random() ** 3);
    locks.leaf(from, plus(to, from, -1), [Math.cos(a), 0.4, Math.sin(a)], Math.min(l, y + 0.03), 0.03 + 0.035 * random(), 0.6 + 0.55 * random(), 0.3, 0.8);
  }
  // Roots stand out of its foot, as a stump's do. Nothing higher up, which would look like horns or arms.
  const sticks: readonly (readonly [a: number, y: number, up: number, long: number, thick: number])[] = [[3.6, 0.1, 0.05, 0.24, 0.03], [2.75, 0.08, 0, 0.18, 0.026], [6.1, 0.14, 0.02, 0.24, 0.03], [0.75, 0.08, 0, 0.24, 0.026], [4.6, 0.2, 0.1, 0.24, 0.028]];
  const wood = deadwood(
    sticks.map(([a, y, up, long, thick]) => ({ from: onHump(a, y, -0.12), way: [Math.cos(a), up, Math.sin(a)], long: long + 0.12, thick, crook: 0.42, forks: 2, twigs: 1 })),
    random, "hump", () => 0.42, 400,
  );
  return [
    { part: "hump", surface: "shagDark", geometry: skin(points, faces, tones, 12, grain) },
    { part: "hump", surface: "shagDark", geometry: locks.geometry(3) },
    ...wood,
    ...eyes(NIGHT_EYES),
  ];
}

const nightDevil: MadeThing = {
  id: "night-devil",
  name: "Dark hump with a pair of eyes",
  category: "prop",
  settings: ["road", "forest", "field"],
  draw: hump,
  states: {
    awake: { label: "Eyes open", seconds: 0.35 },
    asleep: { label: "Eyes shut", seconds: 0.35, parts: { eyes: shutEyes(NIGHT_EYES) } },
    // It goes down into the ground it lies on, its eyes shut already.
    gone: { label: "Gone", seconds: 1.4, parts: { eyes: shutEyes(NIGHT_EYES), hump: { at: [0, -1.3, 0], hidden: true } } },
  },
  body: [{ at: [0, 0.55, 0], size: [0.95, 1.1, 0.9], in: ["awake", "asleep"] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a shape by the road that could be a stump or a haycock, and a pair of pale eyes. The eyes are the only sign of what it is.",
};

// ---- The footprint. ----

// The sole: how far each point is inside its edge, in metres. A heel, a tread, and four toes that
// splay and run out thin, as a tree's roots do.
const TOES: readonly (readonly [from: V2, to: V2, thick: number])[] = [
  [[-0.12, 0.05], [-0.36, 0.3], 0.085],
  [[-0.05, 0.1], [-0.13, 0.52], 0.095],
  [[0.06, 0.1], [0.12, 0.55], 0.09],
  [[0.13, 0.04], [0.37, 0.34], 0.08],
];
function inSole(x: number, z: number): number {
  const round = (cx: number, cz: number, rx: number, rz: number) => (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz);
  let d = Math.max(round(0.015, -0.3, 0.185, 0.25), round(0, -0.02, 0.255, 0.27));
  for (const [[ax, az], [bx, bz], thick] of TOES) {
    const [ux, uz] = [bx - ax, bz - az];
    const t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz));
    d = Math.max(d, thick * (1 - 0.72 * t) - Math.hypot(x - ax - ux * t, z - az - uz * t));
  }
  return d + 0.012 * rolls(x * 9, 4, z * 9);
}

/** How high it is at a place: pressed flat inside, with the earth pushed up round it, which thins out to nothing. */
function pressed(x: number, z: number): number {
  const d = inSole(x, z);
  if (d > 0) return mix(0.052, 0.014, ease(0, 0.045, d)) + 0.005 * rolls(x * 14, 2, z * 14);
  const ragged = 0.075 + 0.045 * rolls(x * 4, 7, z * 4);
  return mix(0.052, -0.02, ease(0, ragged, -d)) + 0.012 * rolls(x * 11, 5, z * 11) * ease(0.14, 0, -d);
}

function footprint(): Drawn[] {
  const random = mulberry32(110);
  const xs = every(-0.56, 0.56, 0.02);
  const zs = every(-0.68, 0.7, 0.02);
  const floor = (x: number, z: number) => inSole(x, z) > 0.02;
  const out: Drawn[] = [
    { surface: "earth", geometry: strewn(xs, zs, pressed, (x, z) => 1.75 + 0.3 * rolls(x * 6, 3, z * 6), 8, (x, z) => !floor(x, z)) },
    // Where it bore down the earth is damp and dark.
    { surface: "earth", geometry: strewn(xs, zs, pressed, (x, z) => mix(0.9, 0.34, ease(0.02, 0.06, inSole(x, z))), 9, floor) },
  ];
  // Clods pushed up along the edge.
  for (let i = 0; i < 26; i++) {
    const a = random() * PI * 2;
    let r = 0.1;
    while (r < 0.7 && inSole(Math.cos(a) * r, Math.sin(a) * r) > -0.03 - 0.04 * random()) r += 0.02;
    const [x, z, size] = [Math.cos(a) * r, Math.sin(a) * r, 0.016 + 0.022 * random()];
    out.push({ surface: "earth", geometry: put(ball(size, [1.3, 0.8, 1], 0.3, 1), [x, Math.max(0.01, pressed(x, z)) + size * 0.2, z], [0, i, 0]) });
  }
  // Twigs trodden in, snapped, their broken ends pale: some lie flat, and some stand up out of the edge.
  const twigs: readonly (readonly [from: V3, to: V3, r: number])[] = [
    [[-0.2, 0.03, -0.12], [0.06, 0.035, -0.02], 0.011],
    [[0.075, 0.035, -0.005], [0.2, 0.11, 0.11], 0.01],
    [[-0.02, 0.03, -0.42], [0.13, 0.04, -0.22], 0.013],
    [[0.145, 0.04, -0.2], [0.27, 0.125, -0.17], 0.012],
    [[-0.08, 0.03, 0.12], [-0.12, 0.035, 0.36], 0.009],
    [[0.02, 0.03, 0.14], [-0.07, 0.03, 0.02], 0.008],
    [[0.24, 0.04, 0.19], [0.36, 0.09, 0.42], 0.008],
    [[-0.26, 0.05, -0.36], [-0.12, 0.03, -0.3], 0.01],
    [[-0.3, 0.06, 0.12], [-0.42, 0.13, 0.04], 0.009],
  ];
  for (const [from, to, r] of twigs) {
    const way = plus(to, from, -1);
    out.push({ surface: "deadwood", geometry: rod(from, to, r, r * 0.8, 6, r * 0.25) });
    out.push({ surface: "woodPale", geometry: rod(plus(from, way, -0.05), plus(from, way, 0.02), r * 0.35, r * 0.9, 5, r * 0.2) });
  }
  return out;
}

const giantFootprints: MadeThing = {
  id: "giant-footprints",
  name: "Print of a huge foot",
  category: "prop",
  settings: ["road", "forest", "yard", "water"],
  draw: footprint,
  // Flush with the ground, so that it stops nobody: it is trodden over like the ground it is in.
  body: [{ at: [0, -0.04, 0], size: [0.9, 0.08, 1.2] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a heel, a tread and four toes that run out thin like roots, 1.1 m long, pressed into the ground with the earth pushed up round it and snapped twigs trodden in.",
};

// ---- Stones to rest on. ----

const SEAT = { w: 0.72, h: 0.42, d: 0.56 };
const LOW = { w: 0.78, h: 0.17, d: 0.6 };

const stoneSeat: MadeThing = {
  id: "stone-seat",
  name: "Stone to sit or kneel on",
  category: "prop",
  settings: ["road", "forest", "yard", "village", "water"],
  draw: () => [
    { part: "seat", surface: "fieldstone", geometry: restStone(SEAT.w, SEAT.h, SEAT.d, 4.2) },
    { part: "seat", surface: "grass", geometry: grownIn(SEAT.w, SEAT.d, 21, 16) },
    { part: "low", surface: "fieldstone", geometry: put(restStone(LOW.w, LOW.h, LOW.d, 9.7), [0, 0, 0], [0, 0.5, 0]) },
    { part: "low", surface: "grass", geometry: grownIn(LOW.w, LOW.d, 57, 13) },
  ],
  states: {
    seat: { label: "High enough to sit on", parts: { low: { hidden: true } } },
    low: { label: "Low and flat, to kneel on", parts: { seat: { hidden: true } } },
  },
  body: [
    { at: [0, SEAT.h / 2, 0], size: [SEAT.w * 0.9, SEAT.h, SEAT.d * 0.9], in: ["seat"] },
    { at: [0, LOW.h / 2, 0], size: [LOW.w * 0.86, LOW.h, LOW.d * 0.94], in: ["low"] },
  ],
  references: [],
  changed: "",
  guessed: "All of it: a field stone of the common kind, rounded by ice, grown in at the foot, in the two heights a level needs.",
};

export default [nightDevil, giantFootprints, stoneSeat];
