// How Elli answers Interact with her body: one action for each press held, a turn, a short step and
// a reach towards what she acts on, and a hesitation that shows why she won't do something with what
// she carries. Pure, so it can be tested; the figure and the controller read it each frame. See
// ./README.md.

import { paced, sized, type Flat, type Vec3 } from "../traversal/body";
import type { ObjectState, Restriction, WorldState } from "./contract";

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
 * What changes hands as she reaches: a thing she takes, which rests at `thing` until her hand gets
 * there, one she puts down or places, which goes from her hands to rest at `thing`, or one she gives
 * or spends, which goes from her hands towards `thing` and is gone.
 */
export interface Handover {
  way: "take" | "put" | "give";
  thing: Vec3;
  /** Its turn where it rests, in radians. */
  yaw: number;
}

/**
 * What her body is doing for Interact: reaching for what she acts on, at `at`, squatting `low` of the
 * way for it, with what changes hands, or hesitating over what she carries, `t` seconds in.
 */
export type Gesture = { kind: "reach"; at: Vec3; t: number; low: number; hands: Handover | null } | { kind: "hesitate"; why: Refusal; at: Vec3 | null; t: number };

/**
 * The movements of Interact, as trial values. Where her hand goes to lies below `hip` above her feet,
 * she squats as far as it is low, fully at `ground`, and leans; at `hip` or above she only reaches.
 * Each movement takes `s` seconds, during which further presses wait, and her hand arrives `contact`
 * seconds in, when the thing changes hands and the interaction takes effect. A full squat lowers her
 * hips `depth` metres and leans her `lean` radians: stand-ins, posed by code, until clips replace them.
 * The heights and the depth are the grown Elli's, `sized` where they are used for the figure in play
 * (../traversal/body.ts); the times and the lean are anyone's.
 */
export const MOVE = {
  hip: 0.9,
  ground: 0.3,
  reach: { s: 0.45, contact: 0.15 },
  squat: { s: 0.8, contact: 0.35, depth: 0.38, lean: 0.95 },
} as const;

/** How long a reach takes, during which further presses wait, and how long a hesitation shows, in seconds. */
export const REACH_S = MOVE.reach.s;
export const HESITATE_S = 1.2;

/** How far she squats for her hand to go to `at` with her feet at `feet`: 0 at her hips or above, 1 at the ground. */
export function squatFor(feet: Vec3, at: Vec3): number {
  const h = at.y - feet.y;
  const hip = sized(MOVE.hip);
  if (h >= hip - 1e-9) return 0;
  return Math.min(1, (hip - h) / (hip - sized(MOVE.ground)));
}

/**
 * A reach for `at`, as a press acts, with what changes hands. Standing, with her feet at `feet`, she
 * squats to take a thing from, or put it down at, a place below her hips. Using something, or giving
 * a thing away, is a reach.
 */
export function reachFor(at: Vec3, feet: Vec3 | null = null, hands: Handover | null = null): Gesture {
  const low = feet && (hands?.way === "take" || hands?.way === "put") ? squatFor(feet, at) : 0;
  return { kind: "reach", at, t: 0, low, hands };
}

/** The movement a reach makes: a squat for something low, else a reach. */
const movementOf = (g: { low: number }) => (g.low > 0 ? MOVE.squat : MOVE.reach);

/** Whether her hand arrives, so the thing changes hands, within the next `dt` seconds of `g`. */
export function handsMeet(g: Gesture | null, dt: number): boolean {
  if (g?.kind !== "reach") return false;
  const { contact } = movementOf(g);
  return g.t < contact && g.t + dt >= contact;
}

const ease = (u: number) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};
const lerp = (a: Vec3, b: Vec3, u: number): Vec3 => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });

/**
 * How far the thing that changes hands is in her hold as she reaches, from 0, where it rests, to 1:
 * one she takes rests where it is until her hand arrives, then comes up with her hand into her hold;
 * one she puts down goes with her hand from her hold to where it comes to rest, and stays there. Null
 * outside such a movement.
 */
export function handedWeight(g: Gesture | null): number | null {
  if (g?.kind !== "reach" || !g.hands) return null;
  const { s, contact } = movementOf(g);
  if (g.hands.way === "take") return g.t < contact ? 0 : ease((g.t - contact) / (s - contact));
  return g.t < contact ? 1 - ease(g.t / contact) : 0;
}

