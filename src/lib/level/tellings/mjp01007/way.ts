// What the level's scenes share: where things stand, where one scene hands Elli over to the next, and how
// the light goes. The poor brother's house is on the right and the rich one's on the left, so the way out
// runs towards -x, where the view from above looks: the rail and the lit windows lie ahead in the picture.
// The lane runs along z 0. Behind it, between the fence and the rich house, a field goes back to the edge
// of the forest, where the travellers have their fire. The ground is flat at height 0 all the way.

import type { AwayDef, LevelContext, LightDef, SeatDef } from "@vanahalv/level";

/** The seams along x, from the rich house to the poor one. At each the ground is clear for 2.5 m to either side of the lane. */
export const SEAM = {
  /** From the rich yard, seen from above, to the lane, seen from the side: a turn over -36 to -31.2. */
  richYard: -31.35,
  /** From the lane to the poor yard, seen from above: a turn over -19.6 to -16.1, clear of the way into the field. */
  poorYard: -16.2,
} as const;

/** The middle of each house. Both fronts face +z, towards the camera. Grown people look for their way on a grid of 0.3 m, and with the poor house 4 cm aside and 10 cm back a line of it goes in between the gallery's post and wall, and another behind the bench. */
export const POOR = { x: -0.04, z: -5.1 } as const;
export const RICH = { x: -33.2, z: -15 } as const;
/** A spot by the middle of the poor house. */
export const by = (x: number, z: number, y?: number) => ({ x: POOR.x + x, z: POOR.z + z, ...(y === undefined ? {} : { y }) });

/** The poor house's door, its floor, and the boulder before its gallery, which is the step. */
export const POOR_DOOR = { ...by(-2.125, 1.4), floor: 0.45 } as const;
export const STEP = by(-1.45, 3.5);
/** Where the rich brother waits for her when he comes to the feast: in the light of the first window, to one side of the way in, and so far from the wall that she gets through behind him. */
export const HE_WAITS = { x: STEP.x + 2.36, z: STEP.z + 0.7 } as const;
/** Where the host comes out to him, side by side with him as they are seen from above, and the way to the rail from there, in degrees. */
export const THE_HOST = { x: HE_WAITS.x - 0.44, z: HE_WAITS.z + 0.44 } as const;
/** A seat in the poor house as the level has it, and where whoever sits down on it stands first. */
export const seatAt = ({ x, z, y, yaw }: { x: number; z: number; y: number; yaw: number }): SeatDef => ({ ...by(x, z), y: POOR_DOOR.floor + y, yaw });
export const beforeIt = ({ from }: { from: { x: number; z: number } }) => by(from.x, from.z, POOR_DOOR.floor);
/** The rich house's door, in the front wall, and the block that the light from it just reaches. */
export const RICH_DOOR = { x: -33.2, z: -12, floor: 0.47 } as const;
export const BLOCK = { x: -33, z: -8.2 } as const;

/** The fence across the lane, and its rail: the pin at one end, the two forks at the other, which is nearer the camera. It hangs a hand's breadth before the posts, on the house's side. */
export const FENCE = -12;
export const RAIL = { pin: -1.2, fork: 1.1, middle: -0.05, before: 0.14 } as const;
/** Beside the forks only a child gets through. The stump stands on the house's side of it. */
export const GAP = { from: 1.2, to: 1.75, middle: 1.48 } as const;
export const STUMP = { x: -11.46, z: 0.9, high: 0.45 } as const;

/** The ash by the lane. */
export const ASH = { x: -21.2, z: 0 } as const;

/** The field, seen from above like the two yards: from the low fence along the lane back to the forest, and from the lit windows to the fence with the rail, which goes on along it. */
export const FIELD = { id: "field", west: SEAM.richYard, east: FENCE, front: -3, back: -25.6 } as const;
/** How far the low fence along the lane comes: from there to the fence with the rail one goes in. So wide that whoever comes out by the rail and only pushes up is through it, and doesn't slide along the lane. */
export const WAY_IN = -16.6;
/** The tall spruce that stands by itself before the forest, to the right of the rich house from the lane, and the travellers' fire beside it and behind it. From above it stands to the left of them. */
export const SPRUCE = { x: -20.5, z: -17.8 } as const;
export const FIRE = { x: -17.6, z: -20.9 } as const;
/** A spot by the fire as it is seen from above: so far to the right of it, and so much nearer to whoever looks on. */
export const byTheFire = (right: number, nearer: number) => ({ x: FIRE.x + 0.774 * right + 0.633 * nearer, z: FIRE.z - 0.633 * right + 0.774 * nearer });
/** The other way about: how far to the right of the fire a spot is seen, and how much nearer. */
export const fromTheFire = ({ x, z }: { x: number; z: number }) => ({ right: 0.774 * (x - FIRE.x) - 0.633 * (z - FIRE.z), nearer: 0.633 * (x - FIRE.x) + 0.774 * (z - FIRE.z) });
/** Where the rich brother stops before he steps up to them. */
export const BEFORE_THEM = byTheFire(-1.6, 3);
/** The fire from far off, with the spruce it is by. */
export const THEIR_FIRE: AwayDef = { location: FIELD.id, at: { ...byTheFire(-1.8, 0.4), y: 0.8 }, distance: 0.8 };
/** The way from the rich brother's lit windows round the corner of his house to the fire, as one picture. */
export const FROM_HIS_PORCH: AwayDef = { location: FIELD.id, at: { ...byTheFire(-6.3, 0.6), y: 0.8 }, distance: 1.25 };
/** The shirt, and across the snow all three lit windows of his house: two in its front, and the one in its gable. */
export const OVER_THE_FIELD: AwayDef = { location: FIELD.id, at: { ...byTheFire(-6.2, 1.4), y: 0.8 }, distance: 0.97 };
/** The middle of those windows, for whoever looks over to them. */
export const HIS_WINDOWS = { x: RICH.x + 9.5, z: RICH.z + 2.5, y: 1.6 } as const;

/** The ice: a small puddle by the apple trees, and a long one right across the lane. */
export const PUDDLE = { x: [-7.5, -4.5], z: [3.4, 5.6] } as const;
export const LONG_ICE = { x: [-30.4, -25.8], z: [-0.95, 0.95] } as const;

/** Evening in the poor house, and night from the first step outside. */
export const LIGHTS: readonly LightDef[] = [{ id: "nightfall", time: "night", over: 20, active: (ctx) => ctx.world.facts.out === true }];

/** Whether the companion `id` stands within `far` metres of a spot, now. */
export const near = (ctx: LevelContext, id: string, at: { x: number; z: number }, far: number): boolean => {
  const his = ctx.companion(id);
  return his !== null && Math.hypot(his.x - at.x, his.z - at.z) < far;
};
