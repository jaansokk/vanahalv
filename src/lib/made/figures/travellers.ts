// Two travellers, old bearded men in long plain undyed coats, with staffs and small bundles on their
// backs. They are angels, and nobody who meets them can tell, so nothing about them is strange: no
// wings, no light, no fine cloth. The one hint is how still and upright the first of them is, and
// how long and straight both coats fall.

import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { traveller } from "../../figures/oldMoves";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, coat, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const settings = ["house", "yard", "village", "forest", "road"] as const;
const references = [
  from("oldMenTalking", "The long pale beard, and the long dark coats that fall straight from the shoulders"),
  from("oldMenSitting", "The staff, a long thin branch with its bark off, taller than its owner's shoulder"),
] as const;

const upright: Build = { ...MAN_BUILD, height: 1.78, heads: 7.6, legs: 0.52, shoulders: 0.325, chest: [0.29, 0.205], waist: [0.27, 0.2], seat: [0.305, 0.205], neck: 0.104, neckLength: 0.064, upperArm: 0.08, thigh: 0.146 };
const tallStaff: Stick = { kind: "staff", long: 1.62, hand: 1.08, out: 0.36, ahead: 0.25 };
const tallMoves = traveller(tallStaff, upright);

const tall: MadeFigure = {
  id: "traveller-tall",
  name: "Tall traveller",
  category: "character",
  kind: "human",
  settings,
  height: 1.78,
  references,
  changed: "The coat is undyed, and reaches the ankles. The staff is straighter than the one in the photograph.",
  guessed: "Who he is: no source shows such a traveller. His build, his long hair, the bundle, the colours, how he walks and all he does.",
  moves: movesOf(tallMoves),
  design: {
    build: upright,
    manner: { ...PLAIN, step: 1.02, lift: 0.22, swing: 0.3, armOut: 8, elbows: 0.3, sway: 0.002, roll: 0.5, apart: -0.01, toeOut: 4, lean: 0, chin: 0, flat: 0.2 },
    moves: tallMoves,
    stick: tallStaff,
    hangs: { hem: 0.12, flare: 0.026, full: 0.004, straight: true },
    wears: [
      ...BARE,
      { piece: "hair", of: "hairWhite", falls: true, thick: 0.045, nape: -0.62 },
      { piece: "beard", of: "hairWhite", long: 0.62, full: 0.08, off: 0.03 },
      ...coat("linenCoarse", 9, 0.024),
      { piece: "stockings", of: "linen" },
      { piece: "shoes", of: "bast", sole: "bast", bast: true },
      { piece: "bundle" },
    ],
  },
};

const stooped: Build = { ...MAN_BUILD, height: 1.71, heads: 7.3, legs: 0.505, shoulders: 0.33, chest: [0.305, 0.215], waist: [0.29, 0.21], seat: [0.32, 0.215], neck: 0.108, neckLength: 0.054, upperArm: 0.084, thigh: 0.15, stoop: 31, knees: 0.02 };
const bentStaff: Stick = { kind: "staff", long: 1.42, hand: 0.98, out: 0.35, ahead: 0.28 };
const bentMoves = traveller(bentStaff, stooped);

const bent: MadeFigure = {
  id: "traveller-bent",
  name: "Bent traveller",
  category: "character",
  kind: "human",
  settings,
  height: 1.68,
  references: [...references, from("oldManInHat", "The low crown of thick old felt, close to the head")],
  changed: "The coat is undyed, and reaches the ankles. The hat has lost its brim, and is a low cap.",
  guessed: "Who he is: no source shows such a traveller. His build, the bundle, the colours, how he walks and all he does.",
  moves: movesOf(bentMoves),
  design: {
    build: stooped,
    manner: { ...PLAIN, step: 0.82, lift: 0.22, swing: 0.4, armOut: 11, sway: 0.018, roll: 1, apart: 0.02, toeOut: 10, lean: 1, chin: 2, flat: 0.35 },
    moves: bentMoves,
    stick: bentStaff,
    hangs: { hem: 0.14, flare: 0.03, full: 0.004, straight: true },
    wears: [
      ...BARE,
      { piece: "hair", of: "hairWhite", under: true, falls: true, nape: -0.62 },
      { piece: "beard", of: "hairWhite", long: 0.42, full: 0.09, off: 0.03 },
      ...coat("woolCoarse", 8, 0.026),
      { piece: "stockings", of: "linen" },
      { piece: "shoes", of: "bast", sole: "bast", bast: true },
      { piece: "feltCap", of: "woolGrey" },
      { piece: "bundle", size: 0.135 },
    ],
  },
};

export default [tall, bent];
