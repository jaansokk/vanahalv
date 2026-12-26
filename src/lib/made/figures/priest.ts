// A village priest as his people met him on the road: a plain dark cassock to the ground, wide in the
// sleeve, long hair to the collar, a full beard and a low plain cap. No cross, vestment or ornament.

import { priest as priestMoves } from "../../figures/courtMoves";
import type { Build } from "../../figures/frame";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, coat, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.74;
const build: Build = { ...MAN_BUILD, height, heads: 7, chest: [0.345, 0.25], waist: [0.35, 0.27], seat: [0.36, 0.26], belly: 0.05, neck: 0.125 };
const moves = priestMoves();

const priest: MadeFigure = {
  id: "priest",
  name: "Village priest",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "field", "road"],
  height,
  references: [
    from("villagePriest", "The plain dark cassock to the ground with wide sleeves, and the long hair. How the beard slants up over the cheek with a soft edge and joins the hair, and how the moustache goes on past the corners of the mouth"),
    from("priestPortrait", "The outline of the beard from the front: widest under the jaw, wider than the face, and narrowing to a wavy end on the chest"),
    from("priestWithBroadBeard", "The beard's end in uneven points, and its sides that stay broad"),
    from("priestWithGrizzledBeard", "The beard going grey, darkest round the mouth"),
    from("peasantInProfile", "The beard from the side: nearly straight down from the lip, filled in under the jaw, in clumps of hair"),
  ],
  changed: "Every cross, belt and ornament is left out, and the sleeves are narrower at the hand. The beard is put together from several men's, and is like none of theirs.",
  guessed: "The low cap, his build, his age, the colour of his hair and beard, how he walks and all he does. That he lifts his cassock to run.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 0.94, lift: 0.3, swing: 0.45, armOut: 16, elbows: 0.35, sway: 0.014, roll: 1.8, apart: 0.005, toeOut: 12, lean: 0, chin: 2 },
    moves,
    hangs: { hem: 0.05, flare: 0.12, full: 0.03 },
    wears: [
      ...BARE,
      { piece: "hair", under: true, falls: true, thick: 0.05, nape: -0.74 },
      { piece: "mouth" },
      { piece: "fullBeard", of: "hairGreying", dark: "beardBrown", long: 0.72, full: 0.14, off: 0.026, tufts: [[-0.7, 0.94], [-0.36, 1.03], [-0.1, 1.08], [0.3, 1], [0.66, 0.95]], seed: 7 },
      ...coat("woolDark", 9, 0.03).map((w) => (w.piece === "sleeves" ? { ...w, full: 0.05 } : w)),
      { piece: "trousers", of: "woolDark", to: 0.8, tucked: true },
      { piece: "shoes", of: "leatherBlack", shaft: 0.6 },
      { piece: "feltCap", of: "woolDark", soft: true },
    ],
  },
};

export default [priest];
