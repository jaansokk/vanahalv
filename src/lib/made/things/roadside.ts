// What lies and waits along a road: a dark hump that opens its eyes at night, the print of a foot far
// too large, and stones to rest on.

import type { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { deadwood } from "../deadwood";
import { eyes, shutEyes, type EyePair } from "../eyes";
import { Leaves, clamp, ease, mix, plus, ridged, rolls, skin, stem, toned } from "../growing";
import { bent, merged, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { grownIn, restStone } from "../stones";
import { boulder } from "./shore";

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

// The right foot's sole, its toes to +z and its inner side to +x: how far each point is inside its edge,
// in metres. A heel, an arch hollowed on the inner side, a tread, and four toes that go down in size
// outwards and each run out into a claw, as a tree's root does.
const TOES: readonly (readonly [from: V2, to: V2, thick: number])[] = [
  [[0.2, 0.22], [0.42, 0.84], 0.135],
  [[0.03, 0.28], [0.07, 0.94], 0.112],
  [[-0.12, 0.24], [-0.27, 0.8], 0.1],
  [[-0.23, 0.12], [-0.57, 0.5], 0.09],
];
function inSole(x: number, z: number): number {
  const round = (cx: number, cz: number, rx: number, rz: number) => (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz);
  // The outer side of the foot bears down all along, and the inner only at the heel and under the toes.
  let d = Math.max(round(-0.02, -0.6, 0.24, 0.29), round(-0.11, -0.24, 0.17, 0.5), round(0.018, 0.11, 0.34, 0.29));
  for (const [[ax, az], [bx, bz], thick] of TOES) {
    const [ux, uz] = [bx - ax, bz - az];
    const t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz));
    d = Math.max(d, thick * (1 - 0.86 * t ** 1.4) - Math.hypot(x - ax - ux * t, z - az - uz * t));
  }
  return d + 0.01 * rolls(x * 9, 4, z * 9);
}

/** How high it is at a place: flat inside, and never under the ground it lies on, which is drawn to within 3 cm; with a low rim pushed up round it, which thins out to nothing. */
function pressed(x: number, z: number): number {
  const d = inSole(x, z);
  if (d > 0) return mix(0.066, 0.03, ease(0, 0.06, d));
  const ragged = 0.13 + 0.06 * rolls(x * 4, 7, z * 4);
  return mix(0.066, 0.012, ease(0, ragged, -d)) + 0.012 * rolls(x * 11, 5, z * 11) * ease(0.12, 0, -d);
}

/**
 * The ground is another's, and there is no hole in it to look into. So a print is the ground as it is,
 * darkened where the foot bore down, the most under the edge, as a hollow's sides are, and a thin rim of
 * earth about it that the ground shows through. `side` -1 mirrors it, for a left foot.
 */
function footprint(side: 1 | -1): Drawn[] {
  const random = mulberry32(110 + side);
  const STEP = 0.028;
  const [WIDE, LONG] = [1.56, 2.26];
  const [nx, nz] = [Math.round(WIDE / STEP), Math.round(LONG / STEP)];
  const layer = (high: (x: number, z: number, d: number) => number, there: (x: number, z: number, d: number) => number, seed: number): BufferGeometry => {
    const points: number[] = [];
    const tones: number[] = [];
    const faces: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [x, z] = [(i / nx - 0.5) * WIDE - 0.06, (j / nz - 0.5) * LONG + 0.04];
      const d = inSole(x, z);
      points.push(side * x, high(x, z, d), z);
      tones.push(there(x, z, d));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const [b, c, e] = [a + 1, a + nx + 1, a + nx + 2];
      if (Math.max(tones[a]!, tones[b]!, tones[c]!, tones[e]!) < 0.05) continue;
      faces.push(...(side === 1 ? [a, c, b, b, c, e] : [a, b, c, b, e, c]));
    }
    return skin(points, faces, tones, seed);
  };
  const out: Drawn[] = [
    { surface: "printRim", geometry: layer((x, z) => pressed(x, z), (_x, _z, d) => ease(-0.15, -0.04, d) * ease(0.055, 0.015, d), 8) },
    { surface: "printShade", geometry: layer((x, z) => pressed(x, z) + 0.004, (_x, _z, d) => ease(-0.012, 0.014, d) * mix(1, 0.62, ease(0.03, 0.12, d)), 9) },
  ];
  // Twigs trodden in: one snapped across the tread, its two halves lifting from the break, and one broken off in the heel.
  const wood: readonly (readonly [from: V3, to: V3, r: number])[] = [
    [[-0.37, 0.07, -0.04], [-0.02, 0.012, 0.07], 0.017],
    [[0.03, 0.02, 0.1], [0.36, 0.15, 0.15], 0.016],
    [[0.12, 0.02, -0.53], [-0.24, 0.11, -0.72], 0.015],
  ];
  for (const [from, to, r] of wood) out.push({ surface: "deadwood", geometry: toned(rod([side * from[0], from[1], from[2]], [side * to[0], to[1], to[2]], r, r * 0.7, 6, r * 0.25), 0.8) });
  // What of its toes broke off in the ground: the tips of claws like roots, lying in their own marks.
  for (const i of side === 1 ? [0, 2] : [1]) {
    const [[ax, az], [bx, bz], thick] = TOES[i]!;
    const p = (t: number, y: number): V3 => [side * mix(ax, bx, t), y, mix(az, bz, t)];
    out.push({ surface: "deadwood", geometry: toned(bent([p(0.5, 0.012), p(0.75, 0.022), p(1.02, 0.006)], (t) => mix(thick * 0.3, 0.006, t), 6, 7), 0.55 + 0.1 * random()) });
  }
  return out;
}

