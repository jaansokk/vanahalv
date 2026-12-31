// Winter: snow on the ground and drifted against a wall, a spruce and a birch under snow and
// frost, and the old ash (./trees.ts), over a lane and beside one, with snow lying on it.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, Reference } from "../contract";
import { rod, type Drawn, type V3 } from "../kit";
import { bough, branch, cross, ease, every, grown, Leaves, mix, plus, rolls, skin, stem, strewn, toned, unit, wooden, type Random } from "../growing";
import { ash, ASH_BODY, ASH_REFERENCES, ASH_STATES, ashByLane } from "./trees";

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;
const COMMONS = "Wikimedia Commons";

const haanja: Reference = { title: "File:Haanja looduspark 2014 11 02.jpg", maker: "Vaido Otsar", year: "2014", collection: COMMONS, url: commons("Haanja_looduspark_2014_11_02.jpg"), licence: "CC BY-SA 4.0", took: "" };
const madara: Reference = { title: "File:Lumine Mädara mets.jpg", maker: "Karl Adami", year: "2016", collection: COMMONS, url: commons("Lumine_M%C3%A4dara_mets.jpg"), licence: "CC BY-SA 4.0", took: "" };
const saaremaa: Reference = { title: "File:Saaremaa mets.JPG", maker: "Karin Tein", year: "2010", collection: COMMONS, url: commons("Saaremaa_mets.JPG"), licence: "CC BY-SA 3.0", took: "" };

const orchard: Reference = { title: "File:Orchard - Flickr - ms.Tea.jpg", maker: "tracy ducasse from Massachusetts, usa", year: "2005", collection: COMMONS, url: commons("Orchard_-_Flickr_-_ms.Tea.jpg"), licence: "CC BY 2.0", took: "How snow lies along the top of bare branches and leaves their undersides dark" };

// ---- The ash in snow. ----

const FOOT: V3 = [0, 0, -1.65];
const ashSnow: MadeThing = {
  id: "old-ash-snow",
  name: "Old crooked ash over a lane, in snow",
  category: "foliage",
  settings: ["road", "forest", "yard"],
  draw: () => [
    ...ash(true),
    {
      surface: "snowField",
      // Drifted round its foot: thick against the trunk, thin by the lane, and scooped out in the hollow between the two roots at the back.
      geometry: strewn(every(-2.6, 2.6, 0.1), every(-3.9, -0.4, 0.1), (x, z) => {
        const [dx, dz] = [x - FOOT[0], z - FOOT[2]];
        const d = Math.hypot(dx, dz);
        const wide = dz > 0 ? 0.95 : 1.9;
        const hollow = Math.exp(-(dx ** 2 / 0.16 + (dz + 1.05) ** 2 / 0.2));
        return 0.2 * ease(wide + 0.25, 0.35, d + 0.3 * rolls(x * 1.6, 3, z * 1.6)) * (1 - 0.8 * hollow) - 0.02 + 0.012 * rolls(x * 5, 9, z * 5);
      }, (x, z) => 0.96 + 0.06 * rolls(x * 2, 1, z * 2), 71),
    },
  ],
  states: ASH_STATES,
  body: ASH_BODY,
  references: [...ASH_REFERENCES, orchard],
  changed: "Bent over much further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.",
  guessed: "Its lean, its two forks, its roots and their hollows. The rail and the stones that hold its foot.",
};

