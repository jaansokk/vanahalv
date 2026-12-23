// The stride of a figure whose model comes without clips: how its legs and arms swing as it goes,
// by how far it has gone, so its feet keep to the ground at any speed. A rough stand-in for a walk
// and a run, until the figures have clips of their own. Pure, so it can be tested.

/** The angles of one leg and the arm across from it, in radians: forward above 0, a knee's bend above 0. */
export interface Limbs {
  thigh: number;
  knee: number;
  arm: number;
}

export interface StridePose {
  left: Limbs;
  right: Limbs;
  /** How far the hips come down, in metres, so the feet stay on the ground as the legs spread. */
  drop: number;
}

/** A leg's length, and the arm's swing, as shares of the figure's height and of the leg's swing. */
const LEG = 0.48;
const ARM = 0.7;
/** The widest a leg swings, in radians. */
const WIDEST = 0.62;

/** How far a figure `height` tall goes in one stride, a step with each foot, at `speed` m/s. */
export const strideOf = (speed: number, height: number): number => height * (0.5 + 0.3 * speed);

/** The pose of a leap at its full spread, one leg before and one behind and the arms thrown up. */
export const LEAP: StridePose = Object.freeze({
  left: { thigh: 0.85, knee: 0.5, arm: 0.5 },
  right: { thigh: -0.65, knee: 0.75, arm: 1.5 },
  drop: 0,
});

/** The pose `t` of the way from `a` to `b`, from 0 to 1. */
export function between(a: StridePose, b: StridePose, t: number): StridePose {
  const mix = (p: number, q: number) => p + (q - p) * t;
  const limbs = (p: Limbs, q: Limbs): Limbs => ({ thigh: mix(p.thigh, q.thigh), knee: mix(p.knee, q.knee), arm: mix(p.arm, q.arm) });
  return { left: limbs(a.left, b.left), right: limbs(a.right, b.right), drop: mix(a.drop, b.drop) };
}

/** The pose `phase` radians into a stride at `speed` m/s. Standing still, it is the figure's own. */
export function strideAt(phase: number, speed: number, height: number): StridePose {
  const on = Math.min(1, speed / 0.7);
  const swing = on * Math.min(WIDEST, Math.asin(Math.min(1, strideOf(speed, height) / (4 * LEG * height))));
  // A run lifts its heels higher.
  const lift = on * (0.45 + 0.8 * Math.min(1, Math.max(0, (speed - 1.4) / 1.4)));
  const limbs = (p: number): Limbs => ({ thigh: swing * Math.sin(p), knee: lift * Math.max(0, Math.cos(p)), arm: -ARM * swing * Math.sin(p) });
  return { left: limbs(phase), right: limbs(phase + Math.PI), drop: LEG * height * (1 - Math.cos(swing * Math.sin(phase))) };
}
