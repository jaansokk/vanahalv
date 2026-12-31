// A fire that travellers make by a road for one night: a few loose stones round ash and embers, with
// what they found of dead wood pushed in from the sides. In the morning only the ash and the charred
// ends are left. The hearth of a house is in ./fire.ts, and its coals and flames are the same.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, PartPose } from "../contract";
import { ease, mix, plus, rolls, skin, toned } from "../growing";
import { ball, bent, merged, put, rod, sheet, type Drawn, type V2, type V3 } from "../kit";
import { above, coals, heaped, lick, smudge, stone } from "./fire";

const HIDDEN: PartPose = { hidden: true };

/** The stones, as they came to hand: where each lies, its size and its turn. The ring is open to one side, and one was kicked out of it. */
const STONES: readonly (readonly [turn: number, far: number, wide: number, high: number, deep: number])[] = [
  [0.35, 0.34, 0.19, 0.13, 0.15],
  [1.2, 0.33, 0.13, 0.1, 0.12],
  [1.95, 0.35, 0.21, 0.15, 0.16],
  [2.85, 0.32, 0.12, 0.09, 0.11],
  [3.6, 0.35, 0.17, 0.12, 0.15],
  [4.3, 0.34, 0.14, 0.11, 0.12],
  [5.15, 0.36, 0.2, 0.12, 0.15],
  [5.9, 0.5, 0.12, 0.08, 0.1],
];
/** The wood, from its outer end in to the middle: where from, how long, and how thick. */
const WOOD: readonly (readonly [turn: number, from: number, up: number, r: number])[] = [
  [0.8, 0.47, 0.05, 0.026],
  [1.65, 0.38, 0.05, 0.019],
  [2.4, 0.5, 0.055, 0.03],
  [3.3, 0.42, 0.05, 0.021],
  [4.75, 0.52, 0.05, 0.027],
  [5.6, 0.4, 0.05, 0.02],
];

/** The ground burnt black round it, darkest under the ash and gone at a ragged edge. */
function scorch(): Drawn {
  const [round, rows] = [40, 7];
  const [points, tones, faces]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < round; i++) {
    const a = (i / round) * Math.PI * 2;
    const far = (j / rows) * (0.56 + 0.1 * rolls(Math.cos(a) * 1.3, 4, Math.sin(a) * 1.3));
    points.push(Math.cos(a) * far, 0.012 - 0.006 * (j / rows), Math.sin(a) * far);
    tones.push(ease(1, 0.45, j / rows));
    if (j < rows) {
      const [q, r] = [j * round + i, j * round + ((i + 1) % round)];
      faces.push(q, r, q + round, r, r + round, q + round);
    }
  }
  return { surface: "scorched", geometry: skin(points, faces, tones, 5) };
}

