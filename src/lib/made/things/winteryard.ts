// A farmyard in winter, round the houses: the block that wood is split on, half brushed clear of its
// snow, firewood stacked under an eave with snow blown on its outer ends, and two bare old apple trees.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, Reference } from "../contract";
import { along, branch, ease, every, grown, mix, ridged, rolls, snowOn, sprout, stem, strewn, toned, wooden } from "../growing";
import { ball, hewn, merged, put, sheet, type Drawn, type V3 } from "../kit";
import { chips } from "./felled";
import { rootsOf, trunk, type Root } from "./trees";
import { stack } from "./woodyard";

const TURN = Math.PI * 2;
const muis = (title: string, maker: string, year: string, collection: string, id: number, licence: string, took: string): Reference => ({ title, maker, year, collection, url: `https://www.muis.ee/museaalview/${id}`, licence, took });

// ---- The chopping block. ----

const BLOCK = { r: 0.23, high: 0.5 } as const;

function choppingBlock(): Drawn[] {
  const { r, high } = BLOCK;
  const out = (t: number, a: number) => r * (1.02 + 0.12 * (1 - t) ** 3 + 0.05 * rolls(Math.cos(a) * 1.5, 7, Math.sin(a) * 1.5));
  const bark = (t: number, a: number) => ridged(a, t * high * 2, 12, 9);
  // Hacked hollow in the middle, where the axe comes down, and ragged at its edge.
  const top = (x: number, z: number) => high - 0.03 * Math.max(0, 1 - Math.hypot(x, z) / (r * 0.8)) + 0.009 * rolls(x * 22, 4, z * 22);
  const wood = sheet(26, 7, (u, v) => {
    const a = -u * TURN;
    const k = out(1, a) * 0.98 * (1 - v * 0.9995);
    const [x, z] = [Math.cos(a) * k, Math.sin(a) * k];
    return [x, top(x, z) - (v === 0 ? 0.025 : 0), z];
  }, { flip: true });
  // The cuts, most of them one way, as whoever splits wood stands on one side of it.
  const random = mulberry32(37);
  const cuts = Array.from({ length: 9 }, (_, i) => {
    const [x, z] = [(random() - 0.5) * 0.22, 0.02 + (random() - 0.4) * 0.2];
    return put(hewn(0.09 + 0.08 * random(), 0.012, 0.012, 0.002, 0.002), [x, top(x, z) + 0.001, z], [0, 0.5 + (i % 4 === 3 ? 1.1 : 0) + (random() - 0.5) * 0.5, 0]);
  });
  // The snow that nobody brushed off lies on the half turned away from the cameras.
  const kept = (x: number, z: number) => ease(-0.02, 0.07, -0.7 * x - 0.72 * z + 0.035 * rolls(x * 9, 2, z * 9)) * ease(r * 1.01, r * 0.7, Math.hypot(x, z));
  const cap = strewn(every(-0.25, 0.25, 0.036), every(-0.25, 0.25, 0.036), (x, z) => high - 0.022 + 0.085 * kept(x, z), () => 1, 12, (x, z) => kept(x, z) > 0.03);
  const skirt = strewn(every(-0.7, 0.7, 0.1), every(-0.7, 0.7, 0.1), (x, z) => 0.11 * ease(0.62 + 0.08 * rolls(x * 2.4, 5, z * 2.4), 0.2, Math.hypot(x, z)) - 0.014, (x, z) => 0.97 + 0.05 * rolls(x * 3, 1, z * 3), 9);
  return [
    { surface: "bark", geometry: stem([[0, -0.1, 0], [0, high * 0.5, 0], [0, high - 0.012, 0]], (t, a) => out(t, a) * (0.93 + 0.1 * bark(t, a)), { sides: 28, steps: 8, seed: 9, tone: (t, a) => 0.42 + 0.7 * bark(t, a), end: "broken" }) },
    { surface: "woodPale", geometry: merged([toned(wood, (x, _y, z) => 0.74 + 0.16 * rolls(x * 16, 2, z * 16)), toned(put(chips(22, [0.16, 0.2], 0.5, random), [0, 0.012, 0]), 1.1)]) },
    { surface: "woodDark", geometry: merged(cuts) },
    { surface: "snow", geometry: cap },
    { surface: "snow", geometry: skirt },
  ];
}

// ---- Firewood under an eave. ----

const PILE = { wide: 2.4, high: 1.12, deep: 0.42 } as const;
/** How high it is stacked along its length: lower at its ends, and where wood was taken last. */
const stacked = (x: number) => PILE.high - 0.05 * Math.abs(Math.sin(x * 2.7)) - 0.2 * ease(0.85, 1.2, Math.abs(x)) - 0.22 * Math.exp(-(((x - 0.45) / 0.22) ** 2));

