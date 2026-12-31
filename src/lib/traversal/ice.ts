// Level ice, such as a frozen puddle: where its ragged edge runs within its shape's box, and how Elli
// goes over it. She steps short and slowly on it, and only a run onto it from firmer ground has her
// glide: on the way she came, slowing evenly until she stands. Pure, so it can be tested. The steps
// themselves are in ./step.ts, and the drawing in ../../world/LevelIce.tsx. See ../level/README.md, Traversal.

import type { Flat, Vec3 } from "./body";

/** A sheet of level ice: its box on the ground, the height of its top, and what picks its edge. */
export interface Ice {
  id: string;
  at: Flat;
  half: Flat;
  top: number;
  /** Turns the waves of its edge, so that no two sheets have the same. */
  seed: number;
}

/** Trial values. Speeds are the grown Elli's, `paced` for the body in play. */
export const ICE = Object.freeze({
  /** Walking's and running's share of their speed on firm ground, and of their steps' length. */
  share: 0.7,
  /** The least speed that has her glide as she comes onto it: more than she gathers on the ice itself. */
  from: 2.64,
  /** The fastest she glides, however she came, and how much of her speed she loses each second: a run of 2.83 m/s takes her 4.2 m. */
  most: 4.5,
  slows: 0.95,
  /** Slower than this she steps on, if a direction is held. */
  steps: 0.6,
  /** How fast a direction held across her way moves her that way, in the view from above. */
  steer: 0.6,
  /** The share of her glide's speed that takes her on as she comes to stand on firm ground, a step or two. */
  stumbles: 0.6,
  /** Going slower than this share of her glide, something is in her way. */
  held: 0.7,
});

/** The most light sources one sheet gives back. */
export const MIRRORS = 4;

/** Where a sheet's edge lies: how square its corners are, and how far in from the box its waves come at most, as a share of the way from its middle. */
const EDGE = { square: 3.2, waves: 0.17 } as const;

const seeds = (id: string): number => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 6283) / 1000;
};

/** The ice of a shape `id` that is `size` large about `at`. */
export const iceOf = (id: string, at: readonly [number, number, number], size: readonly [number, number, number]): Ice => ({
  id,
  at: { x: at[0], z: at[2] },
  half: { x: size[0] / 2, z: size[2] / 2 },
  top: at[1] + size[1] / 2,
  seed: seeds(id),
});

/** How far out its edge lies at `angle` about its middle, as a share of the way to its box: at most 1. The angle is taken in the box's own proportions, as if it were square. */
export function edgeAt(ice: Ice, angle: number): number {
  const { square, waves } = EDGE;
  const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const box = (c ** square + s ** square) ** (-1 / square);
  const w = (n: number, k: number) => Math.sin(angle * n + ice.seed * k);
  // Long waves, and small ones over them, from -1 to 1 together.
  const wave = 0.36 * w(2, 1) + 0.26 * w(3, 2.3) + 0.16 * w(5, 3.1) + 0.12 * w(11, 4.7) + 0.1 * w(17, 5.9);
  // At its corners a superellipse goes past 1, and stays within the box.
  return box * (1 - waves * (0.5 + 0.5 * wave));
}

/** The point of its edge at `angle`. */
export function edgePoint(ice: Ice, angle: number): Flat {
  const r = edgeAt(ice, angle);
  return { x: ice.at.x + Math.cos(angle) * r * ice.half.x, z: ice.at.z + Math.sin(angle) * r * ice.half.z };
}

/** Whether (x, z) is on it. */
export function isOn(ice: Ice, x: number, z: number): boolean {
  const [u, v] = [(x - ice.at.x) / ice.half.x, (z - ice.at.z) / ice.half.z];
  if (Math.abs(u) > 1 || Math.abs(v) > 1) return false;
  return Math.hypot(u, v) <= edgeAt(ice, Math.atan2(v, u));
}

/** The ice under feet at `feet`, or null. */
export function iceAt(all: readonly Ice[], feet: Vec3): Ice | null {
  return all.find((i) => Math.abs(feet.y - i.top) < 0.12 && isOn(i, feet.x, feet.z)) ?? null;
}

/** A glide: the way she goes, a unit direction, and how fast. */
export interface Glide {
  dir: Flat;
  speed: number;
}

/**
 * A glide `dt` seconds on: how it goes on, or null as she stands, and how fast she goes meanwhile.
 * The speed is the frame's own mean, so that she gets as far at any number of frames a second.
 */
export function stepGlide(g: Glide, dt: number): { next: Glide | null; speed: number } {
  const left = g.speed - ICE.slows * dt;
  if (left <= 0) return { next: null, speed: dt > 0 ? (g.speed * g.speed) / (2 * ICE.slows * dt) : 0 };
  return { next: { ...g, speed: left }, speed: (g.speed + left) / 2 };
}
