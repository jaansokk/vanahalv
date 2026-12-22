// Elli's body as the physics sees it: a capsule about as tall as she is. Shared by the player
// controller and the traversal rules, which measure reach and room from it. Elli is a child of six,
// and hers is the body in play, in the game and in every level, from the first frame. The rules'
// own lengths and speeds are written as the grown Elli's, the sleeper who dreams herself a child,
// and brought to the body in play where a rule runs (`sized`, `paced`). So each rule holds at both
// sizes, and a test can state it at either.

/** A body the rules measure from: a capsule, standing on its lower cap. */
export interface Body {
  /** Its height as a share of the grown Elli's, which is 1. */
  scale: number;
  /** The capsule's radius, in metres. */
  radius: number;
  /** Half the length of the capsule's straight part. */
  half: number;
  /** How far the capsule's centre stands above her feet. */
  center: number;
  /** Her height, feet to the top of her head. */
  height: number;
}

/** The body of a figure `scale` times the grown Elli's height: every length of it, in proportion. */
export function bodyOf(scale: number): Body {
  const radius = 0.28 * scale;
  const half = 0.55 * scale;
  return { scale, radius, half, center: half + radius, height: 2 * (half + radius) };
}

/** The grown Elli's body: a capsule 1.66 m tall and 0.28 m in radius. The rules' lengths and speeds are written as hers. */
export const ADULT: Readonly<Body> = Object.freeze(bodyOf(1));

/**
 * Elli's height, in metres: the median for girls of six in the World Health Organization's 2007
 * growth reference, 115.1 cm. A trial value.
 */
export const HEIGHT = 1.15;

/** Elli's body: the grown Elli's capsule in proportion, 1.15 m tall and 0.19 m in radius. Levels are designed and validated for it. */
export const ELLI: Readonly<Body> = Object.freeze(bodyOf(HEIGHT / ADULT.height));

/**
 * The body in play: Elli's. Read it where a rule runs, never into a constant: `setBody` changes this
 * one object in place.
 */
export const body: Body = { ...ELLI };

/**
 * Puts a body `scale` times the grown Elli's height in play. The game never calls it: the tests of
 * a rule do, to state the rule in the grown Elli's numbers (`setBody(ADULT.scale)`) as well as in
 * Elli's.
 */
export function setBody(scale: number): void {
  Object.assign(body, bodyOf(scale));
}

/** A length of the grown Elli's body, such as her reach or the height of her shoulders, for the body in play. */
export function sized(metres: number): number {
  return metres * body.scale;
}

/**
 * A speed of the grown Elli's, such as her walk or the speed she leaves the ground at, for the body
 * in play. Speeds go with the square root of her size, as they do between a child and an adult who
 * move alike: her stride and her jump then keep their proportion to her, and a jump its look.
 */
export function paced(speed: number): number {
  return speed * Math.sqrt(body.scale);
}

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
