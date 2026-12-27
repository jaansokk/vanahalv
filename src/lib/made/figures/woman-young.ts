// A young woman: slight, bare-headed, a plait down her back, in a blouse and a shorter skirt.

import { WOMAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, WOMAN_BUILD, WOMANLY, blouse, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.6;

const young: MadeFigure = {
  id: "woman-young",
  name: "Young woman",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("farmFamily", "The bare-headed young women's hair, parted from the face and drawn back smooth, and their skirts to the shin"),
    from("poundingGrain", "The wide sleeves gathered at the wrist"),
  ],
  changed: "A blouse and a skirt instead of a dress. She has shoes on.",
  guessed: "The plait, her build, the colours, how she walks and all she does.",
  moves: movesOf(WOMAN),
  design: {
    build: { ...WOMAN_BUILD, height, heads: 6.95, shoulders: 0.278, hips: 0.17, chest: [0.25, 0.18], waist: [0.21, 0.162], seat: [0.305, 0.2], bust: 0.016, neck: 0.09, neckLength: 0.06, upperArm: 0.072, thigh: 0.146, arm: 0.5 },
    manner: { ...WOMANLY, step: 1.12, lift: 0.36, swing: 0.95, armOut: 13, sway: 0.006, roll: 4, toeOut: 3, chin: -1 },
    moves: WOMAN,
    hangs: { hem: 0.3, flare: 0.09, full: 0.01 },
    wears: [...BARE, { piece: "hair", back: true, thick: 0.045 }, { piece: "plait", long: 0.46 }, ...blouse("linen", 0.03), ...skirt("woolGrey"), { piece: "stockings", of: "linen" }, { piece: "shoes", of: "leather", sole: "leather" }],
  },
};

export default [young];
