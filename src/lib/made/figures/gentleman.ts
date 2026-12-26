// A gentleman, the lord of a manor about 1900: a dark coat to the knee, cut to the body and open
// over a waistcoat, narrow trousers, town shoes, a stiff hat with a round crown, and a thin cane.
// He is well fed, and holds himself so.

import { gentleman as gentlemanMoves } from "../../figures/courtMoves";
import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, frockCoat, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.72;
const build: Build = { ...MAN_BUILD, height, heads: 7.2, legs: 0.52, shoulders: 0.345, hips: 0.19, chest: [0.345, 0.25], waist: [0.355, 0.265], seat: [0.35, 0.245], belly: 0.085, neck: 0.128, neckLength: 0.042, upperArm: 0.096, thigh: 0.158, foot: 0.262 };
const cane: Stick = { kind: "cane", long: 0.92, hand: 0.89, out: 0.34, ahead: 0.17 };
const moves = gentlemanMoves(cane, build);

const gentleman: MadeFigure = {
  id: "gentleman",
  name: "Gentleman",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "road"],
  height,
  references: [
    from("lordAndGuard", "The lord's outline beside a farmer's: broader, upright, his long coat open over his belly, and a hat with a brim"),
  ],
  changed: "The tall hat is a low round one, and the coat ends at the knee and is cut closer.",
  guessed: "The round hat, the narrow trousers, the waistcoat and the cane, from what such men commonly wore about 1900. His build, the colours, his moustache, how he walks and all he does.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 1.02, lift: 0.34, swing: 0.5, armOut: 13, elbows: 0.4, sway: 0.01, roll: 1.4, apart: 0, toeOut: 19, lean: -4, chin: -5 },
    moves,
    stick: cane,
    hangs: { hem: 0.5, flare: 0.065, full: 0.008 },
    wears: [
      ...BARE,
      { piece: "hair", under: true, thick: 0.04 },
      { piece: "moustache" },
      ...frockCoat("woolDark", "woolGrey"),
      { piece: "trousers", of: "woolGrey", ease: 0.005, to: 0.97, slim: true },
      { piece: "shoes", of: "leatherBlack" },
      { piece: "hat", of: "woolDark", hard: true, brim: 0.04, crown: 0.125 },
    ],
  },
};

export default [gentleman];
