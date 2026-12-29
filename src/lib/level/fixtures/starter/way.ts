// What the scenes share: where one hands Elli over to the next, and how the light goes. Settle this
// before anybody writes a scene, and the scenes can be written side by side. She walks towards +x.

import type { LightDef } from "@vanahalv/level";

/** The seams between the scenes, along x. At each the ground is flat at height 0 and clear for 2.5 m to either side of z 0. */
export const SEAM = {
  /** From the field, seen from above, to the lane, seen from the side: a turn over 22.5 to 29.5. */
  lane: 26,
} as const;

/** The light, by story event and never by the clock. The level begins in the evening, as its `time` says. */
export const LIGHTS: readonly LightDef[] = [{ id: "nightfall", time: "night", active: (ctx) => ctx.world.facts.over === true }];
