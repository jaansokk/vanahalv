// A man six centimetres tall with a beard many times his own length. At his size the beard is what
// is seen of him: it comes down his front as thick as his arm-span allows and trails far behind him,
// winding on the ground. The rest of him is a broad hat, a long coat and little else.

import { SMALL } from "../../figures/smallMoves";
import { BARE, MAN_BUILD, PLAIN, coat, movesOf } from "../../figures/wardrobe";
import type { Build } from "../../figures/frame";
import type { MadeFigure } from "../contract";

/** He is built at a common size, and made this much smaller. */
const BUILT = 1.6;
const height = 0.06;
const build: Build = { ...MAN_BUILD, height: BUILT, heads: 5.9, legs: 0.49, shoulders: 0.35, arm: 0.54, hand: 0.2, foot: 0.245, chest: [0.35, 0.25], waist: [0.34, 0.25], seat: [0.35, 0.25], belly: 0.02, neckLength: 0.03, upperArm: 0.104 };

const thumbMan: MadeFigure = {
  id: "thumb-man",
  name: "Man as small as a thumb",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "field", "forest", "road"],
  height,
  references: [],
  changed: "",
  guessed: "All of him, from how such a man is told of: his size, the hat, and a beard many times his length. That the beard is five times his height, how thick it is and how it trails, his coat, his age and all he does.",
  moves: movesOf(SMALL),
  design: {
    build,
    scale: height / BUILT,
    manner: { ...PLAIN, step: 1.0, lift: 0.5, swing: 0.9, armOut: 17, elbows: 0.6, sway: 0.02, roll: 5, apart: 0.01, toeOut: 14, lean: 5, chin: 0 },
    moves: SMALL,
    hangs: { hem: 0.24, flare: 0.07, full: 0.02 },
    trail: { of: "beard", long: 8, thick: 0.155 },
    wears: [
      ...BARE,
      { piece: "hair", of: "beard", under: true, falls: true, nape: -0.5 },
      { piece: "beard", of: "beard", long: 0.16, full: 0.12 },
      ...coat("woolBrown", 8, 0.024),
      { piece: "trousers", of: "woolDark", to: 0.8, tucked: true },
      { piece: "shoes", of: "leather", shaft: 0.5 },
      { piece: "hat", of: "felt", round: true, brim: 0.115, crown: 0.16 },
    ],
  },
};

export default [thumbMan];
