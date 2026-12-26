// The other witch: an old woman with a hump, who goes slowly and unevenly on a gnarled stick. Her head
// hangs before her shoulders, not much higher than the hump, and her headscarf is set back so that her long
// nose and her chin show from the side. All that is strange is in her shape, which has to be known by its
// outline alone, where ./witch.ts is one whom nobody can tell from another old woman. Her clothes are anybody's, worn and dark, and nothing of them is Seto dress.

import type { Build } from "../../figures/frame";
import type { Stick } from "../../figures/held";
import { humpedWitchMoves } from "../../figures/oldMoves";
import { from } from "../../figures/sources";
import { WOMANLY, WOMAN_BUILD, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

/** As she stands, bent. */
const height = 1.37;
const build: Build = { ...WOMAN_BUILD, height: 1.63, heads: 7.1, legs: 0.5, shoulders: 0.285, chest: [0.27, 0.205], waist: [0.26, 0.205], seat: [0.32, 0.22], bust: 0, neck: 0.09, neckLength: 0.055, upperArm: 0.07, thigh: 0.126, arm: 0.54, stoop: 72, knees: 0.05, tilt: 9, droop: 42, hump: { high: 0.075, aside: -0.025 }, nose: 0.15, chin: 0.15 };
const stick: Stick = { kind: "gnarled", long: 1, hand: 0.745, out: 0.33, ahead: 0.38 };
const moves = humpedWitchMoves(stick, build);
const JACKET = { folds: 7, deep: 0.014, at: 0.04 };

const witchHumped: MadeFigure = {
  id: "witch-humped",
  name: "Witch with a hump",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    from("oldWomanDrawn", "The deep stoop from the hips, the head carried low and forward, the long jacket over the skirt, and the skirt falling plumb, all in one worn dark cloth"),
    { title: "A cartoon of a witch, supplied by the owner of this project, its title and the page it is on not known", maker: "maker not stated", year: "undated", collection: "Õhtuleht", url: "https://p.ohtuleht.ee/webp/48/i/000081/7d4b3ce5-315d-4a54-bb49-500c71ce9004.jpg", licence: "none stated", took: "The general idea only: a hump under the headscarf, and a long nose and chin. Nothing of the drawing itself" },
  ],
  changed: "More bent, with a hump that comes nearly as high as her head, one shoulder higher, and with a stick. Her nose and chin are longer than in life. The scarf is set back off her face, and lies over the hump. No ornament and no detail of Seto dress.",
  guessed: "The gnarled stick, her build, how large the hump, the nose and the chin are, the crooked hems, the colours, how she limps and all she does.",
  status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...WOMANLY, step: 0.6, lift: 0.18, swing: 0.4, armOut: 10, sway: 0.034, roll: 1, apart: 0.02, toeOut: 9, lean: 2, chin: 7, flat: 0.55, limp: 1, slow: 1.5 },
    moves,
    stick,
    hangs: { hem: 0.2, flare: 0.06, full: 0.02, straight: true },
    wears: [
      { piece: "head" },
      { piece: "hands", bony: true },
      { piece: "hair", of: "beard", under: true, thick: 0.018 },
      { piece: "hanging", of: "woolDark", folds: 13, deep: 0.05, askew: { by: 0.08, way: 2.6 } },
      { piece: "bodice", of: "woolBrown", ease: 0.034, loose: 1, belted: false, collar: 0, into: JACKET },
      { piece: "sleeves", of: "woolBrown", ease: 0.026, full: 0.036, cuff: false },
      { piece: "hanging", of: "woolBrown", ...JACKET, to: 0.34, askew: { by: 0.05, way: 2.9 } },
      { piece: "stockings" },
      { piece: "shoes", of: "leatherBlack" },
      { piece: "headscarf", of: "woolDark", back: 0.1, off: 0.036 },
    ],
  },
};

export default [witchHumped];
