// A soldier of the years before 1917: a long grey greatcoat belted at the waist, a stiff peaked cap,
// high boots, and a long rifle slung from the left shoulder, its bayonet over his head. No badge,
// number, medal or shoulder strap, so he is of no one army.

import { soldier as soldierMoves } from "../../figures/courtMoves";
import type { Build } from "../../figures/frame";
import { from } from "../../figures/sources";
import { BARE, MAN_BUILD, PLAIN, greatcoat, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";

const height = 1.75;
const build: Build = { ...MAN_BUILD, height, heads: 7.3, shoulders: 0.35, chest: [0.325, 0.23], waist: [0.29, 0.215], seat: [0.33, 0.225], neck: 0.114 };
const moves = soldierMoves(build);

const soldier: MadeFigure = {
  id: "soldier",
  name: "Soldier",
  category: "character",
  kind: "human",
  settings: ["house", "yard", "village", "forest", "road"],
  height,
  references: [
    { title: "Sõdur valvepostil, kasarmu ees (AM N 5643:276)", maker: "maker not stated", year: "about 1900 to about 1910", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2073433", licence: "none stated", took: "The greatcoat's length to the middle of the calf, the belt, and the rifle slung from the left shoulder with its bayonet over the head" },
    from("twoSoldiers", "The turned-down collar, the front lying over to the right, and the wide sleeves with turned-back cuffs"),
  ],
  changed: "No badges, buttons, straps or pouches. The rifle and its bayonet are thicker than life, and the bayonet is shorter.",
  guessed: "His build, how the coat falls behind, the sword and all he does.",
  moves: movesOf(moves),
  design: {
    build,
    manner: { ...PLAIN, step: 1.12, lift: 0.42, swing: 0.62, armOut: 13, elbows: 0.2, sway: 0.006, roll: 1, apart: -0.005, toeOut: 9, lean: 0, chin: -2 },
    moves,
    armed: true,
    hangs: { hem: 0.31, flare: 0.1, full: 0.02 },
    wears: [...BARE, { piece: "hair", under: true }, ...greatcoat("coatGrey"), { piece: "trousers", of: "woolDark", to: 0.8, tucked: true }, { piece: "shoes", of: "leatherBlack", shaft: 0.78 }, { piece: "cap", of: "coatGrey", stiff: true }],
  },
};

export default [soldier];
