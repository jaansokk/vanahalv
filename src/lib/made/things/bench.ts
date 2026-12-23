// A plank bench that can come apart down its middle.

import type { MadeThing } from "../contract";
import { hewn, put, rod, type Drawn } from "../kit";

const LONG = 1.8;
const HIGH = 0.44;
const DEEP = 0.28;
const THICK = 0.055;

/** Half of the bench, the right one, or the left one mirrored by `side`. Where it splits, its broken end is pale. */
function half(side: 1 | -1): Drawn[] {
  const part = side === 1 ? "right" : "left";
  const middle = (side * LONG) / 4;
  const leg = side * (LONG / 2 - 0.22);
  const top = HIGH - THICK / 2;
  return [
    { surface: "wood", part, geometry: put(hewn(LONG / 2 - 0.004, THICK, DEEP, 0.007), [middle, top, 0]) },
    // Splinters where it gave way.
    ...[-0.09, -0.03, 0.035, 0.095].map((z, i): Drawn => ({ surface: "woodPale", part, geometry: put(hewn(0.05 + 0.03 * ((i * 7) % 3), THICK * 0.7, 0.05, 0.004), [side * -(0.004 + 0.012 * (i % 2)), top, z]) })),
    ...([-1, 1] as const).map((z): Drawn => ({ surface: "woodDark", part, geometry: rod([leg + side * 0.07, 0, z * (DEEP / 2 + 0.02)], [leg, HIGH - THICK * 0.6, z * (DEEP / 2 - 0.07)], 0.024, 0.02, 8, 0.002) })),
  ];
}

const bench: MadeThing = {
  id: "splitting-bench",
  name: "Bench that splits in two",
  category: "prop",
  settings: ["house"],
  draw: () => [...half(1), ...half(-1)],
  states: {
    whole: { label: "Whole" },
    split: {
      label: "Split in two",
      seconds: 0.5,
      parts: {
        left: { at: [-0.12, 0, 0], turn: [0, 0.12, 0.42], about: [-LONG / 2 + 0.22, 0, 0] },
        right: { at: [0.12, 0, 0], turn: [0, 0.1, -0.42], about: [LONG / 2 - 0.22, 0, 0] },
      },
    },
  },
  body: [
    { at: [0, HIGH / 2, 0], size: [LONG, HIGH, DEEP], in: ["whole"] },
    { at: [-0.62, HIGH / 2, 0], size: [0.9, HIGH, 0.36], in: ["split"] },
    { at: [0.62, HIGH / 2, 0], size: [0.9, HIGH, 0.36], in: ["split"] },
  ],
  references: [],
  changed: "",
  guessed: "All of it, until its sources are followed",
};

export default [bench];
