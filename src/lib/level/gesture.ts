// How Elli answers Interact with her body: one action for each press held, a turn, a short step and
// a reach towards what she acts on, and a hesitation that shows why she won't do something with what
// she carries. Pure, so it can be tested; the figure and the controller read it each frame. See
// ./README.md.

import type { Flat, Vec3 } from "../traversal/body";
import type { Restriction } from "./contract";

/**
 * Presses that act once each, however long they are held: a key or a touch acts as it goes down,
 * and not again until it is let go. A key the browser repeats while held, or a second finger on a
 * button already held, does nothing.
 */
export interface PressGate {
  /** Whether a press from `source`, such as `KeyE` or `touch`, acts now. */
  down(source: string): boolean;
  up(source: string): void;
  /** Lets go of everything, as when the page loses focus. */
  clear(): void;
}

export function createPressGate(): PressGate {
  const held = new Set<string>();
  return {
    down(source) {
      if (held.has(source)) return false;
      held.add(source);
      return true;
    },
    up(source) {
      held.delete(source);
    },
    clear() {
      held.clear();
    },
  };
}

/**
 * Why Elli hesitates: carrying something that rules out a climb or a dive, or `keep`, refusing to put
 * it down where it would be lost, as in water or over an edge.
 */
export type Refusal = Restriction | "keep";

/**
 * What her body is doing for Interact: reaching for what she acts on, at `at`, or hesitating over
 * what she carries, `t` seconds in.
 */
export type Gesture = { kind: "reach"; at: Vec3; t: number } | { kind: "hesitate"; why: Refusal; at: Vec3 | null; t: number };

/** How long a reach takes, during which further presses wait, and how long a hesitation shows, in seconds. */
export const REACH_S = 0.45;
export const HESITATE_S = 1.2;

/** A reach for `at`, as a press acts. */
export function reachFor(at: Vec3): Gesture {
  return { kind: "reach", at, t: 0 };
}

/**
 * A hesitation over what she carries. Asked again for the same reason while it shows, as each frame
 * a dive is held for, it holds its pose rather than starting over.
 */
export function hesitate(g: Gesture | null, why: Refusal, at: Vec3 | null = null): Gesture {
  if (g?.kind === "hesitate" && g.why === why) return { ...g, t: Math.min(g.t, 0.3) };
  return { kind: "hesitate", why, at, t: 0 };
}

/** The gesture `dt` seconds on, or null once it is over. */
export function stepGesture(g: Gesture | null, dt: number): Gesture | null {
  if (!g) return null;
  const t = g.t + dt;
  return t >= (g.kind === "reach" ? REACH_S : HESITATE_S) ? null : { ...g, t };
}

/** Whether presses wait: while she reaches, one press is one action. */
export function busy(g: Gesture | null): boolean {
  return g?.kind === "reach";
}

/** Rises from 0 to 1 over `rise` seconds, holds, and falls back to 0 by `end`. */
function envelope(t: number, rise: number, end: number): number {
  if (t <= 0 || t >= end) return 0;
  const fall = Math.min(rise * 1.5, end / 2);
  if (t < rise) return t / rise;
  if (t > end - fall) return (end - t) / fall;
  return 1;
}

/**
 * The pose a gesture asks for: how far her arm reaches towards its point, from 0 to 1, how high she
 * lifts what she carries, from -1 (lowered, as if to put it down) to 1 (raised above her shoulders,
 * out of reach of the water), and where she looks: at the point she reaches for, at what she carries,
 * or at the spot she won't put it on.
 */
export interface GesturePose {
  reach: number;
  lift: number;
  look: "point" | "held" | null;
}

export function gesturePose(g: Gesture | null): GesturePose {
  if (!g) return { reach: 0, lift: 0, look: null };
  if (g.kind === "reach") return { reach: envelope(g.t, 0.15, REACH_S), lift: 0, look: "point" };
  const k = envelope(g.t, 0.2, HESITATE_S);
  // Keeping it: she lowers it a little towards the ground, looks there, and draws it back. A climb or
  // a dive: she lifts it and looks at it.
  if (g.why === "keep") return { reach: 0, lift: g.t < HESITATE_S / 2 ? -0.5 * k : 0, look: g.at ? "point" : "held" };
  return { reach: 0, lift: k, look: "held" };
}

/**
 * Where her hands hold what she carries: `height` above her feet and `out` ahead of her, the way she
 * faces, and `lift` higher at a lift of 1. While she swims she holds it `swim` up, out of the water.
 */
export const HOLD = { height: 0.93, out: 0.3, lift: 0.75, swim: 0.8 } as const;

/**
 * Where her hands hold what she carries, with her feet at `feet`, facing `yaw` (0 faces +z, a
 * quarter turn +x) and lifted `lift`, from -0.5, lowered, to 1, raised: in front of her, turned with
 * her, so it is never behind her back. Only where it is drawn and where her arms and eyes go: what
 * she reaches and where she puts it down are her body's.
 */
export function heldAt(feet: Vec3, yaw: number, lift: number): Vec3 {
  return { x: feet.x + Math.sin(yaw) * HOLD.out, y: feet.y + HOLD.height + HOLD.lift * lift, z: feet.z + Math.cos(yaw) * HOLD.out };
}

/**
 * A short approach after a press: a turn to `face`, and a step to `to` if one is safe. It lasts at
 * most `left` seconds, and any movement the player asks for ends it.
 */
export interface Approach {
  to: Flat | null;
  face: Flat;
  left: number;
}

/** How long an approach may last, and how fast its step goes, in metres a second. */
export const APPROACH_S = 0.5;
export const STEP_SPEED = 1.4;

/** An approach from `feet` towards `target`, stepping to `to` if a step is safe (./reach.ts `stepToward`). */
export function approach(feet: Flat, target: Flat, to: Flat | null): Approach {
  const dx = target.x - feet.x;
  const dz = target.z - feet.z;
  const d = Math.hypot(dx, dz);
  return { to, face: d < 1e-3 ? { x: 0, z: 0 } : { x: dx / d, z: dz / d }, left: APPROACH_S };
}

/**
 * One frame of an approach, her feet at `feet`: the velocity on the ground that steps her on without
 * passing its end, the way to face, and the approach that is left, or null once it is done.
 */
export function stepApproach(a: Approach, feet: Flat, dt: number): { velocity: Flat; face: Flat | null; next: Approach | null } {
  const face = a.face.x === 0 && a.face.z === 0 ? null : a.face;
  const left = a.left - dt;
  let to = a.to;
  let velocity = { x: 0, z: 0 };
  if (to) {
    const dx = to.x - feet.x;
    const dz = to.z - feet.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.03) to = null;
    else {
      const speed = Math.min(STEP_SPEED, d / Math.max(dt, 1e-3));
      velocity = { x: (dx / d) * speed, z: (dz / d) * speed };
    }
  }
  return { velocity, face, next: left > 0 ? { ...a, to, left } : null };
}
