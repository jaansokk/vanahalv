// A village boy of about nine: a grown man's felt hat and a jacket too big for him, the sleeves over
// his wrists, pale trousers, foot cloths and bast shoes. A child's proportions: a big head on a thin
// neck, narrow shoulders and short legs.

import { BOY } from "../../figures/childMoves";
import { from } from "../../figures/sources";
import { MAN_BUILD, PLAIN, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.28;
const JACKET = { folds: 6, deep: 0.014, at: 0.022 };

const boy: MadeFigure = {
  id: "boy",
  name: "Village boy",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "field", "road"],
  height,
  references: [
    from("shepherdBoy", "The felt hat with its brim pressed down in front, the dark jacket hanging wide and far down over the seat, its sleeves to the knuckles, the pale coarse trousers, and the cloths wound round shins and feet"),
    from("oldPeopleWithChild", "The size of a child's head against his shoulders, and his thin neck"),
  ],
  changed: "He is some four years younger than the shepherd. The jacket has no lapels, buttons or pockets, and he has no horn.",
  guessed: "His build, the colours, the bast shoes' shape, how he walks and all he does, and the berries and the gold in his hat.",
  moves: movesOf(BOY),
  design: {
    build: { ...MAN_BUILD, height, heads: 5.6, legs: 0.492, shoulders: 0.232, hips: 0.138, arm: 0.4, hand: 0.138, foot: 0.2, chest: [0.212, 0.158], waist: [0.2, 0.155], seat: [0.226, 0.162], neck: 0.08, neckLength: 0.034, upperArm: 0.06, thigh: 0.108 },
    manner: { ...PLAIN, step: 1.3, lift: 0.6, swing: 1.15, armOut: 16, elbows: 0.7, sway: 0.006, roll: 3, apart: 0.004, toeOut: 5, lean: 1, chin: -2 },
    moves: BOY,
    hangs: { hem: 0.46, flare: 0.022, full: 0.006, straight: true },
    wears: [
      { piece: "head", young: true },
      { piece: "hands" },
      { piece: "hair", under: true, thick: 0.07, nape: -0.32 },
      { piece: "bodice", of: "woolBrown", ease: 0.024, loose: 1, belted: false, collar: 0.022, into: JACKET },
      { piece: "sleeves", of: "woolBrown", ease: 0.024, full: 0.028, cuff: false, to: 1.14 },
      { piece: "hanging", of: "woolBrown", ...JACKET },
      { piece: "trousers", of: "linenCoarse", ease: 0.018, to: 0.78, tucked: true },
      { piece: "footCloths", to: 0.72 },
      { piece: "shoes", of: "bast", sole: "bast", bast: true },
      { piece: "hat", of: "woolGrey", loose: 0.05, brim: 0.056, crown: 0.105 },
    ],
  },
};

export default [boy];
