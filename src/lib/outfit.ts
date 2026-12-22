// What Elli wears, as a trial of the character's design (./figure.ts): today's dark coat, trousers
// and boots, or a nightgown and boots, for a child who walks through the tales she was read in her
// sleep. Either is painted onto the bare body by where a point is in its rest pose. On the grown
// body and a reshaped one the nightgown is a garment over that paint: cut to the body from her neck
// to below her knees (./gown.ts), hung so that her legs push it out (./drape.ts), with loose sleeves
// (./sleeves.ts) and wellington boots (./wellies.ts) in place of painted ones. Placeholders, like the
// clothing before them: no garment is from a pack or a model, and neither is Seto dress.

import type { Outfit } from "./figure";

/** A colour as the body's shader takes it: linear red, green and blue. */
export type Rgb = readonly [number, number, number];

/** How the body is painted, in the grown body's rest pose and its own units. */
export interface Paint {
  /** What covers her trunk and arms. */
  top: Rgb;
  /** What covers her legs, below `waist` and above her boots. */
  legs: Rgb;
  boots: Rgb;
  skin: Rgb;
  /** The height at which her top gives way to what covers her legs. */
  waist: number;
  /** How high her boots come. */
  bootTop: number;
  /** Bare above this height: her neck and head. */
  neck: number;
  /** How far from her middle her neckline reaches, where her shoulders beyond it are covered however high they are. Left out, all of her above `neck` is bare. */
  neckWide?: number;
  /** Bare beyond this distance from her middle, along her arms: her hands. */
  wrist: number;
  /** Nothing of her is drawn below this height, where real boots hold her feet (./wellies.ts). Left out, all of her is drawn. */
  hidden?: number;
}

const SKIN: Rgb = [0.56, 0.46, 0.39];

export const PAINT: Readonly<Record<Outfit, Paint>> = Object.freeze({
  dark: { top: [0.105, 0.078, 0.052], legs: [0.032, 0.031, 0.036], boots: [0.018, 0.014, 0.012], skin: SKIN, waist: 0.8, bootTop: 0.17, neck: 1.475, wrist: 0.645 },
  // Bare legs under the skirt, and boots to the calf. The gown is a worn, unbleached white, paler
  // and cooler than her skin so the two read apart.
  nightgown: { top: [0.6, 0.585, 0.545], legs: SKIN, boots: [0.05, 0.034, 0.024], skin: SKIN, waist: 0.8, bootTop: 0.3, neck: 1.435, neckWide: 0.085, wrist: 0.625 },
});

/**
 * An outfit as it is painted under real boots, whose inside begins at `hidden`: no boots are
 * painted, so her leg is bare where it goes into a boot, and nothing of her is drawn below `hidden`.
 */
export function booted(paint: Paint, hidden: number): Paint {
  return { ...paint, bootTop: -1, hidden };
}

/** The nightgown's cloth. */
export const GOWN: Rgb = PAINT.nightgown.top;