const giantFootprint: MadeThing = {
  id: "giant-footprint",
  name: "Print of a huge right foot",
  category: "prop",
  settings: ["road", "forest", "yard", "water"],
  draw: () => footprint(1),
  // Flush with the ground, so that it stops nobody: it is trodden over like the ground it is in.
  body: [{ at: [0, -0.04, 0], size: [1.3, 0.08, 2] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a heel, an arch, a tread and four toes that run out thin like roots, 1.8 m long, darkened into whatever ground it lies on, with a low rim pushed up round it and a few snapped twigs trodden in.",
};
const giantFootprintLeft: MadeThing = { ...giantFootprint, id: "giant-footprint-left", name: "Print of a huge left foot", draw: () => footprint(-1) };

// ---- Posts in a yard. ----

/** Five in a row, 1.5 m apart, as they were set: how far off its place each is, its height, its thickness, and how it leans. */
const POSTS: readonly (readonly [x: number, z: number, high: number, r: number, leanX: number, leanZ: number])[] = [
  [-2.96, 0.05, 1.18, 0.062, 0.05, 0.03],
  [-1.57, -0.06, 1.34, 0.071, -0.03, 0.04],
  [0.05, 0.03, 1.06, 0.058, 0.02, -0.07],
  [1.44, -0.03, 1.27, 0.066, -0.06, -0.02],
  [3.06, 0.07, 1.13, 0.074, 0.03, 0.06],
];
function posts(): Drawn[] {
  const random = mulberry32(77);
  const [wood, ends]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  POSTS.forEach(([x, z, high, r, lx, lz], i) => {
    const at = (t: number): V3 => [x + lx * high * t + 0.012 * rolls(i, t * 2.4, 3), high * t, z + lz * high * t + 0.012 * rolls(i, t * 2.4, 8)];
    // Split and grey, thicker at its foot, and worn thin where halters have been tied.
    const thick = (t: number, a: number) => r * (1.1 - 0.16 * t) * (1 - 0.13 * Math.exp(-((((t - 0.8) * high) / 0.045) ** 2))) * (0.93 + 0.1 * ridged(a, t * high, 9, i + 3, 0.05));
    wood.push(stem([plus(at(0), [0, -0.3, 0]), at(0), at(0.35), at(0.7), at(1)], (t, a) => thick(Math.max(0, (t * (high + 0.3) - 0.3) / high), a), { sides: 16, steps: 22, seed: 50 + i, tone: (t, a) => mix(0.5, 1.05, ease(0.18, 0.5, t)) * (0.7 + 0.4 * ridged(a, t * high, 9, i + 3, 0.05)), end: "broken" }));
    // Its cut top, weathered, a little aslant.
    const top = at(1);
    ends.push(put(bent([[0, -0.03, 0], [0, 0.004, 0]], r * 0.9, 14, 1), top, [0.1 * (random() - 0.5), 0, 0.16 * (random() - 0.5)]));
  });
  return [{ surface: "barkGrey", geometry: merged(wood) }, { surface: "woodGrey", geometry: merged(ends) }];
}

const hitchingPosts: MadeThing = {
  id: "hitching-posts",
  name: "Five posts to tie horses to",
  category: "prop",
  settings: ["yard", "village", "road"],
  draw: posts,
  body: POSTS.map(([x, z, high, r, lx, lz]) => ({ at: [x + (lx * high) / 2, high / 2, z + (lz * high) / 2], size: [2.4 * r, high, 2.4 * r] })),
  references: [],
  changed: "",
  guessed: "All of it: five round posts dug in by hand before a smithy, no two of a height nor quite upright, grey and split, and worn round near the top.",
};

// ---- A fence of poles. ----

/** Nine panes of two rails, each rail's ends lying past the post on either side of it. */
export const FENCE = { panes: 9, pane: 23.6 / 9, rails: [0.42, 0.8] } as const;
function fence(panes: number, seed: number): Drawn[] {
  const random = mulberry32(seed);
  const wood: BufferGeometry[] = [];
  const from = (-panes * FENCE.pane) / 2;
  for (let i = 0; i <= panes; i++) {
    const x = from + i * FENCE.pane;
    const uneven = [0, 0.05, -0.04, 0.02, -0.06][i % 5]!;
    const high = 0.96 + 2 * uneven;
    const [lx, lz] = [0.09 * (random() - 0.5), 0.07 * (random() - 0.5)];
    // A thin trunk, sharpened with an axe at its top.
    wood.push(stem([[x, -0.25, 0], [x + 0.4 * lx, 0.3, 0.4 * lz], [x + lx, high, lz]], (t, a) => (0.056 - 0.012 * t) * (1 - 0.72 * ease(0.93, 1, t)) * (0.94 + 0.08 * ridged(a, t, 5, i)), { sides: 9, steps: 14, seed: 70 + i, tone: (t) => mix(0.6, 1.05, ease(0.2, 0.5, t)) }));
    if (i === panes) continue;
    FENCE.rails.forEach((y, j) => {
      const z = j ? 0.078 : -0.078;
      const [a, b] = [y - uneven / 2 + 0.05 * (random() - 0.5), y - uneven / 2 + 0.05 * (random() - 0.5)];
      const sag = 0.025 + 0.03 * random();
      const [thick, turned] = [0.036 + 0.008 * random(), random() < 0.5];
      wood.push(bent([[x - 0.17, a + 0.01, z], [x + FENCE.pane * 0.33, mix(a, b, 0.35) - sag, z * 1.15], [x + FENCE.pane * 0.7, mix(a, b, 0.7) - sag, z * 0.9], [x + FENCE.pane + 0.17, b, z]], (t) => thick * (turned ? 1 - 0.3 * t : 0.7 + 0.3 * t), 7, 10));
    });
  }
  return [{ surface: "barkGrey", geometry: merged(wood) }];
}

const poleFence: MadeThing = {
  id: "pole-fence",
  name: "Long fence of poles",
  category: "prop",
  settings: ["yard", "field", "road", "village"],
  draw: () => fence(FENCE.panes, 131),
  body: [{ at: [0, 0.49, 0], size: [FENCE.panes * FENCE.pane + 0.34, 0.98, 0.24] }],
  references: [],
  changed: "",
  guessed: "All of it: nine panes, each of two thin trunks tied to sharpened posts with their ends past them, on one side and on the other in turn, none quite level.",
};

/** The same for a yard: three panes, to be set end to end or to leave a gap. */
const shortFence: MadeThing = {
  ...poleFence,
  id: "pole-fence-short",
  name: "Short fence of poles",
  draw: () => fence(3, 57),
  body: [{ at: [0, 0.49, 0], size: [3 * FENCE.pane + 0.34, 0.98, 0.24] }],
  guessed: "All of it: three panes of the long fence of poles.",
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

/** Broad enough for something to lie on it and be seen from afar. */
const FLAT = { w: 1.02, h: 0.42, d: 0.84 };

/** A boulder split across: broken faces round it, and a top level enough for a book to lie on. */
function splitBoulder(): BufferGeometry {
  const g = boulder(0.56, [1, 0.86, 0.84], 5, 5);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i) + 0.08, at.getZ(i)];
    const top = FLAT.h + 0.006 * rolls(x * 5, 2, z * 5) - 0.12 * ease(0.27, 0.5, Math.hypot(x, z * 1.2));
    // What is deep in the ground nobody sees.
    at.setY(i, y > top - 0.04 ? top - 0.04 + 0.04 * Math.tanh((y - top + 0.04) / 0.04) : Math.max(-0.15, y));
  }
  g.computeVertexNormals();
  return g;
}

const flatStone: MadeThing = {
  id: "flat-stone",
  name: "Broad pale stone with a level top",
  category: "prop",
  settings: ["forest", "road", "yard", "water"],
  // Its sides pale, so that it is seen from afar, and its top greyer with the weather, so that what lies on it stands out.
  draw: () => [
    { surface: "granite", geometry: toned(splitBoulder(), (x, y, z) => (1.5 - 0.95 * ease(FLAT.h - 0.05, FLAT.h - 0.01, y)) * (0.8 + 0.2 * ease(0, 0.12, y)) * (1 + 0.1 * rolls(x * 4, y * 4 + 7, z * 4))) },
    { surface: "grass", geometry: grownIn(FLAT.w, FLAT.d, 33, 20) },
  ],
  body: [{ at: [0, FLAT.h / 2, 0], size: [FLAT.w * 0.9, FLAT.h, FLAT.d * 0.9] }],
  references: [],
  changed: "",
  guessed: "All of it: a field stone of the common kind, broken by ice and split level across its top, with no moss or lichen on it.",
};

export default [nightDevil, giantFootprint, giantFootprintLeft, hitchingPosts, poleFence, shortFence, stoneSeat, flatStone];