function campfire(): Drawn[] {
  const random = mulberry32(52);
  const out: Drawn[] = [
    // The ground is burnt black about it, and the ash lies on that.
    scorch(),
    { surface: "ash", geometry: smudge(0.36, 0.03, 11) },
    { surface: "fieldstone", geometry: merged(STONES.map(([turn, far, w, h, d]) => put(stone(w, h, d, random), [Math.cos(turn) * far, h * 0.36, Math.sin(turn) * far], [(random() - 0.5) * 0.3, -turn + Math.PI / 2 + (random() - 0.5) * 0.7, (random() - 0.5) * 0.3]))) },
  ];
  // Cold, the burnt ends of the wood lie in the ash as they were, with nothing left between them.
  const ends = WOOD.map(([turn, from, , r]) => {
    const at = (k: number, y: number): V3 => [Math.cos(turn) * k, y, Math.sin(turn) * k];
    return rod(at(from * 0.92, r * 1.1), at(from * 0.92 - 0.16 - 0.08 * random(), 0.03), r, r * 0.55, 7, 0.006);
  });
  out.push({ surface: "woodCharred", part: "ends", geometry: merged([...ends, ...heaped(9, 0.17, 0.012, 0.035, 8, () => 0.018).map((c) => put(ball(c.size * 0.5, [1.2, 0.7, 1], 0.3, 1), c.at, c.turn))]) });
  // One stick laid across the stones.
  out.push({ surface: "woodGrey", part: "stick", geometry: merged([bent([[-0.44, 0.1, 0.16], [-0.14, 0.125, 0.09], [0.14, 0.13, 0.05], [0.46, 0.11, -0.02]], (t) => 0.02 - 0.007 * t, 7, 16), bent([[0.12, 0.13, 0.05], [0.2, 0.16, 0.1], [0.27, 0.175, 0.16]], (t) => 0.01 - 0.005 * t, 5, 6)]) });
  // Lit, the ends lean on each other over the embers and burn where they meet.
  const [green, burnt]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  for (const [i, [turn, from, up, r]] of WOOD.entries()) {
    const foot: V3 = [Math.cos(turn) * from, up, Math.sin(turn) * from];
    const top: V3 = [Math.cos(turn) * -0.05 + 0.02 * Math.cos(i * 2), 0.2 + 0.05 * (i % 3), Math.sin(turn) * -0.05 + 0.02 * Math.sin(i * 2)];
    const at = (t: number): V3 => plus(plus(foot, plus(top, foot, -1), t), [rolls(i, t * 3, 1) * 0.02, rolls(i, t * 3, 7) * 0.012, 0]);
    green.push(bent([at(0), at(0.28), at(0.52)], () => r, 7, 6));
    burnt.push(bent([at(0.5), at(0.75), at(1)], (t) => r * mix(0.98, 0.55, t), 7, 6));
  }
  out.push({ surface: "deadwood", part: "wood", geometry: merged(green) }, { surface: "woodCharred", part: "wood", geometry: merged(burnt) });
  const mound = (x: number, z: number) => 0.02 + 0.03 * Math.max(0, 1 - Math.hypot(x, z) / 0.22);
  for (const d of coals(heaped(44, 0.21, 0.035, 0.05, 23, mound), () => [put(ball(0.19, [1, 0.24, 0.92], 0.2, 3), [0, 0.035, 0])], 24, "wood")) if (d.part !== "dull") out.push(d);
  const licks: readonly (readonly [at: V3, high: number, wide: number, lean: V2, seed: number])[] = [
    [[0, 0.1, 0], 0.55, 0.18, [0.04, 0], 61], [[-0.1, 0.09, 0.05], 0.37, 0.14, [-0.03, 0.02], 62], [[0.11, 0.09, 0.03], 0.42, 0.14, [0.02, -0.02], 63],
    [[0.03, 0.09, -0.1], 0.35, 0.14, [0.05, 0], 64], [[-0.15, 0.07, -0.06], 0.22, 0.09, [0, 0], 65], [[0.17, 0.07, 0.1], 0.19, 0.085, [0.02, 0], 66], [[-0.03, 0.07, 0.15], 0.24, 0.1, [0.02, 0.01], 67],
  ];
  for (const [at, high, wide, lean, seed] of licks) out.push(...lick(at, high, wide, lean, seed));
  return out.map((d) => above(d, -0.02));
}

// A smaller one with no stones, on ground that it thawed bare in the snow, among a tree's roots.

/** How far the bare ground goes, about, and how high the snow stands round it. */
const THAWED = { r: 0.5, high: 0.07 } as const;
/** Where the shovel goes in, from the side that is turned to both cameras: its direction, and how far from the middle the hole is. */
const SCOOP = { at: Math.PI * 0.36, far: 0.13, r: 0.12 } as const;
const SCOOPED: V2 = [Math.cos(SCOOP.at) * SCOOP.far, Math.sin(SCOOP.at) * SCOOP.far];
/** How far out the snow's edge is at an angle: melted back unevenly. */
const edge = (a: number): number => THAWED.r * (0.9 + 0.3 * rolls(Math.cos(a) * 1.5, 6, Math.sin(a) * 1.5));
/** A round patch, its height at a share `v` of the way out at an angle. */
const round = (rows: number, far: (a: number) => number, high: (v: number, a: number) => number, sides = 30): BufferGeometry => sheet(sides, rows, (u, v) => {
  const a = -u * Math.PI * 2;
  return [Math.cos(a) * far(a) * v, high(v, a), Math.sin(a) * far(a) * v];
});

