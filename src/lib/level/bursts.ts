// Smoke, dust and crumbs that come once and are gone: what a thing appears out of, what a shaken
// ceiling lets fall, and what something that crumbles leaves in the air. Each is a list of grains, and
// where one is depends only on how long ago it began, so nothing has to be stepped or kept.
// ../../world/Burst.tsx draws them. Pure, so it can be tested.

import { mulberry32 } from "../random";
import type { Room } from "./roomLight";

type V3 = readonly [x: number, y: number, z: number];

/** One soft grain of it, in metres and seconds. */
export interface Grain {
  from: V3;
  /** How far it drifts before the air has stopped it. */
  drifts: V3;
  /** How fast the air stops it: the share of its way it has gone after a second is 1 - e^-this. */
  stops: number;
  /** How hard it falls, in metres a second squared, and the height it falls no lower than. */
  falls: number;
  floor: number;
  /** How wide it is as it comes and as it goes. */
  size: readonly [number, number];
  /** When it comes, and how long it lasts. */
  born: number;
  lasts: number;
  colour: string;
  /** How thick it is at its thickest, and how much of it is light of its own that goes out over its first third, both from 0 to 1. */
  thick: number;
  glows: number;
}

/** How long all of them last. */
export const lastsFor = (grains: readonly Grain[]): number => Math.max(0, ...grains.map((g) => g.born + g.lasts));

/** Where a grain is `t` seconds after the first of them came, and how far through its life, from 0 to 1, or null before and after it. */
export function grainAt(g: Grain, t: number): { at: V3; u: number } | null {
  const s = t - g.born;
  if (s < 0 || s > g.lasts) return null;
  const gone = 1 - Math.exp(-g.stops * s);
  return { at: [g.from[0] + g.drifts[0] * gone, Math.max(g.floor, g.from[1] + g.drifts[1] * gone - (g.falls * s * s) / 2), g.from[2] + g.drifts[2] * gone], u: s / g.lasts };
}

/** How a thing appears, as trial values: how long it takes to be there whole, from when its shape begins to show in the smoke, as a share of that, and how far its light goes out by then. */
export const APPEARS = Object.freeze({ seconds: 2.6, shows: 0.16, whole: 0.8, light: 1 });

/** How much of a thing shows, and how brightly it glows, `t` seconds after it began to appear over `seconds`: from nothing, all light at first, to as it is. */
export function appearing(t: number, seconds: number): { shows: number; glows: number } {
  const u = Math.min(1, Math.max(0, t / seconds));
  const s = Math.min(1, Math.max(0, (u - APPEARS.shows) / (APPEARS.whole - APPEARS.shows)));
  const shows = s * s * (3 - 2 * s);
  return { shows, glows: (1 - u) ** 1.4 };
}

/**
 * The puff a thing `size` metres across appears out of, round the origin, over `seconds`: it bursts out
 * along the ground, bright in its middle, and rises and thins. `still` for a player who asks for less
 * motion: it only comes and goes where it is.
 */
export function puff(size: number, seconds: number, still = false, seed = 5): Grain[] {
  const rand = mulberry32(seed);
  const r = Math.max(0.16, size / 2);
  const grains: Grain[] = [];
  const add = (count: number, of: (i: number) => Grain) => {
    for (let i = 0; i < count; i++) grains.push(of(i));
  };
  // The light it begins with.
  add(3, (i) => ({ from: [0, r * (0.5 + 0.35 * i), 0], drifts: [0, r * 0.5, 0], stops: 1.2, falls: 0, floor: 0, size: [r * (2.2 + i), r * (4.6 + 1.6 * i)], born: 0.05 * i, lasts: seconds * (0.72 - 0.12 * i), colour: ["#ffe2a6", "#ffc06a", "#ff9a45"][i]!, thick: 0.6, glows: 1 }));
  // Smoke that rolls out over the ground, and smoke that goes up.
  add(16, (i) => {
    const a = ((i + rand() * 0.8) / 16) * Math.PI * 2;
    const far = r * (1.5 + 1.7 * rand());
    return { from: [Math.cos(a) * r * 0.35, r * (0.25 + 0.4 * rand()), Math.sin(a) * r * 0.35], drifts: [Math.cos(a) * far, r * (0.25 + 0.7 * rand()), Math.sin(a) * far], stops: 2.6, falls: 0, floor: 0, size: [r * 0.9, r * (2.3 + rand())], born: 0.1 * rand(), lasts: seconds * (0.62 + 0.38 * rand()), colour: rand() < 0.5 ? "#a39a90" : "#8b847e", thick: 0.42, glows: 0.35 };
  });
  add(14, () => {
    const a = rand() * Math.PI * 2;
    return { from: [Math.cos(a) * r * 0.4 * rand(), r * 0.4, Math.sin(a) * r * 0.4 * rand()], drifts: [Math.cos(a) * r * 1.1 * rand(), r * (2.4 + 3.4 * rand()), Math.sin(a) * r * 1.1 * rand()], stops: 1.1, falls: 0, floor: 0, size: [r * 0.8, r * (2 + 1.5 * rand())], born: 0.35 * rand(), lasts: seconds * (0.6 + 0.4 * rand()) - 0.35, colour: rand() < 0.5 ? "#b0a79d" : "#7f7974", thick: 0.36, glows: 0.5 };
  });
  // Sparks of its light in the smoke.
  add(16, () => {
    const a = rand() * Math.PI * 2;
    const far = r * (1 + 2.4 * rand());
    return { from: [0, r * 0.5, 0], drifts: [Math.cos(a) * far, r * (1 + 3.5 * rand()), Math.sin(a) * far], stops: 1.5, falls: 0.12, floor: 0.01, size: [0.034, 0.014], born: 0.25 * rand(), lasts: seconds * (0.4 + 0.45 * rand()), colour: "#ffd58a", thick: 1, glows: 1 };
  });
  return still ? grains.filter((g) => g.size[1] > 0.05).map((g) => ({ ...g, from: [g.from[0] + g.drifts[0] * 0.5, g.from[1] + g.drifts[1] * 0.3, g.from[2] + g.drifts[2] * 0.5], drifts: [0, 0, 0] })) : grains;
}

