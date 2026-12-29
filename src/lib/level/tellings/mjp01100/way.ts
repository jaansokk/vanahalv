// What the level's scenes share: where one hands the children over to the next, and how the light goes.
// They set out from home on the right and walk towards -x, over the lake to the pale house on the
// left, whose door faces them as they come. Then the same way back.

import type { LightDef } from "@vanahalv/level";

/** Along x, from the house to the gate at home. At each the ground is flat at height 0. */
export const SEAM = {
  /** The bank on the house's side, and the one on the wood's. The lake lies between them, all along z. */
  farBank: 12,
  bank: 26,
  /** The middle of the lake, where the wood's location meets the clearing's. */
  middle: 19,
  /** As far as they can go back towards home before they have been over the lake. */
  hold: 57,
  /** The gate at home, a few steps from where they set out. */
  gate: 61,
} as const;

/** How far to either side Elli can wander, anywhere outdoors. */
export const WIDE = 10;

/** The middle of the house. Its front, with the door, faces +x. */
export const HOUSE = { x: -2, z: -2 } as const;
/** A spot by the middle of the house. */
export const by = (x: number, z: number, y?: number) => ({ x: HOUSE.x + x, z: HOUSE.z + z, ...(y === undefined ? {} : { y }) });

/** Sunset in the wood, evening once they walk up from the water, night after the first look at the keyhole. */
export const LIGHTS: readonly LightDef[] = [
  { id: "dusk", time: "evening", over: 25, active: (ctx) => ctx.solved("over-the-lake") },
  { id: "nightfall", time: "night", over: 25, active: (ctx) => ctx.solved("twig-shown") },
];