/** The middle of the hollow between its two great roots, where a fire keeps the snow away. */
const HOLLOW = { x: -2, z: -1.2 } as const;
const ashByLaneSnow: MadeThing = {
  id: "ash-by-the-lane-snow",
  name: "Old crooked ash beside a lane, in snow, with a hollow for a fire between its roots",
  category: "foliage",
  settings: ["road", "forest", "yard"],
  draw: () => [
    ...ashByLane(),
    {
      surface: "snowField",
      // Drifted against its back and the far side of its great root, thin before it, and none in the hollow.
      geometry: strewn(every(-3.9, 2.4, 0.12), every(-3.9, -0.7, 0.11), (x, z) => {
        const near = Math.hypot(Math.max(0, Math.abs(x + 0.9) - 0.9), z + 2.75);
        const behind = 0.3 * ease(1.3, 0.2, near + 0.3 * rolls(x * 1.6, 3, z * 1.6)) * ease(-2.5, -2.85, z);
        const before = 0.09 * ease(1.05, 0.5, Math.hypot(x - 0.1, z + 1.7) + 0.2 * rolls(x * 2.1, 5, z * 2.1));
        const thawed = ease(1.02, 0.7, Math.hypot(x - HOLLOW.x, (z - HOLLOW.z) * 1.15) + 0.12 * rolls(x * 2.7, 8, z * 2.7));
        return Math.max(behind, before) * (1 - thawed) - 0.02 - 0.03 * thawed + 0.012 * rolls(x * 5, 9, z * 5);
      }, (x, z) => 0.96 + 0.06 * rolls(x * 2, 1, z * 2), 73),
    },
  ],
  body: [
    { at: [-0.05, 1.1, -1.78], size: [1.05, 2.2, 1.0] },
    { at: [0.0, 2.9, -1.1], size: [0.8, 0.9, 0.8] },
    // The great root behind the hollow, and the short one that ends beside it.
    { at: [-1.1, 0.19, -2.42], size: [1.1, 0.38, 0.3] },
    { at: [-2.3, 0.12, -2.55], size: [1.1, 0.24, 0.26] },
    { at: [-0.95, 0.1, -1.42], size: [0.8, 0.2, 0.26] },
  ],
  references: [...ASH_REFERENCES, orchard],
  changed: "Bent over further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.",
  guessed: "Its lean, its forks and its roots, with the hollow between two of them.",
};

// ---- A spruce bent under its snow, and a birch white with frost. ----

/** A pad of snow along a spruce bough, hanging over both sides of it and heaviest towards its end. */
function pad(spine: readonly V3[], wide: number, deep: number, random: Random, points: number[], faces: number[], tones: number[]): void {
  // Across it: the two edges low, the back of it high, and its underside, where the needles are.
  const ring = [[-1, -0.5], [-0.62, 0.72], [0.5, 0.85], [1, -0.45], [0, -0.12]] as const;
  const steps = 5;
  const first = tones.length;
  for (let i = 0; i <= steps; i++) {
    const t = 0.1 + (0.95 * i) / steps;
    const k = Math.min(5, Math.floor(t * 6));
    const [a, b] = [spine[k]!, spine[k + 1]!];
    const p = plus(a, plus(b, a, -1), t * 6 - k);
    const way = unit(plus(b, a, -1));
    const side = unit(cross(way, [0, 1, 0]));
    const up = cross(side, way);
    const swell = Math.sin(Math.PI * (0.1 + 0.84 * (i / steps) ** 1.25));
    const w = wide * swell * (0.7 + 0.6 * random());
    const h = deep * swell * (0.65 + 0.7 * random());
    for (const [x, y] of ring) {
      const q = plus(plus(p, side, x * w), up, y > 0 ? y * h : y * w * 0.62);
      points.push(...q);
      tones.push(y > 0 ? 1.04 : y > -0.2 ? 0.55 : 0.84);
    }
  }
  const n = ring.length;
  for (let i = 0; i < steps; i++) for (let j = 0; j < n; j++) {
    const [q, r] = [first + i * n + j, first + i * n + ((j + 1) % n)];
    faces.push(q, r, q + n, r, r + n, q + n);
  }
  // Its two ends.
  const e = first + steps * n;
  faces.push(e, e + 1, e + 2, e, e + 2, e + 3, e, e + 3, e + 4, first, first + 2, first + 1, first, first + 3, first + 2, first, first + 4, first + 3);
}

function drawSpruce(): Drawn[] {
  const random = mulberry32(977);
  const HIGH = 6;
  const needles = new Leaves();
  const points: number[] = [];
  const faces: number[] = [];
  const tones: number[] = [];
  const whorls = 13;
  for (let i = 0; i < whorls; i++) {
    const t = i / whorls;
    const y = 0.55 + (HIGH - 0.75) * t ** 0.93;
    const reach = (1.5 * (1 - t) ** 0.85 + 0.2) * (0.86 + 0.28 * random());
    const n = Math.max(4, Math.round(8.4 - 4.5 * t));
    const start = random() * 6;
    for (let k = 0; k < n; k++) {
      const a = start + ((k + 0.5 * random()) / n) * Math.PI * 2;
      const long = reach * (0.75 + 0.42 * random());
      const from: V3 = [0, y + (random() - 0.5) * 0.22, 0];
      const spine = bough(needles, random, from, [Math.cos(a), 0.08 + 0.35 * t, Math.sin(a)], long, 0.62 + 0.3 * random() - 0.2 * t, { tufts: long > 0.7 ? 5 : 3, wide: 0.4, tone: 0.82, hang: 0.85 });
      // Here and there a bough has dropped its load.
      if (random() < 0.1) continue;
      pad(spine, long * 0.21 + 0.045, 0.07 + long * 0.075, random, points, faces, tones);
    }
  }
  // The shoot at the top, with a knob of snow on it.
  pad([[0, 5.62, 0], [0.02, 5.7, 0], [0.03, 5.78, 0.01], [0.04, 5.85, 0.01], [0.05, 5.92, 0.02], [0.06, 5.98, 0.02], [0.07, 6.03, 0.02]], 0.07, 0.07, random, points, faces, tones);
  return [
    { surface: "needles", geometry: needles.geometry(3) },
    // Darkness round the trunk, so that no light shows through the middle.
    { surface: "needles", geometry: rod([0, 0.7, 0], [0, 5.5, 0], 0.52, 0.02, 7, 0.05) },
    { surface: "bark", geometry: stem([[0, -0.12, 0], [0.02, 1.5, 0.02], [0, 3.5, 0], [0.03, 5.8, 0]], (t) => 0.115 * (1 - 0.9 * t) + 0.05 * Math.exp(-t * 26), { sides: 7, steps: 9, seed: 5 }) },
    { surface: "snow", geometry: skin(points, faces, tones, 12) },
  ];
}

