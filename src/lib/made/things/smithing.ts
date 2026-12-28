// What stands and hangs about a smithy at night: a tin lantern, by itself or on a peg in the wall, and
// a long nail struck into a chopping block.

import type { MadeThing } from "../contract";
import { ball, bent, circle, cut, own, put, ring, rod, turned, type Drawn, type V2, type V3 } from "../kit";
import { NAIL, nailAlong } from "./iron";

/** The lantern: how wide its foot and its panes are, and how high its panes begin and end, and its cap. */
const LAMP = { foot: 0.066, pane: 0.05, low: 0.034, high: 0.182, cap: 0.262 } as const;

/** A tin lantern with a lit candle, its foot at the origin: a round foot, four posts round the panes, and a cap with a ring over it. */
function lantern(): Drawn[] {
  const { foot, pane, low, high, cap } = LAMP;
  const round = (outline: readonly V2[]) => own(turned(outline, 18));
  const posts = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    return rod([Math.cos(a) * (pane + 0.006), low - 0.006, Math.sin(a) * (pane + 0.006)], [Math.cos(a) * (pane + 0.004), high + 0.006, Math.sin(a) * (pane + 0.004)], 0.0042, 0.0042, 5, 0.0006);
  });
  // A little out of true, as tin is that has been dropped.
  const bail = Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI;
    return [Math.cos(a) * 0.036, cap - 0.012 + Math.sin(a) * 0.058, 0.004 * Math.sin(a * 2)];
  });
  return [
    { surface: "ironWorn", geometry: round([[0, 0], [foot, 0], [foot + 0.002, 0.008], [foot - 0.004, 0.026], [pane + 0.004, low], [0, low]]) },
    { surface: "ironWorn", geometry: round([[0, high], [pane + 0.012, high], [pane + 0.014, high + 0.008], [0.03, high + 0.05], [0.024, cap - 0.012], [0.028, cap - 0.006], [0, cap]]) },
    ...posts.map((geometry): Drawn => ({ surface: "ironWorn", geometry })),
    { surface: "ironWorn", geometry: put(ring(pane + 0.006, 0.003, 5, 18), [0, (low + high) / 2 + 0.01, 0]) },
    { surface: "ironWorn", geometry: bent(bail, 0.0034, 6, 24) },
    { surface: "paneLit", geometry: rod([0, low, 0], [0, high, 0], pane, pane, 14) },
    { surface: "flame", part: "flame", geometry: put(ball(0.013, [1, 2.1, 1], 0.1, 2), [0, (low + high) / 2, 0]) },
  ];
}

/** How far out of the wall the peg holds the lantern, and how high the peg is over its foot. */
const PEG = { out: 0.15, high: LAMP.cap + 0.046 } as const;

const LANTERN_NOTES = {
  references: [],
  changed: "Nothing.",
  guessed: "All of it: a design of our own, after the lantern in the log smithy, which this level's smithy has too. A lantern with a glass suits 1900 and later.",
} as const;

const standing: MadeThing = {
  id: "tin-lantern",
  name: "Tin lantern with a lit candle",
  category: "prop",
  settings: ["house", "yard"],
  draw: lantern,
  body: [{ at: [0, 0.13, 0], size: [0.13, 0.26, 0.13] }],
  ...LANTERN_NOTES,
};

/** On a peg in a wall: the origin is on the wall's face, level with the lantern's foot, and the room is towards +z. */
const hanging: MadeThing = {
  id: "wall-lantern",
  name: "Tin lantern on a peg in a wall",
  category: "prop",
  settings: ["house"],
  draw: () => [
    ...lantern().map((d) => ({ ...d, geometry: put(d.geometry, [0, 0, PEG.out]) })),
    { surface: "woodDark", geometry: rod([0.004, PEG.high - 0.026, -0.05], [-0.003, PEG.high + 0.02, PEG.out + 0.05], 0.014, 0.011, 8, 0.002) },
  ],
  body: [{ at: [0, 0.15, PEG.out], size: [0.14, 0.3, 0.14] }],
  ...LANTERN_NOTES,
};

/** How deep the nail is in the wood, and how far off upright it stands, in radians. */
const STUCK = { deep: 0.085, lean: 0.2 } as const;

const nailInWood: MadeThing = {
  id: "nail-in-wood",
  name: "Long nail struck into a block",
  category: "prop",
  settings: ["house", "yard"],
  draw: () => [
    ...nailAlong().map((g): Drawn => ({ surface: "ironWorn", part: "nail", geometry: put(put(g, [0, NAIL / 2 - STUCK.deep, 0], [0, 0.5, -Math.PI / 2]), [0, 0, 0], [0.12, 0, STUCK.lean]) })),
    // Where the wood split round it.
    { surface: "dark", geometry: put(cut(circle(0.017, 12, 0.012), 0.0012), [0, 0.0012, 0], [-Math.PI / 2, 0, 0.4]) },
    { surface: "dark", geometry: put(cut([[-0.075, 0.001], [0, -0.004], [0.06, -0.001], [0, 0.004]], 0.0012), [0, 0.0012, 0], [-Math.PI / 2, 0, 0.7]) },
  ],
  states: {
    stuck: { label: "Fast in the wood" },
    // Bent to the other side, as somebody has pulled at it: it gives that much, and no more.
    leant: { label: "Pulled at", seconds: 0.35, parts: { nail: { turn: [-0.16, 0, -0.34] } } },
  },
  body: [{ at: [0, (NAIL - STUCK.deep) / 2, 0], size: [0.07, NAIL - STUCK.deep, 0.07] }],
  references: [],
  changed: "Nothing.",
  guessed: "That it stands in a block. The nail itself is the long forged nail.",
};

export default [standing, hanging, nailInWood];
