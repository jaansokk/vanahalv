// The stepmother, and the devil in her clothes. She is a tall woman dressed as any other, and
// nothing about her says who she is. He wears the very same blouse, skirt, apron and headscarf, which
// have grown too short for him: he is a head and a half taller, his head hangs forward in the scarf,
// his arms come out of the sleeves down past his knees, and roots stand under the hem. Both are
// drawn from their own place on the ground, so a level can put one where the other stood.
//
// The clothes are everyday ones, without a pattern, a brooch, a belt or lace.

import { STRIKE_BENT, reach } from "../../figures/deadMoves";
import type { Build } from "../../figures/frame";
import type { Worn } from "../../figures/person";
import { WILLOWS, from } from "../../figures/sources";
import { BARE, PLAIN, WOMANLY, WOMAN_BUILD, apron, movesOf, skirt } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const STATUS = "Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.";
/** What both of them wear. The sleeves come `to` this share of the way to the wrist. */
const clothes = (to: number): Worn[] => [
  { piece: "bodice", of: "woolGrey", ease: 0.016, loose: 0.6 },
  { piece: "sleeves", of: "woolGrey", ease: 0.018, full: 0.016, cuff: false, to },
  ...skirt("woolDark"),
  ...apron("linen", 0.78),
  { piece: "headscarf", of: "linen", long: 0.9, peak: 0.16 },
];

const height = 1.76;
const stepmother: MadeFigure = {
  id: "stepmother",
  name: "Stepmother",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height,
  references: [
    from("womanWithBaskets", "How the scarf's front edge stands over the brow, the apron's length over the skirt, and the plain dark shoes"),
    from("oldWoman", "The apron over a full dark skirt, and the scarf drawn close round the face"),
  ],
  changed: "A grey woollen blouse with narrow sleeves and a skirt instead of a sleeveless dress over a shirt. No patterned borders, belt or jewellery.",
  guessed: "Her build, the colours, how she walks and how she reaches out.",
  status: STATUS,
  moves: movesOf({ reach }),
  design: {
    build: { ...WOMAN_BUILD, height, heads: 7.7, legs: 0.525, shoulders: 0.302, hips: 0.178, arm: 0.565, hand: 0.182, foot: 0.25, chest: [0.265, 0.19], waist: [0.232, 0.178], seat: [0.315, 0.21], bust: 0.016, neck: 0.094, neckLength: 0.07, upperArm: 0.076, thigh: 0.152 },
    manner: { ...WOMANLY, step: 1.08, lift: 0.24, swing: 0.45, armOut: 10, sway: 0.005, roll: 0.8, toeOut: 3, lean: 1, chin: 3 },
    moves: { reach },
    hangs: { hem: 0.12, flare: 0.07, full: 0.012 },
    wears: [...BARE, ...clothes(1), { piece: "stockings" }, { piece: "shoes", of: "leatherBlack" }],
  },
};

const build: Build = { ...WOMAN_BUILD, height: 2.36, heads: 8.6, legs: 0.5, shoulders: 0.37, hips: 0.2, arm: 0.96, hand: 0.32, foot: 0.27, chest: [0.33, 0.24], waist: [0.27, 0.21], seat: [0.35, 0.25], bust: 0, neck: 0.115, neckLength: 0.2, upperArm: 0.094, thigh: 0.17, stoop: 22, knees: 0.02, tilt: 6 };
const moves = { strike: STRIKE_BENT };
const inHerClothes: MadeFigure = {
  id: "stepmother-devil",
  name: "Devil in the stepmother's clothes",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest"],
  height: 2.3,
  references: [from("womanWithBaskets", "The clothes, as on the stepmother"), ...WILLOWS],
  changed: "The stepmother's clothes on the devil's body: the sleeves end a little below the elbow, and the hem stands off the ground.",
  guessed: "All of it: no telling says how he looks in her place. His size, how he stands, runs and strikes.",
  status: STATUS,
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 0.98, lift: 0.34, swing: 0.6, armOut: 9, elbows: 0.35, sway: 0.03, roll: 3, apart: 0.02, toeOut: 6, lean: 4, chin: 42, bent: 34 },
    moves,
    hangs: { hem: 0.24, flare: 0.1, full: 0.012 },
    wears: [{ piece: "boughs", thick: 0.8, stub: false, sleeved: true }, { piece: "rootLegs", thick: 0.8 }, { piece: "stalk", size: 0.22, thick: 0.032, tilt: [0, 0, 0], bow: 0.01 }, ...clothes(0.67)],
  },
};

export default [stepmother, inHerClothes];
