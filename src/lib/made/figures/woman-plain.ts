// A grown woman in everyday clothes: a white blouse, a long full skirt, an apron and a headscarf
// tied under the chin.

import { WOMAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, WOMAN_BUILD, WOMANLY, apron, blouse, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const plain: MadeFigure = {
  id: "woman-plain",
  name: "Woman",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height: WOMAN_BUILD.height,
  references: [
    from("poundingGrain", "The white scarf knotted under the chin with its corner down the back, the wide white sleeves gathered at the wrist, and the dark gathered skirt's length"),
    from("womanWithBaskets", "How the scarf's front edge stands over the brow, the apron's length over the skirt, and the plain dark shoes"),
    from("oldWoman", "The apron over a full dark skirt, and how far round it goes"),
  ],
  changed: "A blouse and a skirt instead of a sleeveless dress over a shirt. No patterned borders, belt or jewellery.",
  guessed: "Her build, the colours, how she walks and all she does.",
  moves: movesOf(WOMAN),
  design: {
    build: WOMAN_BUILD,
    manner: WOMANLY,
    moves: WOMAN,
    hangs: { hem: 0.17, flare: 0.095, full: 0.012 },
    wears: [...BARE, ...blouse("linenWhite"), ...skirt("woolBrown"), ...apron("linen"), { piece: "stockings" }, { piece: "shoes", of: "leatherBlack" }, { piece: "headscarf", of: "linenWhite" }],
  },
};

export default [plain];