/** Where the thing that changes hands is drawn (`handedWeight`), with her hold at `hold` (`heldAt`). */
export function handedAt(g: Gesture | null, hold: Vec3): Vec3 | null {
  const w = handedWeight(g);
  return w === null || g?.kind !== "reach" || !g.hands ? null : lerp(g.hands.thing, hold, w);
}

/**
 * What changes hands between `before` and `after`, the world before and after an interaction whose
 * hand goes to `at`, her feet at `feet`: a thing taken from where it rests, or one put down where it
 * comes to rest, or, given or spent, held out towards `at`, no lower than her hold. Nothing when what
 * she carries stays the same.
 */
export function handover(before: WorldState, after: WorldState, at: Vec3, feet: Vec3): Handover | null {
  if (before.carrying === after.carrying) return null;
  const spot = (o: ObjectState | undefined) => (o && typeof o.place === "object" ? { x: o.place.x, y: o.place.y ?? 0, z: o.place.z } : null);
  const yaw = (o: ObjectState | undefined) => ((o?.yaw ?? 0) * Math.PI) / 180;
  if (after.carrying !== null) {
    const from = before.objects[after.carrying];
    const thing = spot(from);
    return thing && { way: "take", thing, yaw: yaw(from) };
  }
  const to = after.objects[before.carrying!];
  const thing = spot(to);
  return thing ? { way: "put", thing, yaw: yaw(to) } : { way: "give", thing: { ...at, y: Math.max(at.y, feet.y + sized(HOLD.height)) }, yaw: NaN };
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
  return t >= (g.kind === "reach" ? movementOf(g).s : HESITATE_S) ? null : { ...g, t };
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
 * The pose a gesture asks for: how far her arm reaches towards its point, from 0 to 1, how far she
 * squats, from 0 to 1 (`MOVE.squat`), how high she lifts what she carries, from -1 (lowered, as if to
 * put it down) to 1 (raised above her shoulders, out of reach of the water), and where she looks: at
 * the point she reaches for, at what she carries, or at the spot she won't put it on. A reach and a
 * squat go down by the time her hand arrives, hold a moment and come back up.
 */
export interface GesturePose {
  reach: number;
  crouch: number;
  lift: number;
  look: "point" | "held" | null;
}

export function gesturePose(g: Gesture | null): GesturePose {
  if (!g) return { reach: 0, crouch: 0, lift: 0, look: null };
  if (g.kind === "reach") {
    const { s, contact } = movementOf(g);
    const k = envelope(g.t, contact, s);
    return { reach: k, crouch: k * g.low, lift: 0, look: "point" };
  }
  const k = envelope(g.t, 0.2, HESITATE_S);
  // Keeping it: she lowers it a little towards the ground, looks there, and draws it back. A climb or
  // a dive: she lifts it and looks at it.
  if (g.why === "keep") return { reach: 0, crouch: 0, lift: g.t < HESITATE_S / 2 ? -0.5 * k : 0, look: g.at ? "point" : "held" };
  return { reach: 0, crouch: 0, lift: k, look: "held" };
}

/**
 * Where her hands hold what she carries: `height` above her feet and `out` ahead of her, the way she
 * faces, and `lift` higher at a lift of 1. While she swims she holds it `swim` up, out of the water.
 * The three lengths are the grown Elli's, `sized` for the figure in play (`heldAt`); `swim` is a
 * share of the lift.
 */
export const HOLD = { height: 0.93, out: 0.3, lift: 0.75, swim: 0.8 } as const;

/**
 * Where her hands hold what she carries, with her feet at `feet`, facing `yaw` (0 faces +z, a
 * quarter turn +x) and lifted `lift`, from -0.5, lowered, to 1, raised: in front of her, turned with
 * her, so it is never behind her back. Only where it is drawn and where her arms and eyes go: what
 * she reaches and where she puts it down are her body's.
 */
export function heldAt(feet: Vec3, yaw: number, lift: number): Vec3 {
  const out = sized(HOLD.out);
  return { x: feet.x + Math.sin(yaw) * out, y: feet.y + sized(HOLD.height) + sized(HOLD.lift) * lift, z: feet.z + Math.cos(yaw) * out };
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

/** How long an approach may last, and how fast its step goes, in metres a second: the grown Elli's, `paced` for the figure in play. */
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
      const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
      velocity = { x: (dx / d) * speed, z: (dz / d) * speed };
    }
  }
  return { velocity, face, next: left > 0 ? { ...a, to, left } : null };
}
