// What Elli wears, as a trial of the character's design (./figure.ts): today's dark coat, trousers
// and boots, or a nightgown and boots, for a child who walks through the tales she was read in her
// sleep. Either is painted onto the bare body by where a point is in its rest pose. On the grown
// body and a reshaped one the nightgown is a garment over that paint: cut to the body from her neck
// to below her knees (./gown.ts), hung so that her legs push it out (./drape.ts), with loose sleeves
// (./sleeves.ts) and wellington boots (./wellies.ts) in place of painted ones. On a child's own body
// (./childMesh.ts) it is a skirt from her chest down, cut here as hoops and skinned to her trunk and
// thighs, and her sleeves and her boots are painted. Placeholders, like the clothing before them: no
// garment is from a pack or a model, and neither is Seto dress.

import { BufferAttribute, BufferGeometry } from "three";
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

/** The lines a body is painted by, which are its own: a body that is not the grown one brings its own. */
export type PaintLines = Pick<Paint, "waist" | "bootTop" | "neck" | "wrist">;

/**
 * One hoop's size: its height, and how far it stands out to the side, in front and behind, from its
 * middle. `middle` is where that lies front to back: over her feet unless a body says otherwise.
 */
export interface HoopSize {
  y: number;
  side: number;
  front: number;
  back: number;
  middle?: number;
}

/**
 * One hoop of the nightgown's skirt, in the rest pose of the body it hangs on: its size, and which
 * bones it follows. `legs` is the share that follows her thighs, the left side her left and the right
 * her right, so the skirt swings with her stride; the rest follows `bones`.
 */
export interface Hoop extends HoopSize {
  bones: readonly (readonly [string, number])[];
  legs: number;
}

/**
 * The skinned skirt at the grown body's sizes, from under her arms to below her knees, as trial
 * values: it hangs from her chest and widens evenly. A child's own mesh brings her own sizes to it
 * (`hoopsAt`), and is all that wears it.
 */
export const HOOPS: readonly Hoop[] = [
  // The top hoop lies inside her chest, so the skirt comes out of the painted bodice without a rim.
  { y: 1.37, side: 0.128, front: 0.07, back: 0.1, bones: [["spine_03", 0.8], ["spine_02", 0.2]], legs: 0 },
  { y: 1.29, side: 0.156, front: 0.112, back: 0.124, bones: [["spine_03", 0.5], ["spine_02", 0.5]], legs: 0 },
  { y: 1.18, side: 0.172, front: 0.124, back: 0.134, bones: [["spine_02", 0.6], ["spine_01", 0.4]], legs: 0 },
  { y: 1.05, side: 0.196, front: 0.136, back: 0.156, bones: [["spine_01", 0.4], ["pelvis", 0.6]], legs: 0 },
  { y: 0.9, side: 0.236, front: 0.152, back: 0.19, bones: [["pelvis", 1]], legs: 0.3 },
  { y: 0.72, side: 0.262, front: 0.172, back: 0.206, bones: [["pelvis", 1]], legs: 0.6 },
  { y: 0.56, side: 0.278, front: 0.19, back: 0.22, bones: [["pelvis", 1]], legs: 0.72 },
  { y: 0.44, side: 0.288, front: 0.202, back: 0.23, bones: [["pelvis", 1]], legs: 0.75 },
];

/** How many points go round each hoop. */
const AROUND = 32;
/** How far either side of the grown body's middle the skirt goes from following one thigh to the other. */
export const BETWEEN = 0.07;

/** The bones the skirt follows. Each must be in the skeleton it is bound to. */
export const GOWN_BONES: readonly string[] = ["spine_03", "spine_02", "spine_01", "pelvis", "thigh_l", "thigh_r"];

/** Where the skirt's hem hangs, in the grown body's rest pose. */
export const HEM = HOOPS[HOOPS.length - 1]!.y;

/**
 * The grown body's hoops at another body's sizes, one for one: the same bones and the same shares,
 * so the skirt hangs and swings the same way on a body with its own measures.
 */
export function hoopsAt(sizes: readonly HoopSize[]): Hoop[] {
  return HOOPS.map((hoop, i) => ({ ...hoop, ...(sizes[i] ?? {}) }));
}

/**
 * The nightgown's skirt as a skinned mesh's geometry, for a skeleton whose bones `indexOf` numbers by
 * name. It is open at the top and at the hem, so it is drawn on both sides. `hoops` and `between`
 * are the grown body's unless the body it hangs on brings its own.
 */
export function gownGeometry(indexOf: (bone: string) => number, hoops: readonly Hoop[] = HOOPS, between = BETWEEN): BufferGeometry {
  const count = hoops.length * AROUND;
  const position = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  hoops.forEach((hoop, h) => {
    for (let a = 0; a < AROUND; a++) {
      const angle = (a / AROUND) * Math.PI * 2;
      const x = Math.sin(angle) * hoop.side;
      const z = (hoop.middle ?? 0) + Math.cos(angle) * (Math.cos(angle) >= 0 ? hoop.front : hoop.back);
      const v = h * AROUND + a;
      position.set([x, hoop.y, z], v * 3);
      const t = Math.min(1, Math.max(0, (x + between) / (2 * between)));
      const left = t * t * (3 - 2 * t);
      const weights: [string, number][] = hoop.bones.map(([bone, share]) => [bone, share * (1 - hoop.legs)]);
      weights.push(["thigh_l", hoop.legs * left], ["thigh_r", hoop.legs * (1 - left)]);
      const kept = weights.filter(([, w]) => w > 0).slice(0, 4);
      const total = kept.reduce((sum, [, w]) => sum + w, 0);
      kept.forEach(([bone, w], i) => {
        skinIndex[v * 4 + i] = indexOf(bone);
        skinWeight[v * 4 + i] = w / total;
      });
    }
  });
  const index: number[] = [];
  for (let h = 0; h < hoops.length - 1; h++) {
    for (let a = 0; a < AROUND; a++) {
      const next = (a + 1) % AROUND;
      const [p, q, r, s] = [h * AROUND + a, h * AROUND + next, (h + 1) * AROUND + a, (h + 1) * AROUND + next];
      index.push(p, r, q, q, r, s);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(skinWeight, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
