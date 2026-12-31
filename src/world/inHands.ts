// What companions bear, as it is drawn (../lib/level/bearing.ts): whose hands are where, written by
// each as it is posed, and where each thing is by now, in those hands or on its way to them or from
// them, written by ./HandedThings.tsx and read by the light it gives (./RoomLight.tsx).

import type { Matrix4, Object3D } from "three";
import type { Id } from "../lib/level/contract";
import type { InHands } from "../lib/level/roomLight";

/**
 * When in a frame the things in companions' hands are laid there, and then their light: after everything
 * that moves the companions, and before the frame is drawn, so that neither is ever a frame behind
 * them. The effects draw it at 1, so the renderer already leaves the drawing to them.
 */
export const HANDS_LATE = 0.4;
export const LIGHTS_LATE = 0.5;

/** A companion with something in its hands: what, how much of the companion shows, its figure, and where the thing is in that figure's own space. */
export interface Bearer {
  object: Id;
  shown: number;
  figure: Object3D;
  at: Matrix4;
}

/** By companion: what each has in its hands, or had last. */
export const bearers = new Map<Id, Bearer>();
/** By object: where each that companions bear is drawn now, while it is in their hands or on its way. */
export const handsNow = new Map<Id, InHands>();
