// Whole garments and everyday sets of them, made of the pieces (./clothes.ts, ./headwear.ts), so
// that a person's description stays short and two people's shirts are cut alike.

import type { SurfaceId } from "../made/surfaces";
import { PLAIN, type Manner } from "./tables";
import type { Build } from "./frame";
import type { MadeMove } from "../made/contract";
import type { Move } from "./moves";
import type { Worn } from "./person";

/** The bare parts everyone has. */
export const BARE: readonly Worn[] = [{ piece: "head" }, { piece: "hands" }];

/** A loose shirt worn outside the trousers, with a belt over it. Its tail hangs to the person's hem. */
export const shirt = (of: SurfaceId, more: { ease?: number; full?: number; belt?: SurfaceId } = {}): Worn[] => [
  { piece: "bodice", of, ease: more.ease ?? 0.02, loose: 1 },
  { piece: "sleeves", of, ease: more.ease ?? 0.014, full: more.full ?? 0.02 },
  { piece: "hanging", of, folds: 9, deep: 0.026 },
  { piece: "belt", of: more.belt ?? "leather" },
];

/** A straight jacket, unbelted, that hangs from the chest to the person's hem. */
const JACKET = { folds: 6, deep: 0.012, at: 0.008 };
export const jacket = (of: SurfaceId): Worn[] => [
  { piece: "bodice", of, ease: 0.02, loose: 1, belted: false, collar: 0.026, into: JACKET },
  { piece: "sleeves", of, ease: 0.02, full: 0.022, cuff: false },
  { piece: "hanging", of, ...JACKET },
];

/** A shirt worn loose outside the trousers without a belt, so that its front can be gathered up by the hem. */
const LOOSE = { folds: 8, deep: 0.016, at: 0.01 };
export const looseShirt = (of: SurfaceId, ease = 0.016): Worn[] => [
  { piece: "bodice", of, ease, loose: 1, belted: false, collar: 0.02, into: LOOSE },
  { piece: "sleeves", of, ease: 0.014, full: 0.024 },
  { piece: "hanging", of, ...LOOSE },
];

/** A waistcoat worn open over a shirt, down to the belt. */
export const waistcoat = (of: SurfaceId): Worn => ({ piece: "bodice", of, ease: 0.034, loose: 0.9, belted: false, open: 0.5, collar: 0 });

/** A long coat that falls straight from the shoulders to the person's hem, closed in front. */
export const coat = (of: SurfaceId, folds = 9, deep = 0.026): Worn[] => {
  const falls = { folds, deep, at: 0.024 };
  return [
    { piece: "bodice", of, ease: 0.026, loose: 1, belted: false, collar: 0.03, into: falls },
    { piece: "sleeves", of, ease: 0.022, full: 0.03, cuff: false },
    { piece: "hanging", of, ...falls },
  ];
};

/** The same worn open over other clothes, which it stands `out` metres off. */
export const openCoat = (of: SurfaceId, out = 0.024): Worn[] => {
  const falls = { folds: 7, deep: 0.022, at: 0.022 + out };
  return [
    { piece: "bodice", of, ease: 0.024 + out, loose: 1, belted: false, open: 0.42, into: falls },
    { piece: "sleeves", of, ease: 0.026, full: 0.03, cuff: false },
    { piece: "hanging", of, ...falls, parted: 0.42, open: 0.5 },
  ];
};

/** A gentleman's coat, cut to the body and open over a waistcoat and a white collar, down to the person's hem. */
export const frockCoat = (of: SurfaceId, waistcoat: SurfaceId): Worn[] => {
  const falls = { folds: 5, deep: 0.014, at: 0.028 };
  return [
    { piece: "bodice", of: "linenWhite", ease: 0.006, loose: 0.2, belted: false, collar: 0.036 },
    { piece: "bodice", of: waistcoat, ease: 0.014, loose: 0.5, belted: false, collar: 0 },
    { piece: "bodice", of, ease: 0.032, loose: 0.55, belted: false, open: 0.4, into: falls },
    { piece: "sleeves", of, ease: 0.016, full: 0.016, cuff: false },
    { piece: "hanging", of, ...falls, parted: 0.4, open: 0.62 },
    { piece: "collar", of, ease: 0.034, wide: 0.075, open: 0.42 },
  ];
};

/** A long heavy coat drawn in by a belt, one side of its front lying over the other, with a turned-down collar and wide cuffs. */
export const greatcoat = (of: SurfaceId): Worn[] => [
  { piece: "bodice", of, ease: 0.026, loose: 1 },
  { piece: "sleeves", of, ease: 0.022, full: 0.026, cuff: false },
  { piece: "hanging", of, folds: 8, deep: 0.03, at: 0.012 },
  { piece: "coatFront", of, ease: 0.026, out: 0.016 },
  { piece: "collar", of, ease: 0.026 },
  { piece: "cuffs", of },
  { piece: "belt", of: "leatherBlack", wide: 0.052, out: 0.026 },
];

/** A blouse with wide sleeves, and a long full skirt drawn in at the waist. */
export const blouse = (of: SurfaceId, full = 0.036): Worn[] => [
  { piece: "bodice", of, ease: 0.014, loose: 0.7 },
  { piece: "sleeves", of, ease: 0.02, full },
];
export const skirt = (of: SurfaceId): Worn[] => [{ piece: "hanging", of, folds: 13, deep: 0.05 }, { piece: "belt", of, wide: 0.032, out: 0.003 }];
export const apron = (of: SurfaceId, to = 0.84): Worn[] => [{ piece: "hanging", of, folds: 13, deep: 0.05, out: 0.011, front: 0.8, to }, { piece: "belt", of, wide: 0.022, out: 0.007 }];

/** A grown man and a grown woman of common size, for others to differ from. */
export const MAN_BUILD: Build = { height: 1.74, heads: 7.2, legs: 0.515, shoulders: 0.345, hips: 0.185, arm: 0.565, hand: 0.188, foot: 0.268, chest: [0.325, 0.225], waist: [0.295, 0.215], seat: [0.335, 0.225], neck: 0.118, neckLength: 0.05, upperArm: 0.094, thigh: 0.168 };
export const WOMAN_BUILD: Build = { height: 1.62, heads: 7.05, legs: 0.512, shoulders: 0.298, hips: 0.186, arm: 0.512, hand: 0.17, foot: 0.24, chest: [0.275, 0.205], waist: [0.245, 0.19], seat: [0.345, 0.225], bust: 0.024, neck: 0.1, neckLength: 0.054, upperArm: 0.084, thigh: 0.168 };

/** How someone goes in a long skirt: shorter steps, the feet lifted less, the arms clear of it. */
export const WOMANLY: Manner = { ...PLAIN, step: 1.05, lift: 0.28, armOut: 11, sway: 0.01 };

/** A person's movements as the gallery and a level know them: those everyone has, then their own. */
export function movesOf(own: Readonly<Record<string, Move>>): Record<string, MadeMove> {
  const all: Record<string, MadeMove> = { stand: { label: "Stand", loops: true }, walk: { label: "Walk", loops: true }, run: { label: "Run", loops: true } };
  for (const [id, { label, loops, lies, seat, arms, tool }] of Object.entries(own)) all[id] = { label, loops, ...(lies ? { lies } : {}), ...(seat ? { seat } : {}), ...(arms === true && !tool ? { arms } : {}), ...(arms && tool ? { onTheGo: true } : {}) };
  return all;
}

export { PLAIN };