function travellerFire(): Drawn[] {
  const out: Drawn[] = [
    { surface: "earthDark", geometry: toned(round(5, (a) => edge(a) * 1.08, (v, a) => 0.016 + 0.01 * rolls(Math.cos(a) * v * 4, 2, Math.sin(a) * v * 4)), 1.1) },
    // The snow round it, melted to a rounded lip, and level with the ground's own a little further out.
    { surface: "snowField", geometry: sheet(34, 6, (u, v) => {
      const a = -u * Math.PI * 2;
      const far = edge(a) + 0.26 * v;
      const high = THAWED.high * (0.75 + 0.5 * rolls(Math.cos(a) * 2, 9, Math.sin(a) * 2));
      return [Math.cos(a) * far, 0.012 + high * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.06)) ** 0.7 - 0.07 * v ** 3, Math.sin(a) * far];
    }) },
    { surface: "soot", geometry: smudge(0.36, 0.022, 14) },
    { surface: "ash", geometry: smudge(0.27, 0.036, 15) },
    // Out, snow has fallen on the ash since, and only the ends of the wood stand out of it.
    { surface: "snowField", part: "snow", geometry: round(6, (a) => edge(a) * 1.16, (v, a) => 0.082 - 0.062 * v ** 5 + 0.014 * rolls(Math.cos(a) * v * 5, 3, Math.sin(a) * v * 5)) },
  ];
  const random = mulberry32(73);
  const wood: readonly (readonly [turn: number, from: number, r: number])[] = [[0.1, 0.36, 0.02], [2.5, 0.38, 0.024], [3.7, 0.33, 0.018], [4.9, 0.37, 0.022]];
  const [green, burnt, ends]: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [[], [], []];
  for (const [i, [turn, from, r]] of wood.entries()) {
    const at = (k: number, y: number): V3 => [Math.cos(turn) * k, y, Math.sin(turn) * k];
    const [foot, top] = [at(from, 0.045), at(-0.03, 0.15 + 0.03 * (i % 2))];
    const on = (t: number): V3 => plus(plus(foot, plus(top, foot, -1), t), [rolls(i, t * 3, 5) * 0.015, rolls(i, t * 3, 8) * 0.01, 0]);
    green.push(bent([on(0), on(0.25), on(0.46)], () => r, 6, 4));
    burnt.push(bent([on(0.44), on(0.7), on(1)], (t) => r * mix(0.98, 0.55, t), 6, 4));
    ends.push(rod(at(from * 0.95, 0.105 + 0.02 * random()), at(from * 0.3, 0.05), r * 1.1, r * 0.7, 6, 0.006));
  }
  out.push({ surface: "deadwood", part: "wood", geometry: merged(green) }, { surface: "woodCharred", part: "wood", geometry: merged(burnt) }, { surface: "woodCharred", part: "ends", geometry: merged(ends) });

  // The coals, and by themselves those that a shovel takes, with the bare black hole they leave.
  const mound = (x: number, z: number) => 0.03 + 0.025 * Math.max(0, 1 - Math.hypot(x, z) / 0.2);
  const lying = heaped(42, 0.2, 0.03, 0.052, 29, mound);
  const taken = (c: (typeof lying)[number]) => Math.hypot(c.at[0] - SCOOPED[0], c.at[2] - SCOOPED[1]) < SCOOP.r;
  const hot = (some: typeof lying, bed: BufferGeometry, seed: number, part: string) => coals(some, () => [bed], seed, part).filter((d) => d.part !== "dull").map((d): Drawn => ({ ...d, part }));
  out.push(...hot(lying.filter((c) => !taken(c)), put(ball(0.15, [1, 0.3, 0.8], 0.2, 2), [-0.05, 0.04, -0.06]), 30, "hot"));
  out.push(...hot(lying.filter(taken), put(ball(0.1, [1, 0.35, 1], 0.2, 2), [SCOOPED[0], 0.04, SCOOPED[1]]), 31, "scoop"));
  out.push({ surface: "soot", part: "hole", geometry: put(ball(SCOOP.r * 0.92, [1.15, 0.12, 0.9], 0.2, 2), [SCOOPED[0] * 1.15, 0.036, SCOOPED[1] * 1.15], [0, -SCOOP.at, 0]) });
  for (const [at, high, wide, lean, seed] of [
    [[-0.03, 0.07, -0.03], 0.52, 0.18, [0.03, 0], 81], [[-0.1, 0.06, 0.02], 0.34, 0.13, [-0.02, 0.01], 82], [[0.05, 0.06, -0.07], 0.38, 0.13, [0.03, 0], 83], [[-0.05, 0.05, -0.12], 0.2, 0.09, [0, -0.01], 84],
  ] as const) out.push(...lick([...at], high, wide, [...lean], seed));
  for (const [at, high, wide, lean, seed] of [[[0.08, 0.06, 0.07], 0.34, 0.13, [0.02, 0.01], 85], [[0.0, 0.055, 0.13], 0.18, 0.085, [0.01, 0.02], 86]] as const) out.push(...lick([...at], high, wide, [...lean], seed).map((d): Drawn => ({ ...d, part: "front" })));

  // Banked: the ash drawn over all of it, and red still showing along one crack.
  const heap = (x: number, z: number) => 0.1 * Math.max(0, 1 - (Math.hypot(x, z) / 0.27) ** 2) + 0.016 * rolls(x * 14, 5, z * 14);
  out.push({ surface: "ash", part: "bank", geometry: toned(round(9, (a) => 0.27 * (0.9 + 0.25 * rolls(Math.cos(a) * 2, 7, Math.sin(a) * 2)), (v, a) => 0.02 + heap(Math.cos(a) * 0.27 * v, Math.sin(a) * 0.27 * v)), 1.35) });
  const crack = (t: number): V2 => [mix(-0.17, 0.19, t), 0.1 + 0.035 * Math.sin(t * 7) - 0.05 * t];
  out.push({ surface: "ember", part: "bank", geometry: sheet(16, 1, (u, v) => {
    const [x, z] = crack(u);
    const w = 0.024 * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) ** 0.6 * (0.8 + 0.5 * rolls(u * 9, 1, 2));
    return [x, 0.034 + heap(x, z), z + (0.5 - v) * -2 * w];
  }) });
  return out.map((d) => above(d, -0.02));
}

