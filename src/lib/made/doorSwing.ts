// The way the door with a latch (./things/richHouse.ts) swings while the man of the house has a hand on
// it, from inside, and where its free edge is meanwhile. The door and his movements
// (../figures/houseMoves.ts) both read this, so it moves only as he moves it.

/** The door's hinge, in the frame of its doorway: the middle of the sill, facing out. Its free edge is that far from it. */
export const DOOR = { hinge: { x: 0.492, z: 0.045 }, wide: 0.985 } as const;
/** How far he holds it open, in radians: as far as he can without letting go of it. */
export const HELD_OPEN = 1.12;

/** Pulling it open and pushing it shut, in seconds and in shares of them: from when to when it swings. */
export const PULLS = { seconds: 2.2, from: 0.2, to: 0.86 } as const;
export const PUSHES = { seconds: 2, from: 0.24, to: 0.88 } as const;

const share = (u: number, { from, to }: { from: number; to: number }) => Math.min(1, Math.max(0, (u - from) / (to - from)));
/** How far open it is with `u` of the time gone, in radians. It comes shut with a push, and is stopped by its frame. */
export const pulledAt = (u: number): number => {
  const t = share(u, PULLS);
  return HELD_OPEN * t * t * (3 - 2 * t);
};
export const pushedAt = (u: number): number => HELD_OPEN * (1 - share(u, PUSHES) ** 1.7);

/** Where a point of it is that lies `along` from the hinge, as it is so far open: in the doorway's frame, inwards below 0. */
export const edgeAt = (open: number, along: number = DOOR.wide): { x: number; z: number } => ({ x: DOOR.hinge.x - along * Math.cos(open), z: DOOR.hinge.z - along * Math.sin(open) });
