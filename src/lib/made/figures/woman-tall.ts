// A tall narrow woman: a dark dress to the ankles, a grey shawl over her shoulders and arms, and a
// dark headscarf.

import { WOMAN } from "../../figures/moves";
import { from } from "../../figures/sources";
import { BARE, WOMAN_BUILD, WOMANLY, blouse, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.73;

const tall: MadeFigure = {
  id: "woman-tall",
  name: "Tall woman",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("womenAtFair", "The scarf's long corner hanging down the back, and the straight narrow fall of cloth from the shoulders to the ankles"),
    from("oldWoman", "The dark clothes and the scarf drawn close round the face"),
  ],
  changed: "A dark dress and scarf instead of white coats, and no belts or tassels.",
  guessed: "The shawl, which no photograph here shows, her build, the colours, how she walks and all she does.",
  moves: movesOf(WOMAN),
  design: {
    build: { ...WOMAN_BUILD, height, heads: 7.6, legs: 0.525, shoulders: 0.29, hips: 0.17, chest: [0.255, 0.185], waist: [0.23, 0.175], seat: [0.3, 0.205], bust: 0.012, neck: 0.094, neckLength: 0.075, upperArm: 0.074, thigh: 0.148, arm: 0.555 },
    manner: { ...WOMANLY, step: 1, lift: 0.22, swing: 0.35, armOut: 9, sway: 0.004, roll: 0.5, toeOut: 2, lean: 0, chin: -2 },
    moves: WOMAN,
    hangs: { hem: 0.11, flare: 0.035, full: 0.02 },
    wears: [...BARE, ...blouse("woolDark", 0.018), ...skirt("woolDark"), { piece: "stockings" }, { piece: "shoes", of: "leatherBlack" }, { piece: "shawl", of: "woolGrey" }, { piece: "headscarf", of: "woolDark", long: 0.7 }],
  },
};

export default [tall];
