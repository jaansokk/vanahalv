// The witch, whom nobody can tell from any other old woman: that is the point of her. A stooped
// woman in worn everyday clothes, her headscarf pulled forward so that her face is in its shade,
// one shoulder higher than the other over a gnarled stick. She wears nothing of Seto dress.

import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { witchMoves } from "../../figures/oldMoves";
import { from } from "../../figures/sources";
import { BARE, WOMANLY, WOMAN_BUILD, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

/** As she stands, bent. */
const height = 1.46;
const build: Build = { ...WOMAN_BUILD, height: 1.575, heads: 7.1, legs: 0.5, shoulders: 0.285, chest: [0.27, 0.205], waist: [0.26, 0.205], seat: [0.32, 0.22], bust: 0, neck: 0.094, neckLength: 0.05, upperArm: 0.074, thigh: 0.146, arm: 0.53, stoop: 52, knees: 0.045, tilt: 14 };
const stick: Stick = { kind: "gnarled", long: 1.12, hand: 0.84, out: 0.34, ahead: 0.27 };
const moves = witchMoves(stick, build);
const JACKET = { folds: 7, deep: 0.02, at: 0.016 };

const witch: MadeFigure = {
  id: "witch",
  name: "Witch",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("oldWomanDrawn", "The deep stoop from the hips, the head carried low and forward, the long jacket over the skirt, and the skirt falling plumb, all in one worn dark cloth"),
  ],
  changed: "More bent, one shoulder higher, and with a stick. The scarf is pulled forward over the brow. No ornament and no detail of Seto dress.",
  guessed: "The gnarled stick, her build, the colours, how she walks and all she does.",
  status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...WOMANLY, step: 0.6, lift: 0.18, swing: 0.4, armOut: 10, sway: 0.034, roll: 1, apart: 0.02, toeOut: 9, lean: 2, chin: 7, flat: 0.55 },
    moves,
    stick,
    hangs: { hem: 0.12, flare: 0.07, full: 0.02 },
    wears: [
      ...BARE,
      ...skirt("woolDark"),
      { piece: "bodice", of: "woolBrown", ease: 0.024, loose: 1, belted: false, collar: 0.02, into: JACKET },
      { piece: "sleeves", of: "woolBrown", ease: 0.018, full: 0.024, cuff: false },
      { piece: "hanging", of: "woolBrown", ...JACKET, out: 0.016, to: 0.3 },
      { piece: "stockings" },
      { piece: "shoes", of: "leatherBlack" },
      { piece: "headscarf", of: "woolDark", long: 0.8, peak: 0.32 },
    ],
  },
};

export default [witch];