const snowySpruce: MadeThing = {
  id: "snowy-spruce",
  name: "Spruce bent under snow",
  category: "foliage",
  settings: ["forest", "road", "yard"],
  draw: drawSpruce,
  body: [{ at: [0, 1.0, 0], size: [0.7, 2.0, 0.7] }],
  references: [{ ...madara, took: "The outline: a narrow tree whose boughs hang under thick separate pads of snow, with dark needles showing beneath each" }],
  changed: "Fewer and larger boughs than a real tree has, so that it can be repeated.",
  guessed: "Its height.",
};

function drawBirch(): Drawn[] {
  const random = mulberry32(3301);
  const HIGH = 7;
  const trunk = branch([[0, -0.15, 0], [0.06, 1.2, 0.03], [0.02, 2.6, 0.08], [0.16, 4.0, 0.02], [0.12, 5.4, -0.06], [0.26, 6.5, -0.04]], 0.12, 0.015);
  const frost = new Leaves();
  const dark: BufferGeometry[] = [];
  const white: BufferGeometry[] = [];
  /** A twig hanging from a point, white with frost, swinging a little outwards. */
  const hang = (from: V3, out: V3, long: number) => {
    const n = Math.max(2, Math.round(long / 0.27));
    let p = from;
    let d: V3 = unit([out[0] * 0.8 + (random() - 0.5) * 0.9, -0.5, out[2] * 0.8 + (random() - 0.5) * 0.9]);
    for (let i = 0; i < n; i++) {
      const l = (long / n) * (0.9 + 0.3 * random());
      const turn = random() * 6.3;
      frost.leaf(p, d, unit([out[0] + Math.cos(turn) * 0.8, 0.45, out[2] + Math.sin(turn) * 0.8]), l * 1.35, 0.06 * (1.15 - (0.5 * i) / n), 0.78 + 0.3 * random(), 0.1);
      p = plus(p, d, l);
      d = unit([d[0] * 0.55, d[1] - 0.75, d[2] * 0.55]);
    }
  };
  const boughs: V3[][] = [];
  for (let i = 0; i < 24; i++) {
    const t = 0.27 + (0.71 * i) / 24;
    const a = i * 2.4 + random() * 0.7;
    const k = t * (trunk.line.length - 1);
    const from = plus(trunk.line[Math.floor(k)]!, plus(trunk.line[Math.min(5, Math.floor(k) + 1)]!, trunk.line[Math.floor(k)]!, -1), k % 1);
    const long = HIGH * (0.33 * (1.1 - t) + 0.07) * (0.8 + 0.4 * random());
    const line = grown(from, [Math.cos(a), 1.9, Math.sin(a)], long, random, { crook: 0.12, lift: -1.0, steps: 6 });
    const b = branch(line, 0.036 * (1.25 - t), 0.006, 1, 0.08 * (1 - t));
    dark.push(wooden(b, i + 5, 4, 5));
    boughs.push(line);
    // Two lesser branches from each, to its sides.
    for (const s of [1, -1]) {
      const way: V3 = [Math.cos(a + s * 0.8), 0.9, Math.sin(a + s * 0.8)];
      const less = grown(line[s > 0 ? 2 : 3]!, way, long * 0.45, random, { crook: 0.15, lift: -0.8, steps: 4 });
      white.push(toned(wooden(branch(less, 0.017, 0.006, 2, 0.02), i + 40, 3, 3), 1.15));
      boughs.push(less);
    }
  }
  boughs.push(trunk.line.slice(-3));
  for (const line of boughs) {
    const [a, b] = [line[0]!, line[line.length - 1]!];
    const out = unit([b[0] - a[0], 0, b[2] - a[2]]);
    const n = 17;
    for (let k = 0; k < n; k++) {
      const u = (0.24 + (0.76 * (k + random())) / n) * (line.length - 1);
      const i = Math.min(line.length - 2, Math.floor(u));
      const p = plus(line[i]!, plus(line[i + 1]!, line[i]!, -1), u - i);
      hang(p, out, 0.4 + 0.8 * random() * (1 - 0.35 * (p[1] / HIGH)));
    }
  }
  return [
    { surface: "birchTrunk", geometry: stem(trunk.line, (t) => 0.115 * (1 - t) ** 0.85 + 0.014 + 0.05 * Math.exp(-t * 24), { sides: 9, steps: 14, seed: 2 }) },
    ...dark.map((geometry): Drawn => ({ surface: "woodDark", geometry })),
    ...white.map((geometry): Drawn => ({ surface: "frost", geometry })),
    { surface: "frost", geometry: frost.geometry(4) },
  ];
}

