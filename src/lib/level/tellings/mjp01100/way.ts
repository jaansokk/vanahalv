// What the level's scenes share: where one hands the children over to the next, and how the light goes.
// They set out from home on the right and walk towards -x, over the lake to the pale house on the
// left, whose door faces them as they come. Then the same way back.

import { placeMade, type LightDef, type ObjectDef } from "@vanahalv/level";

/** Along x, from the pale house to their own. At each the ground is flat at height 0. */
export const SEAM = {
  /** The bank on the house's side, and the one on the wood's. The lake lies between them, all along z. */
  farBank: 12,
  bank: 26,
  /** The middle of the lake, where the wood's location meets the clearing's. */
  middle: 19,
  /** As far as they can go back towards home before they have been over the lake. */
  hold: 80,
  /** The middle of their home, a long way from the lake. From the hold and before it none of it is in the picture. */
  home: 100,
} as const;

/** How far to either side Elli can wander, anywhere outdoors: away from the camera, and towards it. */
export const ACROSS = [-14, 11] as const;
/** The middle and the breadth of that, for what lies right across it. */
export const RIGHT_ACROSS = { z: (ACROSS[0] + ACROSS[1]) / 2, deep: ACROSS[1] - ACROSS[0] } as const;

/** The middle of the house. Its front, with the door, faces +x. */
export const HOUSE = { x: -13, z: -2 } as const;
/** A spot by the middle of the house. */
export const by = (x: number, z: number, y?: number) => ({ x: HOUSE.x + x, z: HOUSE.z + z, ...(y === undefined ? {} : { y }) });

/** Sunset in the wood, evening once they walk up from the water, night after the first look at the keyhole. */
export const LIGHTS: readonly LightDef[] = [
  { id: "dusk", time: "evening", over: 25, active: (ctx) => ctx.solved("over-the-lake") },
  { id: "nightfall", time: "night", over: 25, active: (ctx) => ctx.solved("twig-shown") },
];

/** The air outdoors: some fog in the wood at sunset, and more as the evening comes, over the lake and the clearing and all the way home. */
export const AIR = {
  fog: { sunset: 1.2, evening: 1.3, night: 1.2 },
  mist: { sunset: 1.4, evening: 2, night: 2 },
  pale: { evening: 0.25, night: 0.4 },
} as const;

/** A small shrub with berries on it, a blueberry's or a lingonberry's, which they go through. They grow one here and one there, as in a wood. */
export const tuft = (id: string, location: string, [x, z]: readonly [x: number, z: number], i: number): ObjectDef => ({
  ...placeMade(i % 2 ? "lingonberry-shrub" : "blueberry-shrub", { id, name: "berries", location, at: { x, z }, yaw: (i * 67) % 360 }).object,
  solidIn: [],
});
