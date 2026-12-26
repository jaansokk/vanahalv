// A stout man: broad, with a belly, in a woollen jacket worn unbelted, high boots and a cloth cap.

import { MAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, jacket, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.69;

const stout: MadeFigure = {
  id: "man-stout",
  name: "Stout man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("fourMen", "The peaked cap with its tall soft crown, the woollen jacket to below the seat, and the dark trousers in high boots"),
    from("fairWares", "The jacket's heavy cloth hanging loose from the shoulders, and the trousers bagging over the boots"),
  ],
  changed: "The jacket is closed and has no lapels, buttons or pockets.",
  guessed: "His build, the colours, his beard, how he walks and all he does.",
  moves: movesOf(MAN),
  design: {
    build: { ...MAN_BUILD, height, heads: 7, legs: 0.505, shoulders: 0.375, hips: 0.21, chest: [0.385, 0.28], waist: [0.41, 0.3], seat: [0.405, 0.28], belly: 0.075, neck: 0.138, neckLength: 0.036, upperArm: 0.116, thigh: 0.194, arm: 0.55 },
    manner: { ...PLAIN, step: 0.98, lift: 0.3, swing: 0.6, armOut: 15, sway: 0.032, roll: 1, apart: 0.035, toeOut: 16, lean: -3, chin: 0 },
    moves: MAN,
    hangs: { hem: 0.62, flare: 0.035, full: 0.026 },
    wears: [...BARE, { piece: "hair", under: true }, { piece: "beard", of: "hairBrown", long: 0.12 }, ...jacket("woolBrown"), { piece: "trousers", of: "woolDark", to: 0.8, tucked: true }, { piece: "shoes", of: "leatherBlack", shaft: 0.72 }, { piece: "cap", of: "woolDark" }],
  },
};

export default [stout];
