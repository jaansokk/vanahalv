import type { Look } from "../GalleryPane";

// A made person. To be built with the first of them (../../lib/made/figures).

/** What a person is doing now, read each frame. */
export interface PersonMotion {
  /** One of its movements, by name. `stand`, `walk` and `run` follow `speed` when it moves. */
  does: string;
  /** How fast it goes, in metres a second. */
  speed: number;
  /** How far it is into a leap's pose, from 0 to 1. */
  leaps?: number;
  /** How much of it shows as it fades in or out, from 0 to 1. All of it by default. */
  shown?: number;
  /** Holds it at one moment of the movement, from 0 to 1, for a still. */
  at?: number;
}

export interface PersonProps {
  id: string;
  look: Look;
  /** How tall it stands here, in metres. */
  height: number;
  motion: () => PersonMotion;
}

export function Person(_: PersonProps) {
  return null;
}
