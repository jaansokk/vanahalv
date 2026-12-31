// The poor man's brother, who has enough: alike in face and hair, but stout and well fed, his beard
// trimmed, in a thick white shirt of the same cut that hangs loose outside his trousers, an open
// waistcoat over it that leaves its hem free, and good high boots.

import { RICH } from "../../figures/houseMoves";
import { MAN } from "../../figures/moves";
import { SHIRT } from "../../figures/shirtMoves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, looseShirt, movesOf, waistcoat } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.67;
const MOVES = { sit: MAN.sit!, lie: MAN.lie!, carry: MAN.carry!, stamp: MAN.stamp!, spoon: MAN.spoon!, ...SHIRT, ...RICH };

const rich: MadeFigure = {
  id: "man-rich",
  name: "Rich man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("fourMen", "The dark waistcoat over a white shirt, the shirt worn outside the trousers under it, and the dark trousers that bag over high black boots"),
    from("twoMenAtFair", "The shirt's thick white cloth, how it hangs, and the boots' shafts"),
  ],
  changed: "The waistcoat hangs open and has no buttons or chain. The shirt has no belt and no embroidery, and is longer. He has no hat, so that his likeness to his brother shows.",
  guessed: "Who he is, his build, his beard, the colours, how he walks and all he does. How his shirt folds when he carries coals in it: no source shows it.",
  moves: movesOf(MOVES),
  design: {
    build: { ...MAN_BUILD, height, heads: 7.05, legs: 0.507, shoulders: 0.37, hips: 0.205, chest: [0.372, 0.268], waist: [0.385, 0.28], seat: [0.392, 0.268], belly: 0.055, neck: 0.134, neckLength: 0.04, upperArm: 0.11, thigh: 0.186, arm: 0.56 },
    manner: { ...PLAIN, step: 1.0, lift: 0.32, swing: 0.65, armOut: 14, sway: 0.028, roll: 1.4, apart: 0.026, toeOut: 14, lean: -2, chin: 1 },
    moves: MOVES,
    hangs: { hem: 0.62, flare: 0.03, full: 0.01, straight: true, fine: true },
    wears: [
      ...BARE,
      { piece: "hair", thick: 0.055 },
      { piece: "fullBeard", of: "beardBrown", sides: 0.8, long: 0.2, full: 0.09, wide: [1, 0.8], ends: [0.5, 0.86, 0.98, 1, 0.98, 0.86, 0.5], wave: 0.02, whiskers: 0.14, seed: 4 },
      ...looseShirt("linenWhite", 0.018),
      waistcoat("woolDark"),
      { piece: "trousers", of: "woolDark", to: 0.8, tucked: true },
      { piece: "shoes", of: "leatherBlack", shaft: 0.72 },
    ],
  },
};

export default [rich];
