// An old woman, bent, in everyday clothes: a headscarf, a dark blouse, a long dark skirt and an
// apron. She has no stick.

import { OLD_WOMAN } from "../../figures/oldMoves";
import { from } from "../../figures/sources";
import { BARE, WOMANLY, WOMAN_BUILD, apron, blouse, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

/** As she stands, bent. */
const height = 1.52;

const old: MadeFigure = {
  id: "woman-old",
  name: "Old woman",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("oldWoman", "The headscarf knotted under the chin, the dark blouse, and the pale apron, narrow on a full dark skirt to above the ankles"),
    from("oldWomanDrawn", "The bend of her back from the hips to the neck, her head held forward, and the skirt falling plumb from there, seen from the side"),
    from("oldWomanOnStep", "The narrow sleeves, and how she sits with her hands in her lap"),
  ],
  changed: "Her scarf, blouse and skirt are plain, where the photographs show small dots and stripes.",
  guessed: "Her build, the colours, how she walks and all she does.",
  moves: movesOf(OLD_WOMAN),
  design: {
    build: { ...WOMAN_BUILD, height: 1.6, heads: 7, legs: 0.5, shoulders: 0.288, chest: [0.275, 0.21], waist: [0.275, 0.22], seat: [0.345, 0.235], bust: 0.012, neck: 0.096, neckLength: 0.046, upperArm: 0.08, thigh: 0.156, stoop: 41, knees: 0.03 },
    manner: { ...WOMANLY, step: 0.62, lift: 0.16, swing: 0.5, armOut: 13, sway: 0.022, roll: 1, apart: 0.02, toeOut: 11, lean: 1, chin: 5, flat: 0.55 },
    moves: OLD_WOMAN,
    hangs: { hem: 0.15, flare: 0.075, full: 0.016 },
    wears: [...BARE, ...blouse("woolGrey", 0.02), ...skirt("woolDark"), ...apron("linen", 0.8), { piece: "stockings" }, { piece: "shoes", of: "leather" }, { piece: "headscarf", of: "linen", long: 0.85 }],
  },
};

export default [old];