function woodpile(): Drawn[] {
  const half = PILE.wide / 2;
  const random = mulberry32(91);
  // What the wind blew in under the eave: on top of its outer ends, thinner towards the middle, and on the ends that stick out there.
  const blown = (x: number) => ease(0.35, 1.05, Math.abs(x + 0.05));
  const top = ([[-1.06, 0.2, 0.08], [-0.84, 0.24, 0.085], [-0.58, 0.18, 0.055], [0.76, 0.17, 0.055], [0.94, 0.22, 0.085], [1.09, 0.17, 0.08]] as const).map(([x, wide, high], i) => put(ball(1, [wide, high, 0.24], 0.1, 2), [x, stacked(x) - 0.03, -0.2], [0, 0.2 * rolls(i, 3, 1), (x > 0 ? -1 : 1) * 0.12]));
  const ledges: BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = side * (half - 0.09 - 0.5 * random() ** 1.6);
    const y = 0.2 + (stacked(x) - 0.3) * random();
    ledges.push(put(ball(1, [0.04 + 0.05 * random(), 0.026, 0.034], 0.2, 1), [x, y, 0.018]));
  }
  const foot = strewn(every(-half - 0.4, half + 0.4, 0.13), every(-0.15, 0.55, 0.1), (x, z) => 0.15 * ease(0.48, -0.02, z + 0.08 * rolls(x * 2, 6, 1)) * ease(half + 0.4, half - 0.1, Math.abs(x)) * (0.6 + 0.6 * blown(x)) - 0.014, () => 0.98, 15);
  return [
    ...stack(-half, half, stacked, PILE.deep),
    { surface: "snow", geometry: merged([...top, ...ledges, foot]) },
    // A stake at each end holds it.
    ...([-1, 1] as const).map((s): Drawn => ({ surface: "bark", geometry: stem([[s * (half + 0.05), -0.1, -0.12], [s * (half + 0.08), 1.02, -0.1]], (t) => 0.036 - 0.008 * t, { sides: 7, steps: 3, seed: s + 3, end: "broken" }) })),
    ...([-1, 1] as const).map((s): Drawn => ({ surface: "snow", geometry: put(ball(1, [0.045, 0.04, 0.045], 0.15, 1), [s * (half + 0.08), 1.03, -0.1]) })),
  ];
}

// ---- Two apple trees. ----

interface Shape {
  line: V3[];
  roots: readonly Root[];
  /** How thick the trunk is at its foot and its top. */
  thick: readonly [number, number];
  /** The limbs: how far up the trunk each leaves it, which way, how steeply, and how long it is. */
  limbs: readonly (readonly [t: number, turn: number, up: number, long: number])[];
  /** A limb that broke off, and left this much of itself. */
  stub: readonly V3[];
  seed: number;
}

function wintry({ line, roots, thick: [r0, r1], limbs, stub, seed }: Shape): Drawn[] {
  const random = mulberry32(seed);
  const middle = branch(line, r0, r1);
  const main = limbs.map(([t, turn, up, long]) => branch(grown(along(middle, t).p, [Math.cos(turn), up, Math.sin(turn)], long, random, { crook: 0.4, lift: 0.05, sag: 0.16, steps: 6 }), 0.085, 0.022, 1, mix(r0, r1, t)));
  const arms = main.flatMap((b) => sprout(b, random, { count: 5, from: 0.3, angle: [0.6, 1.2], long: 0.55, thick: 0.55, tip: 0.009, crook: 0.4, lift: 0.25, steps: 4, up: 0.8 }));
  // Straight young shoots stand up all along the old limbs, which is what tells an apple tree without its leaves.
  const shoots = [...main, ...arms].flatMap((b, i) => Array.from({ length: i < main.length ? 5 : 2 }, (_, j) => {
    const { p } = along(b, 0.4 + 0.58 * ((j + random()) / (i < main.length ? 5 : 2)));
    return branch(grown(p, [(random() - 0.5) * 0.5, 1, (random() - 0.5) * 0.5], 0.3 + 0.4 * random(), random, { crook: 0.12, lift: 0.1, steps: 2 }), 0.011, 0.005, 3);
  }));
  const broken = branch([...stub], 0.06, 0.045, 1, r0, true);
  const snow = [...main.map((b, i) => snowOn(b, 0.055, i + seed, 0.12, 0.96)), ...arms.map((b, i) => snowOn(b, 0.035, i + seed + 20, 0.1, 0.9)), snowOn(broken, 0.05, 3, 0.3, 1)].filter((g) => g !== null);
  // Snow in the fork, and drifted round its foot.
  const fork = put(ball(1, [r1 * 1.3, 0.05, r1 * 1.3], 0.2, 1), [line.at(-1)![0], line.at(-1)![1] + 0.02, line.at(-1)![2]]);
  const drift = strewn(every(-0.9, 0.9, 0.15), every(-0.9, 0.9, 0.15), (x, z) => 0.13 * ease(0.8 + 0.1 * rolls(x * 2, seed, z * 2), 0.2, Math.hypot(x, z)) - 0.014, () => 0.98, seed);
  return [
    { surface: "barkGrey", geometry: merged([
      trunk(line, (t) => mix(r0, r1, t), line.at(-1)![1], roots, { sides: 26, steps: 12, ridges: 9, deep: 0.1, seed: seed % 9, spread: 0.55, high: 0.14 }),
      ...rootsOf([0, 0, 0], roots, random, 0.1).map((r, i) => wooden(r, i + 31, 5, 4)),
      ...main.map((b, i) => wooden(b, i + 11, 7, 10)),
      wooden(broken, 7, 7, 3),
      ...arms.map((b, i) => wooden(b, i + 40, 4, 4)),
      ...shoots.map((b, i) => wooden(b, i + 90, 3, 1)),
    ]) },
    { surface: "snow", geometry: merged([...snow, fork, drift]) },
  ];
}