/** How dust falls from a shaken ceiling, as trial values: from how far round Elli, how many places let it go, and how long it goes on. */
export const DUST = Object.freeze({ near: 3.4, places: 9, lasts: 2.6 });

/**
 * The dust that the ceiling of `room` lets fall, shaken `hard` from 0 to 1, about `at` on its floor: in
 * thin strings from a few places, as from the gaps along its beams, and a haze under them. Where, by `seed`.
 */
export function dustFall(room: Room, at: { x: number; y: number; z: number }, hard: number, seed: number): Grain[] {
  const rand = mulberry32(seed * 7919 + 3);
  const within = (v: number, i: 0 | 2) => Math.min(room.max[i] - 0.25, Math.max(room.min[i] + 0.25, v));
  const top = room.max[1] - 0.06;
  const grains: Grain[] = [];
  const places = Math.round(DUST.places * (0.55 + 0.45 * hard));
  for (let p = 0; p < places; p++) {
    const a = ((p + 0.7 * rand()) / places) * Math.PI * 2;
    const r = DUST.near * Math.sqrt(0.08 + 0.92 * rand());
    const [x, z] = [within(at.x + Math.cos(a) * r, 0), within(at.z + Math.sin(a) * r, 2)];
    const starts = 0.28 * rand();
    // Each lets go for a while, the most of it at once.
    for (let i = 0; i < 9 + 9 * hard; i++) {
      const late = starts + 0.9 * rand() ** 2.2;
      grains.push({ from: [within(x + (rand() - 0.5) * 0.5, 0), top, z + (rand() - 0.5) * 0.09], drifts: [(rand() - 0.5) * 0.16, 0, (rand() - 0.5) * 0.16], stops: 0.9, falls: 3.4 + 3.2 * rand(), floor: at.y + 0.015, size: [0.014 + 0.016 * rand(), 0.012], born: late, lasts: 1.05 + 0.5 * rand(), colour: rand() < 0.6 ? "#b99f74" : "#8a7657", thick: 0.75, glows: 0 });
    }
    for (let i = 0; i < 3; i++) {
      grains.push({ from: [x + (rand() - 0.5) * 0.35, top - 0.1, z], drifts: [(rand() - 0.5) * 0.3, -0.5 - 0.7 * rand(), (rand() - 0.5) * 0.3], stops: 1.1, falls: 0.35, floor: at.y + 0.15, size: [0.16, 0.6 + 0.35 * rand()], born: starts + 0.12 * i, lasts: DUST.lasts - starts - 0.24, colour: "#b7a68a", thick: 0.1 + 0.1 * hard, glows: 0 });
    }
  }
  return grains;
}

/** What comes off something that crumbles along `line`, from its last point to its first, over `seconds`: crumbs that drop, and a dust that rises a little and settles. */
export function crumble(line: readonly { x: number; y: number; z: number; wide: number }[], seconds: number, seed = 11): Grain[] {
  const rand = mulberry32(seed);
  const floor = Math.min(...line.map((p) => p.y)) - 0.02;
  return line.flatMap((p, i) => {
    const late = seconds * 0.8 * (1 - i / Math.max(1, line.length - 1));
    const about = (): V3 => [p.x + (rand() - 0.5) * p.wide, p.y + 0.02, p.z + (rand() - 0.5) * p.wide];
    const dust = (): Grain => ({ from: about(), drifts: [(rand() - 0.5) * 0.35, 0.16 + 0.3 * rand(), (rand() - 0.5) * 0.35], stops: 1.3, falls: 0.03, floor, size: [p.wide * 0.8, 0.3 + 0.25 * rand()], born: late + 0.3 * rand(), lasts: 1.3 + 0.7 * rand(), colour: rand() < 0.5 ? "#a2957f" : "#85796a", thick: 0.26, glows: 0 });
    const crumb = (): Grain => ({ from: about(), drifts: [(rand() - 0.5) * 0.3, 0.12 * rand(), (rand() - 0.5) * 0.3], stops: 2, falls: 2.4, floor, size: [0.024, 0.02], born: late + 0.25 * rand(), lasts: 1.2 + rand(), colour: rand() < 0.5 ? "#b9ab92" : "#6f6457", thick: 0.9, glows: 0 });
    return [dust(), dust(), crumb(), crumb(), crumb()];
  });
}

/** How the picture jolts as the place shakes, as trial values: how far at its hardest, in metres, how fast it dies down, and how long it goes on. */
export const JOLT = Object.freeze({ far: 0.15, dies: 4.4, seconds: 1.1 });

/** How far the camera is off its place `t` seconds after a blow as `hard` as from 0 to 1 says, along x, y and z, or null once it is still. */
export function joltAt(t: number, hard: number): V3 | null {
  if (t < 0 || t >= JOLT.seconds) return null;
  const k = JOLT.far * hard * Math.exp(-JOLT.dies * t) * Math.min(1, (JOLT.seconds - t) * 5);
  return [k * 0.55 * Math.sin(t * 53 + 0.6), k * Math.cos(t * 44), k * 0.45 * Math.sin(t * 61 + 2)];
}