const snowyBirch: MadeThing = {
  id: "snowy-birch",
  name: "Birch white with frost",
  category: "foliage",
  settings: ["forest", "road", "yard", "field"],
  draw: drawBirch,
  body: [{ at: [0.03, 1.0, 0.03], size: [0.32, 2.0, 0.32] }],
  references: [{ ...haanja, took: "Birches in hoar frost: twigs hanging in white plumes from branches that bend over" }],
  changed: "Fewer and thicker twigs than a real tree has, so that they show from far off and it can be repeated.",
  guessed: "Its height and the bend of its trunk.",
};

// ---- Snow on the ground. ----

/** How far the trodden path wanders from z 0. */
const path = (x: number) => 0.13 * Math.sin(x * 0.8 + 0.6) + 0.05 * Math.sin(x * 2.3);
/** Boots went one way and the other: prints, each deeper at its heel, at a child's and a grown person's step. */
const PRINTS: readonly V3[] = (() => {
  const random = mulberry32(515);
  const prints: V3[] = [];
  for (const [step, size] of [[0.56, 1], [0.61, 1], [0.36, 0.72]] as const) {
    for (let x = -6.9 + random(), i = 0; x < 6.9; x += step * (0.88 + 0.24 * random()), i++) prints.push([x, path(x) + (i % 2 ? 0.14 : -0.14) + (random() - 0.5) * 0.24, size]);
  }
  return prints;
})();
const DRIFTS = [[-3.9, -3.55, 2.1, 0.62, 0.42], [2.9, -3.75, 2.7, 0.55, 0.4]] as const;

/** How trodden the snow is at a place, from 0 to 1. */
const underfoot = (x: number, z: number) => ease(0.6, 0.36, Math.abs(z - path(x)) + 0.13 * rolls(x * 2.2, 5, z * 2.2));

function groundHigh(x: number, z: number): number {
  const off = Math.abs(z - path(x));
  // Its edge comes in and out by a metre, so that it ends in tongues and never in a line.
  const edge = 4 * (1 - ((Math.abs(x) / 6.4) ** 4 + (Math.abs(z) / 4.15) ** 4) ** 0.25) + 0.55 * rolls(x * 0.55, 2, z * 0.55) + 0.2 * rolls(x * 1.4, 6, z * 1.4) + 0.14 * rolls(x * 3.7, 9, z * 3.7) + 0.08 * rolls(x * 7, 3, z * 7);
  const lies = 0.042 + 0.012 * rolls(x * 0.8, 4, z * 0.8) + 0.006 * rolls(x * 3.1, 8, z * 3.1);
  const trodden = underfoot(x, z);
  const rim = 0.012 * Math.exp(-(((off - 0.62) / 0.1) ** 2));
  let h = mix(lies + rim, 0.026, trodden);
  if (off < 0.6) for (const [px, pz, k] of PRINTS) {
    const d = ((x - px) / (0.15 * k)) ** 2 + ((z - pz) / (0.065 * k)) ** 2;
    if (d < 2.4) h -= 0.019 * ease(2.4, 0.4, d);
  }
  for (const [dx, dz, wide, deep, high] of DRIFTS) {
    // Blown up from the near side in a long slope, and steeper behind its crest.
    const v = z - dz - 0.22 * Math.sin((x - dx) * 1.4);
    const across = v > 0 ? Math.exp(-((v / (deep * 1.25)) ** 2)) : Math.exp(-((v / (deep * 0.7)) ** 2));
    h += high * across * Math.exp(-(((x - dx) / wide) ** 2) * 1.6) * (0.9 + 0.2 * rolls(x * 1.3, 7, z * 1.3));
  }
  h += 0.08 * ease(-2.2, -3.6, z) * (0.6 + 0.5 * rolls(x * 0.7, 3, z * 0.7));
  return Math.max(0.006, h) * ease(0, 0.5, edge) - 0.03 * ease(0.1, -0.1, edge);
}

