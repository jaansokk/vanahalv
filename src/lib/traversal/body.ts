// Elli's body as the physics sees it: a capsule about as tall as she is. Shared by the player
// controller and the traversal rules, which measure reach and room from it.

/** The capsule's radius, in metres. */
export const RADIUS = 0.28;
/** Half the length of the capsule's straight part. With the caps, it matches Elli's 1.66 m. */
export const HALF = 0.55;
/** How far the capsule's centre stands above Elli's feet. */
export const CENTER = HALF + RADIUS;
/** Elli's height, feet to the top of her head. */
export const HEIGHT = 2 * CENTER;

/** A point or a vector in metres: x to the east, y up, z towards the isometric camera. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A direction or point on the ground. */
export interface Flat {
  x: number;
  z: number;
}
