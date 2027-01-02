// How someone turns to water in a staged moment: they go clear as ice from the feet up, melt, and run
// over the ground into a water, which takes them with rings on it. The moment's clock is all it goes
// by, so it lasts as long for every player, and a pause freezes it. Pure, so it can be tested.
// ../../world/Meltwater.tsx and ../../world/ice.ts draw it. See ./README.md, Staged moments.

import type { BeatDef, Id, LevelModule, Spot } from "./contract";

/** The trial values: shares of the time a melting takes, metres, and seconds. */
export const MELTING = Object.freeze({
  /** One that isn't clear as it begins to melt goes clear in this first share of it. */
  clears: 0.45,
  /** Of the melting itself: when the body has sunk down, when its water sets out, reaches the spot, and has all run in. */
  sunk: 0.66,
  sets: 0.12,
  reaches: 0.5,
  /** How far over the water it runs on past the edge, to where the rings spread from. */
  past: 0.25,
  /** How long the rings go on spreading after the first of the water comes in. */
  rings: 3.2,
});

/** One going clear, `at` seconds into it. */
export interface Clearing {
  seconds: number;
  at: number;
}

/** One melting, `at` seconds into it, and where its water runs to. `at` goes on past its end. */
export interface Melting extends Clearing {
  to: Spot;
  /** Whether it goes clear in the first part of it. */
  clears: boolean;
}

/** How far one has turned to water now. */
export interface Water {
  /** How much of it is clear, from its feet up, from 0 to 1. */
  clear: number;
  /** How far it has melted, from 0 to 1, when all of it has run away. */
  melt: number;
  /** Where its water runs to, or null before it melts. */
  to: Spot | null;
  /** Seconds since its water came to the spot, below 0 before. */
  since: number;
}

const ease = (u: number) => u * u * (3 - 2 * u);
const share = (from: number, to: number, u: number) => Math.min(1, Math.max(0, (u - from) / (to - from)));

/** How far one is that goes clear as `clear` has it and melts as `melt` has it, or null for one that does neither. */
export function waterOf(clear: Clearing | undefined, melt: Melting | undefined): Water | null {
  if (!clear && !melt) return null;
  const cleared = clear ? (clear.seconds > 0 ? Math.min(1, clear.at / clear.seconds) : 1) : 0;
  if (!melt) return { clear: cleared, melt: 0, to: null, since: -1 };
  const first = melt.clears ? melt.seconds * MELTING.clears : 0;
  const long = melt.seconds - first;
  const at = melt.at - first;
  return {
    clear: melt.clears ? Math.max(cleared, Math.min(1, melt.at / first)) : 1,
    melt: share(0, 1, long > 0 ? at / long : 1),
    to: melt.to,
    since: at - long * MELTING.reaches,
  };
}

/** What a melting of `melt` from 0 to 1 looks like: how far the body has sunk, and the stretch of its way its water lies on, from its tail to its front, from 0, where it stood, to 1, in the water. */
export function runOf(melt: number): { sunk: number; tail: number; front: number } {
  const { sunk, sets, reaches } = MELTING;
  const down = share(0, sunk, melt);
  return { sunk: ease(down) * 0.35 + down * down * 0.65, tail: ease(share(reaches, 1, melt)), front: ease(share(sets, reaches, melt)) };
}

/** Elli's own turning in the beats begun so far, the last of them `at` seconds in, or null where none has her turn. */
export function elliWater(begun: readonly BeatDef[], at: number): Water | null {
  let clear: Clearing | undefined;
  let melt: Melting | undefined;
  begun.forEach((b, i) => {
    const rest = begun.slice(i + 1, -1).reduce((sum, x) => sum + x.seconds, 0);
    const into = i === begun.length - 1 ? at : b.seconds + rest + at;
    if (b.elli?.clear && !clear) clear = { seconds: b.seconds, at: into };
    if (b.elli?.melt && !melt) melt = { seconds: b.seconds, at: into, to: b.elli.melt, clears: clear === undefined };
  });
  return waterOf(clear, melt);
}

/** Everyone whom a staged moment of the level may turn to water: companions, and "elli". */
export function whoMelts(module: Pick<LevelModule, "moments">): ReadonlySet<Id> {
  const beats = (module.moments ?? []).flatMap((m) => m.beats);
  return new Set(beats.flatMap((b) => [...(b.clear ?? []), ...Object.keys(b.melt ?? {}), ...(b.elli?.clear || b.elli?.melt ? ["elli"] : [])]));
}

/** A point of the way water runs, on the ground, and half as wide as it is there. */
export interface Runs {
  x: number;
  z: number;
  half: number;
  /** How far along it is, from 0 to 1, and to which side, a unit direction on the ground. */
  s: number;
  side: { x: number; z: number };
}

/** A number from 0 to 1 that belongs to `a` and `b`. */
const hash = (a: number, b: number) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

/**
 * The way the water of one who melts at `from` runs to `to`, in `n` steps: a puddle where they stood,
 * a crooked run no two of which go alike, and a fan where it comes to the water. It goes on a little
 * past the spot, under the surface.
 */
export function runnel(from: { x: number; z: number }, to: { x: number; z: number }, n: number): Runs[] {
  const far = Math.max(0.05, Math.hypot(to.x - from.x, to.z - from.z));
  const [dx, dz] = [(to.x - from.x) / far, (to.z - from.z) / far];
  const [pa, pb] = [hash(from.x, from.z) * 6.28, hash(from.z, to.x) * 6.28];
  const long = far + MELTING.past;
  const puddle = 0.38;
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    // It starts behind them, so that the puddle is round them.
    const d = -puddle + s * (long + puddle);
    const u = Math.max(0, d / long);
    const sways = Math.sin(u * Math.PI) * Math.min(0.22, far * 0.12);
    const off = sways * (Math.sin(d * 3.1 + pa) + 0.5 * Math.sin(d * 7.3 + pb));
    const round = Math.sqrt(Math.max(0, 1 - (d / puddle) ** 2)) * puddle;
    const run = (0.11 + 0.035 * Math.sin(d * 5.3 + pb) + 0.03 * Math.sin(d * 11.7 + pa)) * share(-0.1, 0.3, d);
    const fan = 0.16 * share(0.7, 1, u);
    return { x: from.x + dx * d - dz * off, z: from.z + dz * d + dx * off, half: Math.max(round, run) + fan, s, side: { x: -dz, z: dx } };
  });
}

/** The share of the runnel's length that lies before where they stand, in the puddle's far half. */
export const startOf = (runs: readonly Runs[], from: { x: number; z: number }): number => {
  let best = 0;
  let least = Infinity;
  for (const r of runs) {
    const d = Math.hypot(r.x - from.x, r.z - from.z);
    if (d < least) [least, best] = [d, r.s];
  }
  return best;
};
