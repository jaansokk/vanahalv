// A grown man in everyday clothes: a loose linen shirt worn outside with a belt, dark trousers
// tucked into high boots, and a felt hat. The same man without his hat is a person of his own.

import { MAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, movesOf, shirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const plain: MadeFigure = {
  id: "man-plain",
  name: "Man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height: MAN_BUILD.height,
  references: [
    from("twoMenAtFair", "The loose shirt worn outside with a dark belt, its length, the wide dark trousers bagging over high black boots, and the hat's size and the way it sits"),
    from("manAtWork", "How loose the shirt's body and sleeves are, and the felt hat's low crown"),
    from("manOnStep", "The crease along the hat's crown and its narrow brim"),
  ],
  changed: "No embroidery on the shirt, a plain leather belt, and no moustache. The hair is cut short.",
  guessed: "His build, the colours, how the boots are cut at the back, how he walks and all he does.",
  moves: movesOf(MAN),
  design: {
    build: MAN_BUILD,
    manner: PLAIN,
    moves: MAN,
    hangs: { hem: 0.71, flare: 0.04 },
    wears: [...BARE, { piece: "hair", under: true }, ...shirt("linen"), { piece: "trousers", of: "woolDark", to: 0.8, tucked: true }, { piece: "shoes", of: "leatherBlack", shaft: 0.72 }, { piece: "hat", of: "woolGrey" }],
  },
};

const bareheaded: MadeFigure = {
  ...plain,
  id: "man-bareheaded",
  name: "Man without his hat",
  design: { ...plain.design, wears: plain.design.wears.filter((w) => w.piece !== "hat").map((w) => (w.piece === "hair" ? { piece: "hair" } : w)) },
};

export default [plain, bareheaded];