const things: MadeThing[] = [
  {
    id: "campfire",
    name: "Fire by the road",
    category: "prop",
    settings: ["road", "forest", "field"],
    draw: campfire,
    states: {
      cold: { label: "Cold", parts: { stick: HIDDEN, wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      stick: { label: "A stick laid across", parts: { wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      lit: { label: "Lit", seconds: 1.2, parts: { ends: HIDDEN, stick: HIDDEN } },
    },
    flickers: ["flames"],
    // Higher than its stones, so that nobody walks through it.
    body: [{ at: [0, 0.13, 0], size: [0.78, 0.26, 0.74] }],
    references: [],
    changed: "",
    guessed: "All of it is a design: a night's fire on bare ground, 0.7 m across, with eight loose stones that don't meet, its wood pushed in from the sides, and the ground burnt black round its ash. Its coals and its flames are those of the open hearth.",
  },
  {
    id: "traveller-fire",
    name: "Small fire among a tree's roots, in snow",
    category: "prop",
    settings: ["road", "forest"],
    draw: travellerFire,
    states: {
      out: { label: "Out, under snow", parts: { wood: HIDDEN, hot: HIDDEN, scoop: HIDDEN, hole: HIDDEN, flames: HIDDEN, front: HIDDEN, bank: HIDDEN } },
      burning: { label: "Burning", seconds: 1.2, parts: { snow: { hidden: true, at: [0, -0.07, 0] }, ends: HIDDEN, hole: HIDDEN, bank: HIDDEN } },
      scooped: { label: "A shovelful taken out of it", seconds: 0.4, parts: { snow: HIDDEN, ends: HIDDEN, scoop: HIDDEN, front: { hidden: true, scale: [0.6, 0.1, 0.6] }, flames: { scale: [0.9, 0.66, 0.9] }, bank: HIDDEN } },
      banked: { label: "Ash drawn over it", seconds: 1, parts: { snow: HIDDEN, wood: HIDDEN, hot: HIDDEN, scoop: HIDDEN, hole: HIDDEN, front: HIDDEN, flames: { hidden: true, scale: [0.6, 0.05, 0.6] } } },
    },
    flickers: ["flames", "front"],
    // Low enough to walk over, but for the fire itself while it burns.
    body: [
      { at: [0, 0.025, 0], size: [1.4, 0.05, 1.4] },
      { at: [0, 0.13, 0], size: [0.7, 0.26, 0.7], in: ["burning", "scooped"] },
    ],
    references: [],
    changed: "",
    guessed: "All of it is a design: a fire made for one night without stones, half a metre across, the snow melted back from it. Its coals and its flames are those of the open hearth.",
  },
];

export default things;
