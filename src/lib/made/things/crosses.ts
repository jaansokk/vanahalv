// Two plain crosses: one drawn on wood by hand, and one small enough to hang on the neck or
// lay down. They are the only church things among the made assets, and nothing is to be added to them.

import type { MadeThing, Reference } from "../contract";
import { bent, cut, hewn, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";

// The cross that is drawn.

/** How far before the wall it lies, and how thick its layer is. */
const LAYER = { out: 0.0025, thick: 0.001 };

/**
 * One stroke of a chalky or sooty hand from `a` to `b`: streaks side by side, as the grain of the
 * wood takes them. They start round, as fingertips are, run together, and break up where it left.
 */
function stroke(a: V2, b: V2, wide: number, seed: number): Drawn["geometry"][] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dy);
  const [ux, uy] = [dx / long, dy / long];
  const lanes = 8;
  const n = 44;
  const point = (t: number, w: number): V2 => {
    // The hand wandered a little on the way.
    const side = w + 0.0045 * Math.sin(t * 2.7 + seed) - 0.002;
    return [a[0] + ux * t * long - uy * side, a[1] + uy * t * long + ux * side];
  };
  // The line between two streaks, which both share. The outer ones are the stroke's edges.
  const line = (k: number, t: number) => {
    const press = 1 - 0.16 * smooth(t * 5, seed, 1) - 0.12 * t;
    const stray = (smooth(t * 34 + k * 9, k * 2.3, seed) - 0.5) * (k === 0 || k === lanes ? 0.0052 : 0.0024);
    return (k / lanes - 0.5 + 0.035 * Math.sin(k * 2.6 + seed)) * wide * press + stray;
  };
  const out: Drawn["geometry"][] = [];
  for (let k = 0; k < lanes; k++) {
    const off = Math.abs((k + 0.5) / lanes - 0.5) * 2;
    const start = (1 - Math.sqrt(1 - off * off)) * (wide / long) + 0.006 * smooth(k * 1.9, seed, 3);
    const end = 1 - 0.1 * off * off - 0.17 * smooth(k * 2.7, seed, 7);
    let from: number | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Where the grain was too low for the hand to reach, nothing stuck: seldom at first, and often at the end.
      const bare = smooth(t * 21 + k * 5, k * 3.7, seed + 2) < 0.1 + 0.3 * t ** 3 + 0.1 * off * t;
      const on = t > start - 1 / n && t < end + 1 / n && !bare;
      if (on && from === null) from = i;
      if (from !== null && (!on || i === n)) {
        const to = on ? i : i - 1;
        if (to - from >= 1) {
          const low: V2[] = [];
          const high: V2[] = [];
          for (let m = from; m <= to; m++) {
            const u = Math.min(end, Math.max(start, m / n));
            const thin = m === to ? 0.38 : m === from ? (m / n < start ? 0.12 : 0.34) : 0;
            const [p, q] = [line(k, u), line(k + 1, u)];
            low.push(point(u, p + (q - p) * thin));
            high.push(point(u, q - (q - p) * thin));
          }
          out.push(cut([...low, ...high.reverse()], LAYER.thick));
        }
        from = null;
      }
    }
  }
  return out.map((g) => put(g, [0, 0, LAYER.out]));
}

function drawnCross(): Drawn[] {
  const out: Drawn[] = [];
  for (const [surface, name] of [["chalk", ""], ["soot", "-soot"]] as const) {
    // Down first and then across. The second lies a hair over the first.
    for (const geometry of stroke([0.007, 0.2], [-0.008, -0.214], 0.044, 3)) out.push({ surface, part: `one${name}`, geometry });
    for (const geometry of stroke([-0.143, 0.036], [0.156, 0.058], 0.041, 8)) out.push({ surface, part: `two${name}`, geometry: put(geometry, [0, 0, 0.0004]) });
  }
  return out;
}

const gone = (...parts: string[]) => Object.fromEntries(parts.map((p) => [p, { hidden: true }]));

// The cross of wood.

/** It lies on its back, its top to -z. `y` is the middle of its thickness. */
const WOOD = { high: 0.12, bar: 0.076, foot: 0.05, wide: 0.0165, thick: 0.0105 };

