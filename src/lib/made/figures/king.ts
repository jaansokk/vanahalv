// The king: an ordinary man of these tales made king. A heavy cloak to the ground, edged with plain
// brown fur, over a farmer's shirt and boots, a round hat with a broad fur edge, and a tall plain
// staff. No crown, no jewels and no ermine, so that his outline alone says who he is.

import { king as kingMoves } from "../../figures/courtMoves";
import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, movesOf, openCoat } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.76;
const build: Build = { ...MAN_BUILD, height, heads: 7.1, shoulders: 0.365, chest: [0.35, 0.245], waist: [0.335, 0.24], seat: [0.355, 0.24], belly: 0.02, neck: 0.124, upperArm: 0.1, thigh: 0.172 };
const staff: Stick = { kind: "staff", long: 1.74, hand: 1.16, out: 0.5, ahead: 0.2 };
const moves = kingMoves(staff, build);

const king: MadeFigure = {
  id: "king",
  name: "King",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("tsarWithCourt", "The cloak to the ground with a broad fur collar and fur down its edges, the round fur-edged hat, and the long staff"),
    from("twoMenAtFair", "The loose belted shirt and the high boots under the cloak"),
  ],
  changed: "The cloak is plain, without its pattern, and has sleeves. The hat is lower and wider, its fur thicker than life, and the staff is a plain peeled pole as tall as he is.",
  guessed: "Everything about how these tales' listeners pictured a king: no source says. His build, the colours, how he walks and all he does.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 0.96, lift: 0.24, swing: 0.4, armOut: 22, elbows: 0.35, sway: 0.016, roll: 0.8, apart: 0.02, toeOut: 11, lean: -2, chin: -1 },
    moves,
    stick: staff,
    hangs: { hem: 0.055, flare: 0.2, full: 0.012, straight: true, heavy: 0.045 },
    wears: [
      ...BARE,
      { piece: "hair", under: true, falls: true, nape: -0.46 },
      { piece: "beard", of: "hairBrown", long: 0.2, full: 0.09 },
      { piece: "bodice", of: "linen", ease: 0.016, loose: 1 },
      { piece: "hanging", of: "linen", folds: 8, deep: 0.014, to: 0.36, out: -0.012 },
      { piece: "belt", of: "leather" },
      ...openCoat("woolRed", 0.022),
      { piece: "furEdge", of: "fur" },
      { piece: "trousers", of: "woolDark", to: 0.8, tucked: true },
      { piece: "shoes", of: "leatherBlack", shaft: 0.72 },
      { piece: "furHat", of: "fur", crown: "woolRed", wide: 0.29, high: 0.36 },
    ],
  },
};

export default [king];
