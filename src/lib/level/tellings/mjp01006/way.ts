// What the level's scenes share: where one hands Elli over to the next, and how the light goes from one
// evening to the morning after the next. She walks towards +x all the way.

import type { LevelContext, LightDef } from "@vanahalv/level";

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

const reached = (ctx: LevelContext, arrival: string) => ctx.world.arrived?.includes(arrival) === true;

/**
 * The light, by story event. The level starts at sunset, and of those that hold the last one's time
 * wins. The names are encounters solved, but for those of arrivals.
 */
export const LIGHTS: readonly LightDef[] = [
  { id: "dusk", time: "evening", active: (ctx) => ctx.solved("the-five-come") },
  { id: "camp-night", time: "night", active: (ctx) => reached(ctx, "at-the-camp") },
  { id: "first-morning", time: "sunrise", active: (ctx) => ctx.solved("plan-heard") },
  // They have walked all day when they come to the clearing, and its low sun lasts over the valley.
  { id: "second-sunset", time: "sunset", active: (ctx) => reached(ctx, "into-the-clearing") },
  // The sun goes down as the five are lost: no mistake does that.
  { id: "second-dusk", time: "evening", active: (ctx) => ctx.solved("forest-crossed") },
  { id: "smithy-night", time: "night", active: (ctx) => reached(ctx, "at-the-smithy") },
  { id: "last-morning", time: "sunrise", active: (ctx) => ctx.solved("devil-broken") },
];
