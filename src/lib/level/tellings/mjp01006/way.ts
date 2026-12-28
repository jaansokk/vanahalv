// What the level's scenes share: where one hands Elli over to the next, and how the light goes. She walks towards +x all the way.

import type { LightDef } from "@vanahalv/level";

/**
 * The seams between the scenes, along x. At each the road runs through z 0 at height 0, and the ground
 * is flat and clear for 5 m to either side of it.
 */
export const SEAM = {
  /** From the road beyond the camp to the pond, seen from above on both sides. */
  pond: 76,
  /** From the pond to the clearing, seen from above on both sides. */
  clearing: 97,
  /** From the clearing, seen from above, to the brow over the valley, seen from the side: a turn over 118.5 to 125.5. */
  brow: 122,
  /** From the lake's shore, seen from the side, to the smithy's yard, seen from above: a turn over 188.5 to 195.5. */
  yard: 192,
} as const;

/** The road, from edge to edge, in metres. */
export const ROAD = 2.4;


/**
 * The light, by story event: evening from the bridge to the valley, whose light casts no shadows, and
 * night at the lake and the smithy. One slow change in all (Jaan, 28 December 2026). A sunset comes
 * before evening in the day's order, so after it a low sun would look like a sunrise.
 */
export const LIGHTS: readonly LightDef[] = [
  { id: "nightfall", time: "night", active: (ctx) => ctx.world.facts.alone === true },
];
