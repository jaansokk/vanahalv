// What the player asks of Elli, from the keys or a touch stick, and how fast she goes for it: walking
// by default, running with Shift, after sustained movement on the keys or with the stick pushed
// far, always in pursuit and never in stealth. Pure, so it can be tested.

import { ISO_OFFSET, type View } from "../controls";
import { SPEED } from "../locomotion";
import { paced, type Flat } from "./body";

/** The player's input: a direction on screen, x to the right and y up, and the buttons held. */
export interface Intent {
  x: number;
  y: number;
  /** Where the direction came from: the keys give whole directions, a stick any length up to 1. */
  source: "keys" | "stick";
  /** Shift, the desktop's run key. */
  run: boolean;
  jump: boolean;
}

export const NO_INTENT: Intent = { x: 0, y: 0, source: "keys", run: false, jump: false };

/** The keys' intent: WASD or the arrows, a whole direction, diagonals included. */
export function keysIntent(keys: ReadonlySet<string>): Intent {
  const has = (...codes: string[]) => codes.some((code) => keys.has(code));
  const x = (has("KeyD", "ArrowRight") ? 1 : 0) - (has("KeyA", "ArrowLeft") ? 1 : 0);
  const y = (has("KeyW", "ArrowUp") ? 1 : 0) - (has("KeyS", "ArrowDown") ? 1 : 0);
  const n = Math.hypot(x, y) || 1;
  return { x: x / n, y: y / n, source: "keys", run: has("ShiftLeft", "ShiftRight"), jump: has("Space") };
}

/** A stick's reach on screen, in CSS pixels, from where the thumb came down. */
export const STICK_RADIUS = 56;
/** The share of the stick's reach it must be pushed before Elli moves. */
export const STICK_DEAD = 0.15;

/**
 * The direction a stick gives, from where the thumb came down to where it is now, in screen pixels
 * with y down: up to 1 long at the stick's reach, and nothing within its dead zone. The length past
 * the dead zone is spread over the rest of the reach.
 */
export function stickVector(dx: number, dy: number, radius = STICK_RADIUS): { x: number; y: number } {
  const r = Math.hypot(dx, dy) / radius;
  if (r <= STICK_DEAD) return { x: 0, y: 0 };
  const length = Math.min(1, (r - STICK_DEAD) / (1 - STICK_DEAD));
  const k = length / (r * radius);
  return { x: dx * k, y: -dy * k };
}

/** The keys' intent, unless the stick is pushed: the stick's direction then, and either's buttons. */
export function combine(keys: Intent, stick: { x: number; y: number }, touchJump: boolean): Intent {
  const jump = keys.jump || touchJump;
  if (stick.x === 0 && stick.y === 0) return { ...keys, jump };
  return { x: stick.x, y: stick.y, source: "stick", run: keys.run, jump };
}

/**
 * The way the intent moves Elli on the ground, and how far it is pushed, from 0 to 1. In the
 * isometric view up moves away from the camera, as with the keys. In the side view only left and
 * right move her, so the push is the stick's sideways part. But where she may leave her lane, as in a
 * turn of the camera, `across` is true, and there up moves away from the camera too, off the lane.
 */
export function groundIntent(intent: Intent, view: View, across = false): { dir: Flat; push: number } {
  if (view === "side" && across) {
    const push = Math.min(1, Math.hypot(intent.x, intent.y));
    return push === 0 ? { dir: { x: 0, z: 0 }, push: 0 } : { dir: { x: intent.x / Math.hypot(intent.x, intent.y), z: -intent.y / Math.hypot(intent.x, intent.y) }, push };
  }
  if (view === "side") {
    const push = Math.min(1, Math.abs(intent.x));
    return push === 0 ? { dir: { x: 0, z: 0 }, push: 0 } : { dir: { x: Math.sign(intent.x), z: 0 }, push };
  }
  const push = Math.min(1, Math.hypot(intent.x, intent.y));
  if (push === 0) return { dir: { x: 0, z: 0 }, push: 0 };
  const len = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
  const fx = -ISO_OFFSET.x / len;
  const fz = -ISO_OFFSET.z / len;
  // Screen right is forward × up.
  const x = fx * intent.y - fz * intent.x;
  const z = fz * intent.y + fx * intent.x;
  const n = Math.hypot(x, z);
  return { dir: { x: x / n, z: z / n }, push };
}

/** Where a direction on the ground points on screen in `view`, x to the right and y up: the other way round from `groundIntent`. */
export function onScreen(dir: Flat, view: View): { x: number; y: number } {
  if (view === "side") return { x: dir.x, y: 0 };
  const len = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
  const f = { x: -ISO_OFFSET.x / len, z: -ISO_OFFSET.z / len };
  return { x: -dir.x * f.z + dir.z * f.x, y: dir.x * f.x + dir.z * f.z };
}

/**
 * A direction the player holds, as last applied in the view it was taken in, carried across a change
 * of view.
 */
export interface Held {
  x: number;
  y: number;
  source: Intent["source"];
  view: View;
  /** Whether it could take her off her lane in a side view. */
  across?: boolean;
}

