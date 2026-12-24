// The devil: a dead pollard willow that walks. He is charred wood on a person's skeleton, with roots
// for feet, arms that hang to his knees and end in roots, and a head that is a knot of wood on a
// stalk of its own, with one dark hollow and no face. He has none of what a devil in a picture book
// has: no clothes, horns, hooves, tail, fire or red eyes. What frightens is how nearly he is a tree.
//
// The ones with many heads are the same body, larger, with more stalks out of its top. In a level
// all of him is one dark tone, so the heads are placed to be counted by their outline: from the
// front and from above at an angle there is sky between every two of them.

import { DEAD, MANY } from "../../figures/deadMoves";
import type { Build } from "../../figures/frame";
import type { Move } from "../../figures/moves";
import type { Worn } from "../../figures/person";
import type { Manner } from "../../figures/tables";
import { WILLOWS } from "../../figures/sources";
import { PLAIN, movesOf } from "../../figures/wardrobe";
import type { MadeFigure } from "../contract";
import type { V3 } from "../kit";

const build: Build = { height: 2.34, heads: 8.5, legs: 0.43, shoulders: 0.48, hips: 0.21, arm: 0.8, hand: 0.3, foot: 0.36, chest: [0.53, 0.37], waist: [0.4, 0.31], seat: [0.43, 0.32], neck: 0.125, neckLength: 0.42, upperArm: 0.118, thigh: 0.22, tilt: 8 };
/** Slow, stiff and level, hardly swinging his arms, on feet that hardly leave the ground. */
const manner: Manner = { ...PLAIN, step: 0.9, lift: 0.3, swing: 0.25, armOut: 13, elbows: 0.4, sway: 0.03, roll: 3, apart: 0.02, toeOut: 6, lean: 3, chin: 6, flat: 0.55, bent: 12 };

interface Devil {
  id: string;
  name: string;
  height: number;
  build: Build;
  step?: number;
  heads: readonly Worn[];
  bole?: Partial<Worn & { piece: "bole" }>;
  moves: Readonly<Record<string, Move>>;
  scale?: number;
  changed: string;
  guessed: string;
}

const devil = ({ id, name, height, build, step = manner.step, heads, bole, moves, scale, changed, guessed }: Devil): MadeFigure => ({
  id,
  name,
  category: "character",
  // The other tone, the supernatural's, is blue beside a tree's.
  kind: "human",
  settings: ["house", "yard", "forest", "road"],
  height,
  references: WILLOWS,
  changed,
  guessed,
  moves: movesOf(moves),
  design: { build, manner: { ...manner, step }, moves, scale, wears: [{ piece: "bole", ...bole }, { piece: "boughs" }, { piece: "rootLegs" }, ...heads] },
});

const CHANGED = "The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man.";
const GUESSED = "All that is not a tree: no telling says what he looks like beyond the number of his heads. His size, how he stands and walks, and all he does.";

/** A larger body for more heads: `k` times as large as the one with one head, and thicker, its stalks starting `neck` metres up. */
const larger = (height: number, neck: number, k: number, wide: number): Build => {
  const [w, d] = [k * wide, k * wide];
  const both = ([a, b]: readonly [number, number]) => [a * w, b * d] as const;
  // The stalks turn about the trunk's top, so there is no neck.
  const [neckLength, heads] = [0.06, height / (height - neck - 0.06)];
  // Upright, or some of the heads would lean behind others.
  return { ...build, tilt: 0, height, heads, legs: (0.43 * 2.3 * k) / height, shoulders: build.shoulders * w, hips: build.hips * w, arm: build.arm * k, hand: build.hand * k, foot: build.foot * k ** 0.7, chest: both(build.chest), waist: both(build.waist), seat: both(build.seat), neckLength, upperArm: build.upperArm * w, thigh: build.thigh * w };
};

/** Heads on their stalks, each held in a way of its own. */
const fan = (size: number, thick: number, places: readonly V3[]): Worn[] =>
  places.map((at, i) => {
    const out = Math.sign(at[0]) * Math.min(1, Math.abs(at[0]) * 1.6);
    return { piece: "stalk", at, size: size * (1 + 0.1 * Math.sin(i * 2.4)), thick, bow: 0.09 + 0.05 * Math.sin(i * 2.2), plain: places.length > 3, sways: 0.55 + 0.15 * Math.sin(i * 1.7 + 0.6), tilt: [6 + 12 * Math.sin(i * 1.9), -16 * out + 8 * Math.sin(i * 2.9), 22 * out + 10 * Math.sin(i * 1.3)], seed: 41 + i * 5 } as const;
  });

const one = devil({ id: "devil", name: "Devil", height: 2.3, build, heads: [{ piece: "stalk" }], moves: DEAD(build), changed: CHANGED, guessed: GUESSED });

const small = devil({ id: "devil-small", name: "Shrunken devil", height: 0.4, build, scale: 0.4 / 2.3, step: 0.82, heads: [{ piece: "stalk" }], moves: {}, changed: CHANGED, guessed: "All but the tree: he is the one-headed devil, made as small as a cat." });

const MANY_GUESSED = `${GUESSED} How the heads stand, too.`;
const three = devil({
  id: "devil-three", name: "Devil with three heads", height: 2.5, build: larger(2.5, 1.7, 1.06, 1.04), step: 0.94, bole: { shoots: 4, stubs: 3, seed: 6 }, moves: MANY(26),
  heads: fan(0.31, 0.068, [[-0.44, 2.2, 0.12], [0.06, 2.33, -0.06], [0.5, 2.08, 0.18]]),
  changed: `${CHANGED} Three stalks instead of one.`, guessed: MANY_GUESSED,
});
const six = devil({
  id: "devil-six", name: "Devil with six heads", height: 2.8, build: larger(2.8, 1.9, 1.17, 1.05), step: 0.97, bole: { shoots: 2, stubs: 2, seed: 9 }, moves: MANY(28),
  heads: fan(0.27, 0.062, [[-0.5, 2.59, 0.16], [0.33, 2.2, -0.24], [0.16, 2.66, -0.24], [-0.12, 2.31, -0.01], [-0.81, 2.33, 0.36], [0.85, 2.23, 0.36]]),
  changed: `${CHANGED} Six stalks instead of one.`, guessed: MANY_GUESSED,
});
const twelve = devil({
  id: "devil-twelve", name: "Devil with twelve heads", height: 3.2, build: larger(3.2, 2.1, 1.3, 1.08), step: 1.02, bole: { shoots: 0, stubs: 2, seed: 12 }, moves: MANY(30),
  heads: fan(0.228, 0.052, [[-0.24, 3.04, 0.36], [-0.72, 3.0, -0.36], [0.03, 2.64, 0.08], [0.72, 3.0, -0.21], [-0.24, 2.34, 0.48], [-0.76, 2.6, 0.3], [1.01, 2.82, -0.36], [0.76, 2.35, -0.33], [-1.12, 2.62, 0.48], [0.28, 2.34, -0.06], [1.19, 2.38, 0.19], [0.29, 3.08, 0.03]]),
  changed: `${CHANGED} Twelve stalks instead of one.`, guessed: MANY_GUESSED,
});

export default [one, three, six, twelve, small];
