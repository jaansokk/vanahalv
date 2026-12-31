// Which clip Elli plays: a small state machine over speed, ground contact and jumps.

import { body, paced } from "./traversal/body";

export const CLIPS = {
  idle: "Idle_Loop",
  walk: "Walk_Loop",
  run: "Jog_Fwd_Loop",
  jumpStart: "Jump_Start",
  jumpLoop: "Jump_Loop",
  jumpLand: "Jump_Land",
} as const;

export type ClipName = (typeof CLIPS)[keyof typeof CLIPS];

/**
 * The grown Elli's ground speeds in metres per second. Walking is the default, and Shift runs. Elli
 * moves at these for her size, `paced(SPEED.walk)` and `paced(SPEED.run)` (./traversal/body.ts).
 */
export const SPEED = { walk: 1.3, run: 3.4 };

/** Below this speed Elli stands. Between walk and run, the nearer gait plays. */
const IDLE_BELOW = 0.2;

export interface MotionInput {
  /** Horizontal speed in metres per second. */
  speed: number;
  grounded: boolean;
  /** True on the frame a jump starts. */
  jumped: boolean;
  /** Seconds since the feet last touched the ground. */
  airTime: number;
}

export interface MotionState {
  clip: ClipName;
  /** Seconds spent in this clip. */
  time: number;
}

/** Seconds of each one-shot clip that play before the next state takes over. */
export const ONE_SHOT = {
  /** Jump_Start opens with a crouch the physics has already skipped, so it is cut short. */
  jumpStart: 0.55,
  jumpLand: 0.6,
  /** Landing gives way to walking sooner when the player is already moving. */
  jumpLandMoving: 0.22,
};

/** Falling for longer than this, without a jump, counts as being in the air. */
const FALL_AFTER = 0.18;

export function gaitClip(speed: number): ClipName {
  if (speed < paced(IDLE_BELOW)) return CLIPS.idle;
  return speed > paced((SPEED.walk + SPEED.run) / 2) ? CLIPS.run : CLIPS.walk;
}

export function stepMotion(s: MotionState, i: MotionInput, dt: number): MotionState {
  const next = (clip: ClipName): MotionState => (clip === s.clip ? { clip, time: s.time + dt } : { clip, time: 0 });
  if (i.jumped) return { clip: CLIPS.jumpStart, time: 0 };

  switch (s.clip) {
    case CLIPS.jumpStart:
      if (i.grounded && s.time > 0.2) return next(CLIPS.jumpLand);
      if (s.time + dt >= ONE_SHOT.jumpStart) return next(CLIPS.jumpLoop);
      return next(CLIPS.jumpStart);
    case CLIPS.jumpLoop:
      return next(i.grounded ? CLIPS.jumpLand : CLIPS.jumpLoop);
    case CLIPS.jumpLand: {
      if (!i.grounded && i.airTime > FALL_AFTER) return next(CLIPS.jumpLoop);
      const hold = i.speed > IDLE_BELOW ? ONE_SHOT.jumpLandMoving : ONE_SHOT.jumpLand;
      return s.time + dt >= hold ? next(gaitClip(i.speed)) : next(CLIPS.jumpLand);
    }
    default:
      if (!i.grounded && i.airTime > FALL_AFTER) return next(CLIPS.jumpLoop);
      return next(gaitClip(i.speed));
  }
}

/**
 * Playback rate that keeps the feet from sliding: the actual speed over the clip's own. `scale` is
 * the height of the figure drawn as a share of the grown Elli's: the body's in play unless given.
 */
export function playbackRate(clip: ClipName, speed: number, clipSpeed: number | undefined, scale = body.scale): number {
  if (clip !== CLIPS.walk && clip !== CLIPS.run) return 1;
  if (!clipSpeed || clipSpeed <= 0) return 1;
  // A child steps faster at her own pace than an adult beside her, so the limits move with her
  // size: 0.6 to 1.6 for the grown Elli, 0.72 to 1.92 for Elli.
  const quicker = 1 / Math.sqrt(scale);
  return Math.max(0.6 * quicker, Math.min(1.6 * quicker, speed / clipSpeed));
}

/**
 * The movements Elli has no clip for, and the clip each borrows while a stand-in pose is laid over
 * it: arms raised to hang and climb, a body tipped forward to swim and dive, a crouch over one foot
 * before the other to slide (./slidePose.ts), or both feet on the ice and her arms out to glide
 * (./icePose.ts).
 */
export type StandIn = "hang" | "climb" | "swim" | "dive" | "slide" | "glide";

export const STAND_IN_CLIP: Record<StandIn, ClipName> = {
  hang: CLIPS.jumpLoop,
  climb: CLIPS.jumpLoop,
  swim: CLIPS.walk,
  dive: CLIPS.walk,
  slide: CLIPS.idle,
  glide: CLIPS.idle,
};

/**
 * How a swimmer keeps out of a bank or a wall ahead of her, as trial values: laid out, her head and
 * arms reach `reach` ahead of her middle, the grown Elli's, `sized` for the body in play. With less
 * clear water than that ahead she comes upright, to `tread` radians at `near`, as treading water, and
 * her arms go out to her sides.
 */
export const SWIM = { pitch: 1.25, tread: 0.15, reach: 1.1, near: 0.38 } as const;

/**
 * How far a swimmer is laid out, from 0, upright against a bank, to 1, with `room` metres of clear
 * water ahead of her middle: 1 where nothing says how much there is.
 */
export function swimStretch(room: number | undefined): number {
  if (room === undefined) return 1;
  const near = SWIM.near * body.scale;
  return Math.max(0, Math.min(1, (room - near) / (SWIM.reach * body.scale - near)));
}

/**
 * How far a stand-in tips Elli forward about her hips, in radians: `heading` is a dive's angle of
 * travel above the level, and `room` how much clear water a swimmer has ahead of her (`swimStretch`).
 */
export function standInPitch(pose: StandIn | "stand" | "wade", heading = 0, room?: number): number {
  if (pose === "swim") return SWIM.tread + (SWIM.pitch - SWIM.tread) * swimStretch(room);
  // Along the dive: level is face down, straight down is head first, and rising floats upright.
  if (pose === "dive") return Math.max(0.2, Math.min(Math.PI - 0.3, Math.PI / 2 - heading));
  if (pose === "climb") return 0.25;
  return 0;
}