function woodenCross(): Drawn[] {
  const { high, bar, foot, wide, thick } = WOOD;
  const y = thick / 2;
  const top = -0.032;
  const out: Drawn[] = [
    { surface: "woodVessel", geometry: put(hewn(wide, thick, high, 0.0018, 0.0007), [0, y, top + high / 2]) },
    // The bars are let into the upright, and stand a hair proud of it.
    { surface: "woodVessel", geometry: put(hewn(bar, thick, wide * 0.95, 0.0018, 0.0007), [0.0005, y + 0.0008, top + 0.041], [0, 0.015, 0]) },
    { surface: "woodVessel", geometry: put(hewn(foot, thick * 0.94, wide * 0.8, 0.0018, 0.0006), [0, y + 0.0006, top + 0.088], [0, -0.42, 0]) },
  ];
  // A hole at its top.
  out.push({ surface: "dark", geometry: rod([0, y, top + 0.0095], [0, thick + 0.0006, top + 0.0095], 0.0032, 0.0032, 10) });
  // The cord goes through it and is gathered in a small coil above.
  const r = 0.0023;
  const coil = Array.from({ length: 27 }, (_, i): V3 => {
    const a = Math.PI / 2 - 0.5 - (i / 9) * Math.PI * 2;
    const w = 0.0275 + 0.0035 * Math.sin(i * 1.7);
    return [Math.cos(a) * w * 1.25 + 0.002 * Math.sin(i), r + (i / 9) * r * 1.5, top - 0.032 + Math.sin(a) * w];
  });
  const cord: V3[] = [[0, thick + 0.0005, top + 0.009], [0.002, thick + 0.0015, top], [0.008, r + 0.002, top - 0.007], ...coil, [-0.012, r * 3, top - 0.008], [-0.002, y, top + 0.004]];
  out.push({ surface: "rope", geometry: bent(cord, r, 6, 130) });
  return out;
}

const chapel = (took: string): Reference => ({ title: "Usenitsa tsässon 2008 Foto Arne Maasik 3491", maker: "Arne Maasik", year: "2008", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Usenitsa_ts%C3%A4sson_2008_Foto_Arne_Maasik_3491.jpg", licence: "CC BY-SA 4.0", took });
const STATUS = "Pending Kaisa Langer's review. The project's owner allows crosses where a tale calls for them. The form is a proposal, kept plain: add nothing to it.";

const things: MadeThing[] = [
  {
    id: "chalk-cross",
    name: "Cross drawn on wood",
    category: "prop",
    settings: ["sauna", "house", "yard"],
    draw: drawnCross,
    states: {
      chalk: { label: "In chalk", parts: gone("one-soot", "two-soot") },
      soot: { label: "In soot", parts: gone("one", "two") },
      begun: { label: "Its first stroke, in chalk", parts: gone("two", "one-soot", "two-soot") },
      "begun-soot": { label: "Its first stroke, in soot", parts: gone("one", "two", "two-soot") },
    },
    body: [{ at: [0, 0, 0.0025], size: [0.31, 0.42, 0.005] }],
    references: [],
    changed: "",
    guessed: "All of it: a plain cross of two strokes, as somebody marks a door by hand, large enough to see from across a yard. It is a mark without a wall, which a level lays on a door, a threshold or a window.",
    status: STATUS,
  },
  {
    id: "wooden-cross",
    name: "Small wooden cross",
    category: "prop",
    settings: ["house", "underworld", "other"],
    carry: true,
    draw: woodenCross,
    body: [{ at: [0, 0.007, 0], size: [0.08, 0.014, 0.18] }],
    hands: { l: [0.036, 0.004, -0.068], r: [-0.036, 0.004, -0.068] },
    references: [
      chapel("The form: one level bar, and a shorter one low down that slants"),
      { title: "Varnja vanausuliste kalmistu rist, ERM EJ 153:17", maker: "Nikolai Jasnetsky", year: "1941", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/652263", licence: "CC BY-NC 4.0", took: "How far down the slanted bar stands, and how steep it is" },
    ],
    changed: "A small cross for the neck, after large ones on a chapel and on graves, without the roof and carving some of those have. A third larger than such a cross would be, 12 cm.",
    guessed: "That it is worn on a cord, how it is joined, and its measures.",
    status: STATUS,
  },
];

export default things;