const WIDE: Shape = {
  line: [[0, -0.15, 0], [0.09, 0.35, 0.02], [0.05, 0.75, 0.07], [0.19, 1.15, 0.05]],
  roots: [[0.5, 0.55, 0.05], [2.6, 0.6, 0.055], [4.4, 0.5, 0.05]],
  thick: [0.17, 0.12],
  limbs: [[0.72, 2.9, 0.5, 1.75], [0.84, 0.35, 0.55, 1.6], [0.9, 1.6, 0.7, 1.35], [0.97, 4.5, 0.8, 1.4], [0.99, 5.6, 1.3, 1.5]],
  stub: [[0.06, 0.62, 0.05], [-0.1, 0.82, 0.18], [-0.16, 0.95, 0.24]],
  seed: 2719,
};
const BENT: Shape = {
  line: [[0, -0.15, 0], [-0.1, 0.4, 0.04], [-0.32, 0.85, 0.02], [-0.42, 1.35, 0.08], [-0.34, 1.7, 0.06]],
  roots: [[0.1, 0.6, 0.06], [1.9, 0.5, 0.05], [3.9, 0.45, 0.045]],
  thick: [0.155, 0.095],
  limbs: [[0.62, 3.3, 0.25, 1.35], [0.8, 0.2, 0.5, 1.7], [0.93, 2.3, 0.75, 1.15], [0.98, 5.1, 1.1, 1.3]],
  stub: [[-0.3, 0.8, 0.02], [-0.12, 1.0, 0.14], [-0.04, 1.12, 0.18]],
  seed: 3141,
};

const ORCHARD: Reference = { title: "File:Orchard - Flickr - ms.Tea.jpg", maker: "tracy ducasse from Massachusetts, usa", year: "2005", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg", licence: "CC BY 2.0", took: "Crooked limbs that arch over, with a line of snow along the top of each, and straight shoots standing up all along them" };
const wintryTree = (id: string, name: string, shape: Shape, at: V3): MadeThing => ({
  id,
  name,
  category: "foliage",
  settings: ["yard", "village", "field"],
  draw: () => wintry(shape),
  body: [{ at, size: [0.4, at[1] * 2, 0.36] }],
  references: [ORCHARD],
  changed: "Smaller, about 3 m high, with fewer and thicker twigs, so that they show from far off.",
  guessed: "Its lean and where its limbs are.",
});

export default [
  {
    id: "chopping-block",
    name: "Chopping block, half brushed clear of snow",
    category: "foliage",
    settings: ["yard", "village", "forest"],
    draw: choppingBlock,
    body: [{ at: [0, BLOCK.high / 2, 0], size: [0.44, BLOCK.high, 0.44] }],
    references: [
      muis("raiepakk (MTM _ 1 E 1)", "maker not stated", "1880–1967", "Mahtra Talurahvamuuseum", 450240, "none stated", "Its top, hacked hollow and frayed along the edge"),
      muis("raiepakk (HKM _ 6250:3)", "maker not stated", "used about 1970–1980", "Hiiumaa Muuseumid", 3017410, "none stated", "A plain length of a trunk in its bark, standing on its end"),
    ],
    changed: "Larger, for splitting firewood on: 0.5 m high and nearly as wide.",
    guessed: "The snow on it.",
  },
  {
    id: "woodpile-snow",
    name: "Firewood stacked under an eave, in snow",
    category: "foliage",
    settings: ["yard", "village"],
    draw: woodpile,
    body: [{ at: [0, PILE.high / 2, -PILE.deep / 2], size: [PILE.wide + 0.1, PILE.high, PILE.deep] }],
    references: [muis("Puuriit talvel (ERM Fk 2991:16)", "Karl Ander Adami", "2013", "Eesti Rahva Muuseum", 2880046, "CC BY-NC 4.0", "By eye only: split wood with its ends out under an eave, and snow only on the outer pieces")],
    changed: "Shorter and lower, with a stake at each end.",
    guessed: "How far in the snow is blown.",
  },
  wintryTree("apple-tree-winter", "Old apple tree in winter, wide", WIDE, [0.06, 0.6, 0.03]),
  wintryTree("apple-tree-winter-bent", "Old apple tree in winter, bent over", BENT, [-0.14, 0.6, 0.03]),
] satisfies MadeThing[];
