// What the level's scenes share: where things stand, where one scene hands Elli over to the next, and how
// the light goes. The poor brother's house is on the right and the rich one's on the left, so the way out
// runs towards -x, where the view from above looks: the rail, the fire under the ash and the lit windows
// all lie ahead in the picture. The lane runs along z 0, and the ground is flat at height 0 all the way.

import type { LevelContext, LightDef, SeatDef } from "@vanahalv/level";

/** The seams along x, from the rich house to the poor one. At each the ground is clear for 2.5 m to either side of the lane. */
export const SEAM = {
  /** From the rich yard, seen from above, to the lane, seen from the side: a turn over -36 to -31.2. */
  richYard: -31.35,
  /** From the lane to the poor yard, seen from above: a turn over -18 to -14.5. */
  poorYard: -16.2,
} as const;

/** The middle of each house. Both fronts face +z, towards the camera. Grown people look for their way on a grid of 0.3 m, and with the poor house 4 cm aside a line of it goes in between the gallery's post and wall. */
export const POOR = { x: -0.04, z: -5 } as const;
export const RICH = { x: -33.2, z: -15 } as const;
/** A spot by the middle of the poor house. */
export const by = (x: number, z: number, y?: number) => ({ x: POOR.x + x, z: POOR.z + z, ...(y === undefined ? {} : { y }) });

/** The poor house's door, its floor, and the boulder before its gallery, which is the step. */
export const POOR_DOOR = { ...by(-2.125, 1.4), floor: 0.45 } as const;
export const STEP = by(-1.45, 3.5);
/** A seat in the poor house as the level has it, and where whoever sits down on it stands first. */
export const seatAt = ({ x, z, y, yaw }: { x: number; z: number; y: number; yaw: number }): SeatDef => ({ ...by(x, z), y: POOR_DOOR.floor + y, yaw });
export const beforeIt = ({ from }: { from: { x: number; z: number } }) => by(from.x, from.z, POOR_DOOR.floor);
/** The rich house's door, in the front wall, and the block that the light from it just reaches. */
export const RICH_DOOR = { x: -33.2, z: -12, floor: 0.47 } as const;
export const BLOCK = { x: -33, z: -8.2 } as const;
/** The two windows of the one warm room, along the rich house's front. */
export const WINDOWS = { x: [-28.6, -26.1], z: -11.85, y: 1.87 } as const;

/** The fence across the lane, and its rail: the pin at one end, the two forks at the other, which is nearer the camera. */
export const FENCE = -12;
export const RAIL = { pin: -1.2, fork: 1.1, middle: -0.05 } as const;
/** Beside the forks only a child gets through. The stump stands on the house's side of it. */
export const GAP = { from: 1.2, to: 1.75, middle: 1.48 } as const;
export const STUMP = { x: -11.42, z: 0.92, high: 0.45 } as const;

/** The ash behind the lane, and the travellers' fire by its trunk, far enough back for people to pass between it and Elli on her line. */
export const ASH = { x: -21.2, z: 0 } as const;
export const FIRE = { x: -23.2, z: -2 } as const;
/** Where the rich brother stops before he steps up to them. */
export const BEFORE_THEM = { x: -19.4, z: -0.85 } as const;

/** The ice: a small puddle by the apple trees, and a long one right across the lane. */
export const PUDDLE = { x: [-7.5, -4.5], z: [3.4, 5.6] } as const;
export const LONG_ICE = { x: [-30.4, -25.8], z: [-0.95, 0.95] } as const;

/** Evening in the poor house, and night from the first step outside. */
export const LIGHTS: readonly LightDef[] = [{ id: "nightfall", time: "night", over: 20, active: (ctx) => ctx.world.facts.out === true }];

/** The cold air outdoors. */
export const AIR = { fog: { evening: 1.1, night: 1 }, mist: { evening: 1.2, night: 1.1 }, pale: { evening: 0.3, night: 0.45 } } as const;

/** Whether the companion `id` stands within `far` metres of a spot, now. */
export const near = (ctx: LevelContext, id: string, at: { x: number; z: number }, far: number): boolean => {
  const his = ctx.companion(id);
  return his !== null && Math.hypot(his.x - at.x, his.z - at.z) < far;
};
