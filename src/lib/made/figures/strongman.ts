// A farm lad far too strong: a head taller than other men and half as broad again, with thick arms
// bare to the elbow and big hands, in the everyday clothes of any other lad. He is friendly, and his
// face and hair are a young man's.

import { from } from "../../figures/sources";
import { STRONG } from "../../figures/strongMoves";
import { BARE, MAN_BUILD, PLAIN, movesOf } from "../../figures/wardrobe";
import type { Build } from "../../figures/frame";
import type { MadeFigure } from "../contract";

const height = 1.95;
const build: Build = { ...MAN_BUILD, height, heads: 7.7, legs: 0.505, shoulders: 0.485, hips: 0.225, arm: 0.65, hand: 0.232, foot: 0.3, chest: [0.47, 0.32], waist: [0.4, 0.285], seat: [0.43, 0.29], neck: 0.165, neckLength: 0.045, upperArm: 0.146, thigh: 0.222 };

const strongman: MadeFigure = {
  id: "strongman",
  name: "Strong man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "field", "forest", "road"],
  height,
  references: [
    from("threeYoungMen", "The broad young man in the middle: a plain shirt with wide sleeves, plain trousers, and thick hands lying on his knees"),
    from("farmFamily", "The young men's bare heads and short hair"),
  ],
  changed: "He wears no hat or waistcoat, and his shirt is plain and hangs outside his trousers under a belt.",
  guessed: "How big he is, the rolled sleeves, the boots, the colours, how he walks, the spade and all he does.",
  moves: movesOf(STRONG),
  design: {
    build,
    manner: { ...PLAIN, step: 1.05, lift: 0.36, swing: 0.7, armOut: 13, elbows: 0.35, sway: 0.016, roll: 3, apart: 0.012, toeOut: 10, lean: 2, chin: 2 },
    moves: STRONG,
    hangs: { hem: 0.73, flare: 0.03 },
    wears: [
      ...BARE,
      { piece: "hair", thick: 0.1, nape: -0.4 },
      { piece: "bodice", of: "linen", ease: 0.018, loose: 1 },
      { piece: "sleeves", of: "linen", ease: 0.016, full: 0.02, cuff: false, to: 0.5 },
      { piece: "rolled", of: "linen" },
      { piece: "forearms" },
      { piece: "hanging", of: "linen", folds: 9, deep: 0.026 },
      { piece: "belt", of: "leather", wide: 0.05 },
      { piece: "trousers", of: "woolDark", to: 0.8, tucked: true },
      { piece: "shoes", of: "leather", shaft: 0.62 },
    ],
  },
};

export default [strongman];
