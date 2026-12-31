// A poor man: thin and cold, bareheaded, in one coarse linen shirt that hangs loose and long outside
// his trousers, darned low on its front. No belt, so its front can be gathered up to carry something
// in. His shins are wound in cloths, and his shoes are of bast.

import { HEARTHSIDE } from "../../figures/fireMoves";
import { POOR } from "../../figures/houseMoves";
import { MAN } from "../../figures/moves";
import { SHIRT } from "../../figures/shirtMoves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, looseShirt, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.67;
const MOVES = { sit: MAN.sit!, lie: MAN.lie!, carry: MAN.carry!, stamp: MAN.stamp!, spoon: MAN.spoon!, ...SHIRT, ...HEARTHSIDE, ...POOR };

const poor: MadeFigure = {
  id: "man-poor",
  name: "Poor man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("manAtWork", "The coarse shirt hanging loose outside the trousers without a belt, its wide sleeves, the cloths wound round the shins, and the soft shoes tied over them"),
    from("singerInProfile", "How a thin beard that is never trimmed grows along the jaw"),
  ],
  changed: "The shirt is of one plain tone and longer, to the middle of the thigh, and it is shut in front. He is younger, and has no hat.",
  guessed: "Who he is, his build, the colours, the darn and where it is, how he walks and all he does. How his shirt folds when he carries coals in it: no source shows it.",
  moves: movesOf(MOVES),
  design: {
    build: { ...MAN_BUILD, height, heads: 7.25, shoulders: 0.322, hips: 0.178, chest: [0.288, 0.198], waist: [0.25, 0.182], seat: [0.295, 0.2], neck: 0.106, neckLength: 0.056, upperArm: 0.08, thigh: 0.146, stoop: 6 },
    manner: { ...PLAIN, step: 1.03, lift: 0.34, swing: 0.5, armOut: 7, elbows: 0.7, sway: 0.008, toeOut: 5, lean: 3, chin: 7 },
    moves: MOVES,
    hangs: { hem: 0.63, flare: 0.035, full: 0.006, straight: true, fine: true },
    wears: [
      ...BARE,
      { piece: "hair", thick: 0.07, nape: -0.42 },
      { piece: "fullBeard", of: "beardBrown", sides: 0.8, long: 0.12, full: 0.05, wide: [0.9, 0.5], cheek: -0.03, ends: [0.3, 0.7, 0.9, 1, 0.8, 0.75, 0.3], wave: 0.05, whiskers: 0.1, seed: 4 },
      ...looseShirt("linenCoarse", 0.012),
      { piece: "patch", of: "linen", way: 0.34, y: 0.706, size: 0.085 },
      { piece: "trousers", of: "woolGrey", ease: 0.012, to: 0.76, tucked: true },
      { piece: "footCloths", of: "linenCoarse", to: 0.72 },
      { piece: "shoes", of: "bast", sole: "bast", bast: true },
    ],
  },
};

export default [poor];
