// Elli's body as the physics sees it: a capsule about as tall as she is. Shared by the player
// controller and the traversal rules, which measure reach and room from it. The body is the grown
// Elli's unless a figure of another size is in play (../figure.ts): then it is that figure's, and
// every rule that measures from her body measures from it.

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

/** The grown Elli's body: a capsule 1.66 m tall and 0.28 m in radius. Levels are written for it. */
export const ADULT: Readonly<Body> = Object.freeze(bodyOf(1));

/**
 * The body in play. Read it where a rule runs, never into a constant, so that a rule follows the
 * figure when it changes: `setBody` changes this one object in place.
 */
export const body: Body = { ...ADULT };

/** Puts a body `scale` times the grown Elli's height in play. */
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

/**
 * Runs `rule` with the grown Elli's body, whatever is in play, and puts the body back. A level is
 * written and validated for the grown Elli, so what is valid never depends on the figure chosen.
 */
export function asAdult<T>(rule: () => T): T {
  const was = { ...body };
  Object.assign(body, ADULT);
  try {
    return rule();
  } finally {
    Object.assign(body, was);
  }
}

/** @deprecated The grown Elli's radius. Read `body.radius`. */
export const RADIUS = ADULT.radius;
/** @deprecated The grown Elli's. Read `body.half`. */
export const HALF = ADULT.half;
/** @deprecated The grown Elli's. Read `body.center`. */
export const CENTER = ADULT.center;
/** @deprecated The grown Elli's height. Read `body.height`. */
export const HEIGHT = ADULT.height;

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
