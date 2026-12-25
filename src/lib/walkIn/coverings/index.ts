// The roof coverings a building can take: thatch, shingle and plank, each in a file of its own. A
// level picks one for each of its locations, so every building there has the same.

import type { BufferGeometry } from "three";
import type { Point, Roof } from "../../buildings";
import type { SurfaceName } from "../surfaces";
import { plank } from "./plank";
import { shingle } from "./shingle";
import { thatch } from "./thatch";

export type Covering = "thatch" | "shingle" | "plank";

/** Geometry in one of the buildings' surfaces. */
export interface Drawing {
  surface: SurfaceName;
  geometry: BufferGeometry;
}

/** One sloping face, by its corners: along its eave from left to right seen from outside, then along its top from right to left. */
export type SlopeFace = readonly [Point, Point, Point, Point];

export interface CoveringMaker {
  /** A whole roof over its laths: every face, with its eaves, ridge, hips and verges finished, and seen from below too. */
  roof: (roof: Roof) => Drawing[];
  /** One face by itself, as a lean-to's or a gate's, finished at its eave and its two sides. */
  slope: (face: SlopeFace) => Drawing[];
}

export const COVERINGS: Readonly<Record<Covering, CoveringMaker>> = { thatch, shingle, plank };
export const COVERING_NAMES = Object.keys(COVERINGS) as Covering[];
export const isCovering = (value: unknown): value is Covering => COVERING_NAMES.includes(value as Covering);
