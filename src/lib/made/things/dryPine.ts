// A pine long dead that still stands in its wood: bare, grey, its top broken off, with the stubs of its
// limbs all the way up and one limb left whole, low enough for whatever sits on it to be seen.

import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { branch, ease, grown, mix, plus, sprout, thickness, wooden, type Branch } from "../growing";
import { merged, type Drawn, type V3 } from "../kit";
import { trunk, type Root } from "./trees";

const LINE: V3[] = [[0, -0.25, 0], [0.01, 0.5, 0.01], [-0.02, 1.2, 0.03], [-0.07, 2, 0.02], [-0.05, 2.9, -0.03], [0.02, 3.8, -0.06], [0.05, 4.7, -0.02], [0.02, 5.5, 0.03]];
const TALL = 5.75;
/** Its roots are under the moss: they only widen its foot. */
const ROOTS: readonly Root[] = [[0.5, 0.75, 0.13], [1.9, 0.6, 0.1], [3.3, 0.8, 0.14], [4.8, 0.65, 0.11]];
const thick = (t: number) => mix(0.17, 0.135, ease(0, 0.2, t)) * mix(1, 0.5, ease(0.2, 1, t));

/** The limb that is left, along +x: out, a little down, and level where something can sit. */
const LIMB: V3[] = [[-0.05, 1.98, 0.02], [0.25, 2.05, 0.04], [0.55, 2.03, 0.01], [0.85, 2, 0.02], [1.15, 1.995, 0.05], [1.45, 2.05, 0.02], [1.7, 2.17, 0.07], [1.86, 2.32, 0.05]];
const limb = branch(LIMB, 0.066, 0.016, 1, 0.14);
/** Where it is sat on: from the trunk, along +x, and how high its top is there. */
export const PERCH = { x: 1, y: 2 + thickness(limb, 0.52) - 0.008 } as const;

function pine(): Drawn[] {
  const random = mulberry32(4107);
  const at = (y: number): V3 => {
    const i = Math.max(1, LINE.findIndex((p) => p[1] >= y));
    const [a, b] = [LINE[i - 1]!, LINE[i]!];
    const t = (y - a[1]) / (b[1] - a[1]);
    return [mix(a[0], b[0], t), y, mix(a[2], b[2], t)];
  };
  // What is left of the others: short and broken off low down, and longer higher up.
  const others: Branch[] = ([[1.15, 2.2, 0.3], [1.55, 4.4, 0.24], [2.45, 3.5, 0.5], [2.75, 1.1, 0.36], [3.15, 5.2, 0.62], [3.45, 2.6, 0.85], [3.8, 0.2, 0.7], [4.1, 4, 0.8], [4.45, 1.6, 0.6], [4.75, 5.6, 0.5], [5.05, 3.1, 0.42], [5.3, 0.7, 0.36]] as const)
    .map(([y, turn, long], i) => branch(grown(at(y), [Math.cos(turn), 0.22 + 0.03 * i, Math.sin(turn)], long, random, { crook: 0.2, lift: 0.12, steps: 4 }), 0.034, 0.012, 1, 0.12, i % 3 !== 2));
  const twigs = [
    // None grow up where something sits.
    ...sprout(branch(LIMB.slice(5), 0.03, 0.014, 1, 0.03), random, { count: 5, from: 0.1, angle: [0.5, 1], long: 0.7, thick: 0.5, tip: 0.006, crook: 0.25, lift: 0.2, up: 0.9 }),
    branch(grown(plus(LIMB[2]!, [0, -0.02, 0]), [0.5, -0.25, 0.8], 0.42, random, { crook: 0.25, steps: 4 }), 0.016, 0.006, 2, 0.04),
    ...others.filter((b) => b.long > 0.55).flatMap((b) => sprout(b, random, { count: 3, from: 0.4, angle: [0.5, 1], long: 0.5, thick: 0.5, tip: 0.006, crook: 0.25, lift: 0.2, up: 0.8 })),
  ];
  // The top, snapped: a few long splinters.
  const top = LINE[LINE.length - 1]!;
  const splinters = [0.3, 2.2, 4.1].map((a, i) => branch([plus(top, [Math.cos(a) * 0.035, -0.22, Math.sin(a) * 0.035]), plus(top, [Math.cos(a) * 0.045, 0.06, Math.sin(a) * 0.045]), plus(top, [Math.cos(a) * 0.05, 0.16 + 0.09 * i, Math.sin(a) * 0.05])], 0.034, 0.005, 1, 0.05));
  return [
    {
      surface: "barkGrey",
      geometry: merged([
        trunk(LINE, thick, TALL, ROOTS, { sides: 34, steps: 34, ridges: 9, deep: 0.07, seed: 44, spread: 0.95, high: 0.17 }),
        wooden(limb, 21, 12, 22),
        ...others.map((b, i) => wooden(b, i + 40, 6, 5)),
        ...twigs.map((b, i) => wooden(b, i + 80, 4, 4)),
        ...splinters.map((b, i) => wooden(b, i + 140, 5, 4)),
      ]),
    },
  ];
}

const dryPine: MadeThing = {
  id: "dry-pine",
  name: "Dead pine with one bare limb",
  category: "foliage",
  settings: ["forest", "water"],
  draw: pine,
  // Its trunk. The limb is over everybody's head but a grown person's who jumps.
  body: [{ at: [0, 1.4, 0], size: [0.34, 2.8, 0.34] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a pine that has died standing and lost its bark and its top, as they do in old woods. Its limb is lower and longer than most would keep, so that a bird on it is seen from the way.",
};

export default [dryPine];
