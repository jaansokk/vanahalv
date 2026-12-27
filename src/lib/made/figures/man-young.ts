// A young man: slighter, bare-headed, in a pale shirt, grey trousers, foot cloths and bast shoes.

import { MAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, movesOf, shirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.71;

const young: MadeFigure = {
  id: "man-young",
  name: "Young man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("farmFamily", "The young men's bare heads, short hair and plain buttoned-up shirts"),
    from("manOnStep", "The trousers ending at the shin, and the cloths round the shins, bound crosswise with cord"),
    from("manAtWork", "How thick the foot cloths are wound, and how high"),
  ],
  changed: "The cord is wound evenly, and the trousers are grey. The shirt has no buttons.",
  guessed: "His build, the colours, the shape of the bast shoes, how he walks and all he does.",
  moves: movesOf(MAN),
  design: {
    build: { ...MAN_BUILD, height, heads: 7.1, shoulders: 0.315, chest: [0.285, 0.195], waist: [0.25, 0.18], seat: [0.3, 0.2], neck: 0.106, neckLength: 0.058, upperArm: 0.08, thigh: 0.146, arm: 0.56 },
    manner: { ...PLAIN, step: 1.28, lift: 0.52, swing: 1, armOut: 6, sway: 0.006, roll: 3, toeOut: 4, lean: 3, chin: 0 },
    moves: MAN,
    hangs: { hem: 0.74, flare: 0.03 },
    wears: [...BARE, { piece: "hair", thick: 0.095 }, ...shirt("linenWhite", { ease: 0.013, full: 0.018, belt: "rope" }), { piece: "trousers", of: "woolGrey", to: 0.74, tucked: true }, { piece: "footCloths", to: 0.7 }, { piece: "shoes", of: "bast", sole: "bast", bast: true }],
  },
};

export default [young];