/** How far a stick may wander from the direction it was holding and still hold it, in degrees. */
export const HOLD_WANDER = 25;

/** Whether `intent` still asks for the direction `held` took: the same keys, or the stick within `HOLD_WANDER` of it. */
export function holds(held: Pick<Held, "x" | "y" | "source">, intent: Intent): boolean {
  if (held.source !== intent.source) return false;
  if (intent.source === "keys") return held.x === intent.x && held.y === intent.y;
  const dot = (held.x * intent.x + held.y * intent.y) / (Math.hypot(held.x, held.y) * Math.hypot(intent.x, intent.y));
  return dot >= Math.cos((HOLD_WANDER * Math.PI) / 180);
}

/**
 * Carries a held direction across a change of view, as through a turn of the camera: while the
 * player holds the direction they held before the view changed, Elli keeps going the way it took
 * her there, as nearly as the new view lets her: along the lane, the same way, in a side view. Once
 * they let go or ask for another direction, the new view's directions apply. A carried direction
 * never asks for up or down in a side view, so it can't dive or drop. Returns the intent to move by
 * and the direction to remember.
 */
export function carryHeld(held: Held | null, intent: Intent, view: View, across = false): { intent: Intent; held: Held | null } {
  if (intent.x === 0 && intent.y === 0) return { intent, held: null };
  if (!held || !holds(held, intent)) return { intent, held: { x: intent.x, y: intent.y, source: intent.source, view, across } };
  // In the view it was taken in, the stick may wander as it likes: remember where it last took her,
  // so that is the way that carries on.
  if (held.view === view) return { intent, held: { ...held, x: intent.x, y: intent.y, across } };
  const push = Math.min(1, Math.hypot(intent.x, intent.y));
  const { dir } = groundIntent({ ...intent, x: held.x, y: held.y }, held.view, held.across);
  if (view === "side") return { intent: { ...intent, x: Math.sign(dir.x) * push, y: 0 }, held };
  // In the isometric view, the screen direction whose ground direction is `dir`.
  const len = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
  const f = { x: -ISO_OFFSET.x / len, z: -ISO_OFFSET.z / len };
  const r = { x: -f.z, z: f.x };
  return { intent: { ...intent, x: (dir.x * r.x + dir.z * r.z) * push, y: (dir.x * f.x + dir.z * f.z) * push }, held };
}

/** A pace a level sets for Elli. */
export type Pace = "pursuit" | "stealth";

/** How slowly Elli moves in stealth, in metres per second. */
export const STEALTH_SPEED = 0.7;
/** Seconds of sustained movement on the keys before Elli starts to run without Shift. */
export const SUSTAIN_AFTER = 1.2;
/** Seconds over which she then gathers pace from a walk to a run. */
export const SUSTAIN_RAMP = 0.8;
/** How far the stick must be pushed to run, and how far it may ease back before she walks again. */
export const STICK_RUN = 0.85;
export const STICK_WALK = 0.7;
/** The slowest walk a slight push of the stick gives, as a share of a walk. */
const STICK_CREEP = 0.35;

/** What the gait remembers between frames. */
export interface Gait {
  /** Seconds of movement on the keys without a stop or a turn of more than a right angle. */
  sustained: number;
  /** Whether the stick has her running, so easing back a little doesn't drop to a walk. */
  stickRun: boolean;
  /** The way she was last asked to go. */
  last: Flat | null;
}

export const STILL: Gait = { sustained: 0, stickRun: false, last: null };

/**
 * Elli's speed on the ground for `intent` and the level's `pace`, and the gait to remember. Her walk,
 * her run and her stealth are the grown Elli's, paced for her (./body.ts).
 */
export function stepGait(g: Gait, intent: Intent, ground: { dir: Flat; push: number }, pace: Pace | null, dt: number): { gait: Gait; speed: number } {
  if (ground.push === 0) return { gait: STILL, speed: 0 };
  const turned = g.last !== null && g.last.x * ground.dir.x + g.last.z * ground.dir.z < 0;
  const sustained = intent.source === "keys" && !turned ? g.sustained + dt : intent.source === "keys" ? dt : 0;
  const stickRun = intent.source === "stick" && (g.stickRun ? ground.push >= STICK_WALK : ground.push >= STICK_RUN);
  const walk = paced(SPEED.walk);
  const run = paced(SPEED.run);
  let speed: number;
  if (intent.run || stickRun) speed = run;
  else if (intent.source === "stick") speed = walk * Math.max(STICK_CREEP, Math.min(1, ground.push / STICK_WALK));
  else {
    const gathered = Math.max(0, (sustained - SUSTAIN_AFTER) / SUSTAIN_RAMP);
    speed = gathered >= 1 ? run : walk + (run - walk) * gathered;
  }
  if (pace === "pursuit") speed = run;
  else if (pace === "stealth") speed = Math.min(speed, paced(STEALTH_SPEED));
  return { gait: { sustained, stickRun, last: ground.dir }, speed };
}
