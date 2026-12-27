// A village girl of about eight: a headscarf, a plain dark blue dress to the middle of her shins over
// a linen shirt, and bare feet.

import { GIRL } from "../../figures/childMoves";
import { from } from "../../figures/sources";
import { WOMANLY, WOMAN_BUILD, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.22;

const girl: MadeFigure = {
  id: "girl",
  name: "Village girl",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "field", "road"],
  height,
  references: [
    from("womenAndGirls", "The girls' white headscarves tied under the chin like the women's, their dresses to the middle of the shin over pale sleeves, and their bare feet"),
    from("girlAtFair", "How wide a girl's dress stands at the hem against her narrow shoulders"),
  ],
  changed: "No apron, borders, woven bands or beads. The dress is one plain colour.",
  guessed: "Her build, the colours, how she walks and all she does.",
  moves: movesOf(GIRL),
  design: {
    build: { ...WOMAN_BUILD, height, heads: 5.5, legs: 0.488, shoulders: 0.212, hips: 0.13, arm: 0.378, hand: 0.13, foot: 0.186, chest: [0.19, 0.146], waist: [0.178, 0.144], seat: [0.206, 0.152], bust: 0, neck: 0.072, neckLength: 0.034, upperArm: 0.052, thigh: 0.098 },
    manner: { ...WOMANLY, step: 1.22, lift: 0.5, swing: 1.05, armOut: 25, elbows: 0.6, sway: 0.004, roll: 3, toeOut: 3, lean: 1, chin: -3 },
    moves: GIRL,
    hangs: { hem: 0.27, flare: 0.085, full: 0.012 },
    wears: [
      { piece: "head", young: true },
      { piece: "hands" },
      { piece: "bodice", of: "linenBlue", ease: 0.014, loose: 0.8, collar: 0 },
      { piece: "sleeves", of: "linen", ease: 0.013, full: 0.013 },
      { piece: "hanging", of: "linenBlue", folds: 11, deep: 0.036 },
      { piece: "belt", of: "linenBlue", wide: 0.026, out: 0.003 },
      // Her shift, which only shows if the dress is thrown back.
      { piece: "trousers", of: "linen", ease: 0.008, to: 0.6 },
      { piece: "stockings", of: "skin" },
      { piece: "shoes", of: "skin", sole: "skin", bare: true },
      { piece: "headscarf", of: "linenWhite", long: 0.75 },
    ],
  },
};

export default [girl];
