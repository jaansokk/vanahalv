// A child's own body: the second way she is made in the trial of the character's design
// (./figure.ts). Not the grown body reshaped (./reshape.ts) but a child's mesh for each age, built
// by scripts/build-child-models.mjs from MakeHuman's CC0 base mesh onto our rig, so the same clips
// and the same hair fit her. She is built at her height, so nothing scales her. Each model brings
// what the game measures from her in its scene's extras, in metres, in the pose she is modelled in:
// MakeHuman's, with her arms lowered. Here those measures are read and turned into what her figure
// needs. Pure, so it can be tested.

import { Bone, type Object3D } from "three";
import type { FigureId, Outfit } from "./figure";
import { HOOPS, PAINT, hoopsAt, type Hoop, type HoopSize, type Paint, type PaintLines } from "./outfit";
import type { Reshape } from "./reshape";

/** The children, who alone have a body of their own. */
export type ChildId = Exclude<FigureId, "adult">;

/** Each child's own model in assets/elli/. */
export const CHILD_FILE: Readonly<Record<ChildId, string>> = Object.freeze({
  "child-10": "elli-child-10.glb",
  "child-8": "elli-child-8.glb",
  "child-6": "elli-child-6.glb",
});

/** What a child's own model says of her. */
export interface Measures {
  /** Her standing height. */
  height: number;
  /** How high a clip holds her hips for her soles to be on the ground, as a share of how high it holds the grown body's. */
  hips: number;
  /** How high her hips' joint is above her soles. */
  hipHeight: number;
  /** How high her head's joint is, and the top of her head. */
  head: number;
  crown: number;
  /** The lines each outfit is painted by on her. */
  paint: Record<Outfit, PaintLines>;
  /** The nightgown's hoops on her, and how far either side of her middle its skirt goes from following one thigh to the other. */
  hoops: HoopSize[];
  between: number;
  /** How the hair, made for the grown head, is laid on hers: a scale and a place, in her head bone's frame. */
  hair: { scale: [number, number, number]; offset: [number, number, number] };
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isNumbers = (v: unknown, count: number): boolean => Array.isArray(v) && v.length === count && v.every(isNumber);
const hasNumbers = (v: unknown, keys: readonly string[]): boolean => typeof v === "object" && v !== null && keys.every((key) => isNumber((v as Record<string, unknown>)[key]));

const LINES = ["waist", "bootTop", "neck", "wrist"] as const;
const SIZES = ["y", "side", "front", "back", "middle"] as const;

/** The measures a loaded model brings, or null where it brings none that hold together: then it is not a child's own body. */
export function measuresOf(model: Object3D): Measures | null {
  const m = model.userData.measures as Partial<Measures> | undefined;
  if (!m || !hasNumbers(m, ["height", "hips", "hipHeight", "head", "crown", "between"])) return null;
  if (!m.paint || !(Object.keys(PAINT) as Outfit[]).every((outfit) => hasNumbers(m.paint![outfit], LINES))) return null;
  if (!Array.isArray(m.hoops) || m.hoops.length !== HOOPS.length || !m.hoops.every((hoop) => hasNumbers(hoop, SIZES))) return null;
  if (!m.hair || !isNumbers(m.hair.scale, 3) || !isNumbers(m.hair.offset, 3)) return null;
  return m as Measures;
}

/**
 * What stands her own body in the figure's place: nothing reshapes it and nothing scales it, and the
 * clips hold her hips where her own legs reach the ground from.
 */
export function ownPlan(measures: Measures): Reshape {
  return { scale: 1, bones: new Map(), hips: measures.hips };
}

/** An outfit as it is painted on her: its colours, by her own lines. How wide her neckline is, is a line of the grown body's, so she is without it. */
export function ownPaint(measures: Measures, outfit: Outfit): Paint {
  const { neckWide: _, ...paint } = PAINT[outfit];
  return { ...paint, ...measures.paint[outfit] };
}

/** The nightgown's hoops on her: the grown body's bones and shares, at her own sizes. */
export function ownHoops(measures: Measures): Hoop[] {
  return hoopsAt(measures.hoops);
}

/**
 * A bone under her head for the hair to follow in the head bone's place. The hair is made for the
 * grown head, about that head's joint. Hers is another size, and its joint sits elsewhere in her
 * skull, so the bone carries the scale and the place that lay the hair on her.
 */
export function hairBone(head: Object3D, fit: Measures["hair"]): Bone {
  const bone = new Bone();
  bone.name = "hair";
  bone.position.fromArray(fit.offset);
  bone.scale.fromArray(fit.scale);
  head.add(bone);
  return bone;
}
