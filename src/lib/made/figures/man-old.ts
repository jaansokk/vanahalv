// An old man, bent from the hips on bent knees, his feet apart: a long worn coat hanging open over a
// linen shirt, foot cloths, an old felt hat that has lost its shape, a long pale beard, and a plain
// stick in his right hand.

import { oldMan } from "../../figures/oldMoves";
import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, movesOf, openCoat } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

/** As he stands, bent. */
const height = 1.62;
const build: Build = { ...MAN_BUILD, height: 1.693, heads: 7.2, legs: 0.5, shoulders: 0.33, chest: [0.3, 0.215], waist: [0.29, 0.215], seat: [0.32, 0.215], neck: 0.108, upperArm: 0.082, thigh: 0.148, stoop: 42, knees: 0.035 };
const stick: Stick = { kind: "plain", long: 0.94, hand: 0.83, out: 0.33, ahead: 0.24 };
const moves = oldMan(stick, build);

const old: MadeFigure = {
  id: "man-old",
  name: "Old man",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("oldManWalking", "The long worn coat hanging open to the knee, the cloths wound round his shins, his bent knee in mid-step and his beard"),
    from("oldMenTalking", "The long pale beard lying on the chest, and the plain knotty stick with a hand near its top"),
    from("manAtWork", "The old felt hat with a round crown and a narrow brim, and the loose linen shirt"),
    from("oldMenSitting", "How an old man sits with his feet apart and his hands on a stick before him"),
  ],
  changed: "He is more bent than the men in the photographs. The coat has no collar, buttons or pockets.",
  guessed: "How far he is bent, his build, the colours, the bast shoes' shape, how he uses his stick and all he does.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 0.68, lift: 0.26, swing: 0.45, armOut: 12, sway: 0.03, roll: 1, apart: 0.035, toeOut: 16, lean: 1, chin: 4, flat: 0.55 },
    moves,
    stick,
    hangs: { hem: 0.44, flare: 0.045, full: 0.006, straight: true },
    wears: [
      ...BARE,
      { piece: "hair", of: "hairWhite", under: true, falls: true, nape: -0.66 },
      { piece: "beard", of: "hairWhite", long: 0.72, full: 0.085, off: 0.05 },
      { piece: "bodice", of: "linen", ease: 0.016, loose: 1 },
      { piece: "hanging", of: "linen", folds: 8, deep: 0.014, to: 0.55, out: -0.012 },
      { piece: "belt", of: "rope", wide: 0.026 },
      ...openCoat("woolGrey"),
      { piece: "trousers", of: "woolDark", to: 0.76, tucked: true },
      { piece: "footCloths", to: 0.72 },
      { piece: "shoes", of: "bast", sole: "bast", bast: true },
      { piece: "hat", of: "woolBrown", round: true, brim: 0.052, crown: 0.118 },
    ],
  },
};

export default [old];