const snowGround: MadeThing = {
  id: "snow-ground",
  name: "Snow on the ground, with a trodden path",
  category: "terrain",
  settings: ["yard", "road", "forest", "field", "village"],
  draw: () => {
    const rows = [...every(-4.7, -0.9, 0.2), ...every(-0.8, 0.8, 0.08), ...every(0.9, 4.7, 0.22)];
    const columns = every(-7.1, 7.1, 0.1);
    const pressed = (x: number, z: number) => underfoot(x, z) > 0.45;
    return [
      { surface: "snowField", geometry: strewn(columns, rows, groundHigh, (x, z) => 1.03 - 0.06 * underfoot(x, z) + 0.04 * rolls(x * 1.1, 1, z * 1.1), 31, (x, z) => !pressed(x, z)) },
      // Where it is trodden it is bluer, and darkest in the prints.
      { surface: "snowTrodden", geometry: strewn(columns, rows, groundHigh, (x, z) => mix(1.13, 0.94, ease(0.45, 1, underfoot(x, z))) - 0.24 * ease(0.024, 0.004, groundHigh(x, z)), 32, pressed) },
    ];
  },
  body: DRIFTS.map(([x, z, wide, deep, high]) => ({ at: [x, high * 0.42, z] as V3, size: [wide * 1.15, high * 0.84, deep * 1.2] as V3 })),
  references: [
    { ...saaremaa, took: "A path pressed into snow: smooth, a little sunk, bluer than the snow beside it, with a low rim" },
    { ...madara, took: "How snow lies in soft uneven heaps on a forest floor" },
  ],
  changed: "Thinner than in the pictures, since it lies on ground that is walked on as if it weren't there.",
  guessed: "Its drifts, its footprints and its ragged edge.",
};

function driftHigh(x: number, z: number): number {
  const u = x / 1.25;
  const v = (z + 0.6) / 1.2;
  const reach = 1.0 + 0.2 * rolls(x * 1.9, 2, 4) - 0.4 * u * u;
  // Highest against the wall, hollowed by the wind in front of it, then a last low swell.
  const slope = Math.max(0, 1 - v / reach);
  const along = Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.75;
  const h = 0.5 * along * (0.78 * slope ** 2 + 0.22 * ease(0, 0.45, slope)) * (0.92 + 0.2 * rolls(x * 2.1, 5, z * 2.1));
  return h + 0.008 * rolls(x * 4, 3, z * 4) * ease(0, 0.1, h) - 0.012 * ease(0.03, 0, h);
}

/** Its back, flat where the wall was. */
function driftBack(): BufferGeometry {
  const xs = every(-1.3, 1.3, 0.065);
  const points = xs.flatMap((x) => [x, Math.max(-0.03, driftHigh(x, -0.6)), -0.6, x, -0.03, -0.6]);
  const faces = xs.slice(1).flatMap((_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]);
  return skin(points, faces, xs.flatMap(() => [0.8, 0.7]), 34);
}

const snowDrift: MadeThing = {
  id: "snow-drift",
  name: "Snowdrift against a wall",
  category: "terrain",
  settings: ["yard", "village", "road", "castle"],
  draw: () => [{ surface: "snowField", geometry: strewn(every(-1.3, 1.3, 0.065), every(-0.6, 0.66, 0.06), driftHigh, (x, z) => 1 + 0.05 * rolls(x * 2, 3, z * 2), 33) }, { surface: "snowField", geometry: driftBack() }],
  body: [
    { at: [0, 0.2, -0.38], size: [2.0, 0.4, 0.44] },
    { at: [0, 0.08, 0.02], size: [1.7, 0.16, 0.4] },
  ],
  references: [{ ...madara, took: "How snow lies in soft uneven heaps" }],
  changed: "Cut straight at its back, to stand against a wall.",
  guessed: "Its shape. No source shows a drift against a wall.",
};

export default [ashSnow, ashByLaneSnow, snowySpruce, snowyBirch, snowGround, snowDrift];
