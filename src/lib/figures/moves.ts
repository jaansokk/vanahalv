// What people do in the tellings, as postures one after another (./posture.ts). A movement is
// written once and fits a person of any size. Each has to read by its outline from 12 to 18 m, so
// limbs stand clear of the trunk and what goes up goes well up. A movement that doesn't go round
// ends in a pose that is held. Numbers are Claude's trial values.

import type { MadeMove } from "../made/contract";
import type { V3 } from "../made/kit";
import type { Build } from "./frame";
import type { HatFill, Tool } from "./held";
import type { Hold, Posture, Step } from "./posture";
import type { Manner } from "./tables";

/** A posture at a moment, from 0 to 1. What it leaves out is as the one before has it. `both` sets both hands, and `feet` both feet. */
export interface Key extends Partial<Omit<Posture, "on">> {
  t: number;
  /** How the movement comes into it: slowing at both ends by default, faster and faster as a blow does, slower and slower, or evenly. */
  ease?: "both" | "in" | "out" | "none";
  on?: number | null;
  both?: Hold;
  feet?: Step;
}

/** How somebody goes while they do something: the shared walk or run, their body and manner changed by the load, and the arms as the movement's first key has them. */
export interface Gait {
  clip: "walk" | "run";
  build?: Partial<Build>;
  manner?: Partial<Manner>;
  /** It is done only on the go, so they go in place when they don't move. */
  always?: true;
}

export interface Move extends Omit<MadeMove, "arms"> {
  /** How long it takes, or how long one round of it does. */
  seconds: number;
  /** How long a person takes to come into it from whatever they did before. */
  enter?: number;
  /** How long they take at least to come out of it into whatever they do next. */
  leave?: number;
  keys: readonly Key[];
  /** How high the seat is that the person sits on, in metres. Its front edge is at the person's place. */
  seat?: number;
  /** It is done on that seat from the first, by somebody who sits or lies there already: not by sitting down. */
  seated?: true;
  /** It is done with the arms alone, so the person can walk with it, or with the left arm alone, and the right one swings. */
  arms?: boolean | "left";
  /** With `arms`, once round is one stride as the person goes, so that what they carry sways and dips with their steps. */
  inStep?: true;
  /** Something is in the hands (./held.ts) while it lasts. */
  tool?: Tool;
  /** What is in the hands lies where they take it up until they have come to it: a bowl on a table. */
  waits?: true;
  /** It is in the hands only from here on, from 0 to 1, as what somebody else gives them. */
  takes?: number;
  /** What the hat in the hands is full of, where nobody says otherwise. */
  full?: HatFill;
  /** The movement they do instead of this one while they have their hat in a hand. */
  laden?: string;
  /** They go with it in a way of its own. */
  goes?: Gait;
}

const HANGING: Hold = { at: [0.13, -0.965, 0.1], from: "level", grip: 0.3 };
/** Standing at ease, which movements start from. */
export const STAND: Posture = {
  hips: [0, 0.985, 0],
  lean: [0, 0, 0],
  back: [2, 0, 0],
  head: [2, 0, 0],
  l: HANGING,
  r: HANGING,
  left: { at: [0.02, 0, 0] },
  right: { at: [0.02, 0, 0] },
};

/** The postures a movement goes through, each written out in full. */
export function whole(keys: readonly Key[]): { t: number; ease: NonNullable<Key["ease"]>; posture: Posture }[] {
  let last: Posture = STAND;
  return keys.map(({ t, ease = "both", both, feet, on, ...rest }) => {
    const next: Posture = { ...last, ...(both ? { l: both, r: both } : {}), ...(feet ? { left: feet, right: feet } : {}), ...rest };
    if (on === null || (rest.hips && on === undefined)) delete next.on;
    else if (on !== undefined) next.on = on;
    // A stick is in the hand or out of it.
    if (rest.laid) delete next.stick;
    else if (rest.stick) delete next.laid;
    last = next;
    return { t, ease, posture: next };
  });
}

/** A movement the other way round, from the pose it ends in back to where it began, in `seconds`: up again from where it has them lie. */
export function backwards({ keys }: Move, label: string, seconds: number): Move {
  const all = whole(keys);
  const turned = { both: "both", in: "out", out: "in", none: "none" } as const;
  return { label, loops: false, seconds, keys: all.map(({ t, posture }, i) => ({ t: 1 - t, ease: turned[all[i + 1]?.ease ?? "both"], ...posture })).reverse() };
}

/** Where a movement is at `t`, from 0 to 1: the two postures it is between, by number, and how far along. */
export function momentOf(keys: readonly { t: number; ease: NonNullable<Key["ease"]> }[], t: number): { from: number; to: number; u: number } {
  const to = Math.max(1, keys.findIndex((k) => k.t >= t));
  if (keys.length < 2 || t >= keys[keys.length - 1]!.t) return { from: keys.length - 1, to: keys.length - 1, u: 0 };
  const [a, b] = [keys[to - 1]!, keys[to]!];
  const x = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
  const u = b.ease === "in" ? x * x : b.ease === "out" ? 1 - (1 - x) ** 2 : b.ease === "none" ? x : x * x * (3 - 2 * x);
  return { from: to - 1, to, u };
}

/** A key with left and right changed over, for the other half of a movement that alternates. */
export function mirrored(k: Key): Key {
  const flip = (v: V3 | undefined): V3 | undefined => v && [v[0], -v[1], -v[2]];
  const out: Key = { ...k };
  if (k.hips) out.hips = [-k.hips[0], k.hips[1], k.hips[2]];
  for (const n of ["lean", "back", "head"] as const) if (k[n]) out[n] = flip(k[n])!;
  if (k.l || k.r) Object.assign(out, { l: k.r, r: k.l });
  if (k.left || k.right) Object.assign(out, { left: k.right, right: k.left });
  return out;
}

export const FORWARD: V3 = [0, 0, 1];
export const UPWARD: V3 = [0, 1, 0];

/** Sits down on a seat behind them, 0.45 m high unless it is said otherwise, feet on the ground before it. */
export const sitting = (end: Partial<Key>, apart: number, seat = 0.45): Move => ({
  label: "Sit",
  loops: false,
  seconds: 1.5,
  seat,
  keys: [
    { t: 0 },
    { t: 0.5, hips: [0, 0.78, -0.16], lean: [30, 0, 0], back: [16, 0, 0], head: [-12, 0, 0], both: { at: [0.02, 0.06, -0.12], from: "knee", palm: [0, -1, 0] }, feet: { at: [apart, 0, 0.1] } },
    { t: 1, hips: [0, 0, -0.4], on: seat, lean: [-4, 0, 0], back: [14, 0, 0], head: [-6, 0, 0], feet: { at: [apart, 0, 0.13], out: 10, knee: [apart, 0.2, 1] }, ...end },
  ],
});

const CLIMBING: readonly Key[] = [
  { t: 0, hips: [0.03, 0.95, 0.04], lean: [6, 4, 0], back: [-4, 6, 0], head: [-24, 0, 0], l: { at: [-0.1, 0.8, 0.52], from: "level", elbow: [1, -0.6, 0], palm: FORWARD, along: UPWARD, grip: 0.8 }, r: { at: [-0.08, 0.12, 0.62], from: "level", elbow: [1, -0.8, 0], palm: FORWARD, along: UPWARD, grip: 0.8 }, left: { at: [0.02, 0, 0.12], down: 10, knee: [0.35, 0, 1] }, right: { at: [0.04, 0.42, 0.24], down: 0, knee: [0.7, 0.2, 1] } },
];
const climbs = (t: number): Key => ({ ...CLIMBING[0]!, t });

/** The axe in the wood before him, its haft level and straight ahead and its edge down, his back bent over it. */
const axeDown = (t: number, ease?: Key["ease"]): Key => ({ t, ease, hips: [0, 0.84, -0.1], lean: [32, 0, 0], back: [24, 0, 0], head: [-6, 0, 0], haft: { at: [0, 0.77, 0.7], along: [0, -0.2, 1], apart: 0.2, elbow: [0.8, -0.3, -0.6] }, feet: { at: [0.2, 0, 0.04], out: 16 } });

/** On their knees at a water's edge, bowed over it `low` far, from 0 to 1, the hands cupped `up` of the way from the water to the mouth. */
const drinks = (t: number, low: number, up: number): Key => {
  const cupped: Hold = { at: [-0.2 - 0.04 * up, 0.06 + 0.72 * up - 0.02 * low, 0.86 - 0.3 * up], from: "place", elbow: [0.7, -0.5 - 0.5 * up, -0.3], palm: [-0.35, 1, 0.1 - 0.6 * up], along: [-0.3, 0.1 + 0.4 * up, 1], grip: 0.35 };
  return { t, hips: [0, 0.46, 0.02 - 0.02 * low], lean: [18 + 34 * low, 0, 0], back: [16 + 24 * low, 0, 0], head: [16 - 22 * low, 0, 0], both: cupped, feet: { at: [0.01, -0.012, -0.5 - 0.02 * low], down: 166, out: 0, knee: [0.1, -1, 0.35] } };
};
/** Kneels down to a water before them and drinks out of their hands, again and again. */
const DRINK: Move = { label: "Kneel and drink", loops: true, seconds: 3.4, enter: 1.1, keys: [drinks(0, 1, 0), drinks(0.2, 1, 0), drinks(0.45, 0.35, 1), drinks(0.68, 0.3, 1), drinks(1, 1, 0)] };

/** Stamps the snow off: each foot twice, up at the knee and down hard. */
const stamps = (t: number, up: number, s: "left" | "right"): Key => {
  const lifted = { at: [0.03, 0.02 + 0.2 * up, 0.12 * up] as V3, down: 10 * up, out: 10, knee: [0.2, 0.2, 1] as V3 };
  return { t, ease: up ? "out" : "in", hips: [(s === "left" ? -0.05 : 0.05) * (up ? 1 : 0.6), 0.965, 0], lean: [4 + 4 * up, 0, 0], back: [6, 0, 0], head: [up ? 12 : 8, 0, 0], both: { at: [0.2, -0.86, 0.16], from: "level", elbow: [0.8, 0, -1], grip: 0.4 }, left: { at: [0.03, 0, 0], out: 10 }, right: { at: [0.03, 0, 0], out: 10 }, [s]: up ? lifted : { at: [0.03, 0, 0.02], out: 10 } };
};
const STAMP: Move = {
  label: "Stamp the snow off",
  loops: false,
  seconds: 2.8,
  keys: [{ t: 0 }, ...(["left", "left", "right", "right"] as const).flatMap((s, i) => [stamps(0.12 + i * 0.22, 1, s), stamps(0.2 + i * 0.22, 0, s)]), { ...STAND, t: 1 }],
};

/** At a table 0.6 m high, 0.15 m over the seat, they have a bowl by its rim with the left hand and eat out of it with a spoon. Its middle is 0.47 m ahead of their place. */
const SPOON: Move = (() => {
  const { t: _, ...sits } = sitting({}, 0.08).keys[2]!;
  const rim: Hold = { at: [0.2, 0.9, 0.46], from: "place", elbow: [1, -0.2, -0.5], palm: [-0.7, -0.7, 0], along: [-0.35, -0.1, 1], grip: 0.4 };
  const dips = (out: number, up: number, ahead: number): Hold => ({ at: [out, up, ahead], from: "place", elbow: [1, -0.1, -0.4], palm: [-0.75, -0.5, -0.2], along: [-0.45, -0.75, 0.75], grip: 0.8 });
  const tastes: Hold = { at: [0.27, -0.09, 0.47], from: "head", elbow: [1, -0.4, 0.2], palm: [0, -0.25, -1], along: [-1, 0.1, -0.2], grip: 0.8 };
  return {
    label: "Eat with a spoon",
    loops: true,
    seconds: 4.2,
    enter: 0.8,
    seat: 0.45,
    tool: "spoon",
    keys: [
      { t: 0, ...sits, lean: [20, 0, 0], back: [20, 0, 0], head: [6, 0, 0], l: rim, r: dips(0.2, 1.05, 0.46) },
      { t: 0.1, r: dips(0.2, 0.98, 0.49) },
      { t: 0.18, r: dips(0.17, 0.99, 0.52) },
      { t: 0.26, r: { ...dips(0.18, 1.08, 0.46), along: [-0.7, -0.3, 0.6], palm: [-0.4, -0.6, -0.6] } },
      { t: 0.44, lean: [12, 0, 0], back: [18, 0, 0], head: [8, 0, 0], r: tastes },
      { t: 0.5, head: [13, 0, 0] },
      { t: 0.58, head: [6, 0, 0] },
      { t: 0.7, head: [0, 0, 6], r: { ...dips(0.2, 1.11, 0.45), along: [-0.7, -0.3, 0.6], palm: [-0.4, -0.6, -0.6] } },
      { t: 1, ...sits, lean: [20, 0, 0], back: [20, 0, 0], head: [6, 0, 0], l: rim, r: dips(0.2, 1.05, 0.46) },
    ],
  };
})();

/** A man's movements. */
export const MAN: Readonly<Record<string, Move>> = {
  sit: sitting({ both: { at: [0, 0.23, -0.24], from: "knee", elbow: [1, 0.1, -0.6], palm: [0, -1, 0], along: [-0.35, -0.35, 1], grip: 0.25 } }, 0.1),
  lie: {
    label: "Lie down",
    loops: false,
    lies: { x: [-0.16, 0.13], y: 0.2, z: [-0.48, 0.53] },
    seconds: 2.6,
    keys: [
      { t: 0 },
      { t: 0.3, hips: [0, 0.5, -0.12], lean: [12, 0, 0], back: [20, 0, 0], head: [-8, 0, 0], l: { at: [0.1, -0.7, 0.35], from: "level" }, r: { at: [0.25, -0.92, -0.3], from: "level", palm: [0, -1, 0] }, feet: { at: [0.05, 0, 0.1] } },
      { t: 0.55, hips: [0, 0, -0.05], on: 0, lean: [-24, 0, 0], back: [26, 0, 0], head: [4, 0, 0], l: { at: [0.1, 0.1, -0.2], from: "knee" }, r: { at: [0.3, -0.72, -0.35], from: "level", palm: [0, -1, 0] }, feet: { at: [0.05, 0, 0.62], down: -8 } },
      { t: 1, hips: [0, 0, 0.02], on: 0, lean: [-90, 0, 0], back: [3, 0, 0], head: [6, 10, 0], l: { at: [-0.42, -0.62, 0.3], elbow: [1, 0, -0.2], palm: [0, 0, -1], along: [-1, -0.2, 0] }, r: { at: [0.3, -0.92, -0.1], palm: [0, 0, 1] }, feet: { at: [0.09, 0, 1], down: -72, out: 18, knee: [0.2, 1, 0] } },
    ],
  },
  jump: {
    label: "Jump",
    loops: false,
    seconds: 1.3,
    enter: 0.15,
    keys: [
      { t: 0 },
      { t: 0.2, hips: [0, 0.72, -0.12], lean: [28, 0, 0], back: [16, 0, 0], head: [-16, 0, 0], both: { at: [0.16, -0.62, -0.72], from: "level", elbow: [0.5, 0, -1], grip: 0.4 }, feet: { at: [0.06, 0, 0] } },
      // The arms swing down past the thighs before they fly up.
      { t: 0.31, ease: "in", hips: [0, 0.86, -0.05], lean: [16, 0, 0], back: [6, 0, 0], both: { at: [0.24, -0.92, 0.12], from: "level", elbow: [0.7, 0, -0.8], grip: 0.4 } },
      { t: 0.44, ease: "none", hips: [0, 1.1, 0.04], lean: [2, 0, 0], back: [-6, 0, 0], head: [-10, 0, 0], both: { at: [0.42, 0.72, 0.42], from: "level", elbow: [1, -0.4, 0], grip: 0.2 }, feet: { at: [0.06, 0.12, -0.04], down: 48 } },
      { t: 0.58, ease: "out", hips: [0, 1.36, 0.06], back: [4, 0, 0], head: [2, 0, 0], both: { at: [0.62, 0.42, 0.4], from: "level", elbow: [1, -0.4, 0] }, left: { at: [0.1, 0.56, 0.22], down: 14 }, right: { at: [0.08, 0.44, -0.1], down: 40 } },
      { t: 0.74, ease: "in", hips: [0, 0.98, 0.02], lean: [8, 0, 0], both: { at: [0.6, -0.1, 0.35], from: "level" }, feet: { at: [0.08, 0.02, 0.04], down: 12 } },
      { t: 0.85, ease: "out", hips: [0, 0.76, -0.08], lean: [24, 0, 0], back: [12, 0, 0], head: [-14, 0, 0], both: { at: [0.35, -0.72, 0.35], from: "level" }, feet: { at: [0.08, 0, 0.02] } },
      { ...STAND, t: 1 },
    ],
  },
  drink: DRINK,
  stamp: STAMP,
  spoon: SPOON,
  climb: { label: "Climb", loops: true, seconds: 1.7, keys: [climbs(0), mirrored(climbs(0.5)), climbs(1)] },
  carry: {
    label: "Carry",
    loops: true,
    seconds: 3.2,
    arms: true,
    keys: [0, 0.5, 1].map((t) => ({ t, back: [t === 0.5 ? -7 : -5, 0, 0] as V3, head: [6, 0, 0] as V3, both: { at: [-0.16, t === 0.5 ? -0.43 : -0.45, 0.6] as V3, elbow: [0.75, -0.4, -1] as V3, palm: [0, 1, 0.2] as V3, along: [-0.55, 0.1, 1] as V3, grip: 0.45 } })),
  },
  pull: {
    label: "Pull",
    loops: true,
    seconds: 1.8,
    keys: [
      { t: 0, hips: [0, 0.86, 0.04], lean: [12, 0, 0], back: [14, 0, 0], head: [-12, 0, 0], l: { at: [-0.22, -0.08, 0.88], from: "level", grip: 1, palm: [-1, 0, 0] }, r: { at: [-0.3, -0.12, 0.72], from: "level", grip: 1, palm: [-1, 0, 0] }, left: { at: [0.06, 0, 0.36], out: 6 }, right: { at: [0.12, 0, -0.26], out: 32, down: 4 } },
      { t: 0.55, hips: [0, 0.76, -0.26], lean: [-24, 0, 0], back: [-4, 0, -10], head: [12, 0, 0], l: { at: [-0.22, -0.3, 0.52], from: "level", elbow: [1, 0.1, -1], grip: 1, palm: [-1, 0, 0] }, r: { at: [-0.3, -0.34, 0.34], from: "level", elbow: [1, 0.2, -1], grip: 1, palm: [-1, 0, 0] } },
      { t: 1, hips: [0, 0.86, 0.04], lean: [12, 0, 0], back: [14, 0, 0], head: [-12, 0, 0], l: { at: [-0.22, -0.08, 0.88], from: "level", grip: 1, palm: [-1, 0, 0] }, r: { at: [-0.3, -0.12, 0.72], from: "level", grip: 1, palm: [-1, 0, 0] } },
    ],
  },
  // The axe goes up and comes down before him in one upright plane, its head round the hands in an arc.
  chop: {
    label: "Chop",
    loops: true,
    seconds: 1.7,
    tool: "axe",
    keys: [
      axeDown(0),
      axeDown(0.22, "none"),
      { t: 0.46, ease: "in", hips: [0, 0.92, -0.03], lean: [10, 0, 0], back: [4, 0, 0], head: [0, 0, 0], haft: { at: [0, 1.52, 0.6], along: [0, 1, 0.45], apart: 0.2, elbow: [1, -0.7, -0.3] } },
      { t: 0.7, ease: "out", hips: [0, 0.97, 0.02], lean: [-8, 0, 0], back: [-14, 0, 0], head: [6, 0, 0], haft: { at: [0, 2.26, 0.08], along: [0, 0.55, -0.85], apart: 0.2, elbow: [1, 0, 0.6] } },
      { t: 0.88, ease: "in", hips: [0, 0.93, -0.03], lean: [10, 0, 0], back: [2, 0, 0], head: [2, 0, 0], haft: { at: [0, 1.85, 0.62], along: [0, 0.85, 0.5], apart: 0.2, elbow: [1, -0.5, 0] } },
      axeDown(1, "none"),
    ],
  },
  strike: {
    label: "Strike",
    loops: false,
    seconds: 0.95,
    enter: 0.12,
    keys: [
      { t: 0 },
      // The arm is drawn back out at the side before it goes up behind the head.
      { t: 0.27, ease: "none", hips: [0, 0.96, -0.07], lean: [-3, 0, -12], back: [-3, 3, -14], head: [3, 0, 17], l: { at: [0.13, -0.55, 0.45], from: "level", elbow: [0.6, -0.3, -0.7], grip: 0.6 }, r: { at: [0.72, 0.08, -0.12], from: "level", elbow: [0.9, 0, -0.7], grip: 0.7 }, left: { at: [0.04, 0.05, 0.15], out: 6 }, right: { at: [0.06, 0, -0.13], out: 22 } },
      { t: 0.5, hips: [0, 0.92, -0.14], lean: [-6, 0, -22], back: [-8, 6, -28], head: [4, 0, 34], l: { at: [0.12, -0.12, 0.66], from: "level", elbow: [1, -0.5, 0], grip: 0.9 }, r: { at: [0.42, 0.62, -0.32], from: "level", elbow: [1, 0.2, -0.6], grip: 1 }, left: { at: [0.06, 0, 0.3], out: 4 }, right: { at: [0.1, 0, -0.26], out: 36 } },
      // The fist comes over the shoulder, not through it.
      { t: 0.67, ease: "in", hips: [0, 0.88, 0], lean: [4, 0, -4], back: [4, 0, 0], head: [-6, 0, 0], l: { at: [0.32, -0.34, 0.24], from: "level", elbow: [0.7, 0, -0.7], grip: 0.85 }, r: { at: [0.16, 0.62, 0.42], from: "level", elbow: [1, 0, -0.3], grip: 1 }, left: { at: [0.06, 0.04, 0.37], out: 4 }, right: { at: [0.1, 0.02, -0.3], out: 32, down: 14 } },
      { t: 0.8, ease: "none", hips: [0, 0.82, 0.16], lean: [16, 0, 12], back: [18, -4, 26], head: [-16, 0, -24], l: { at: [0.5, -0.5, -0.3], from: "level", elbow: [0.4, 0.4, -1], grip: 0.8 }, r: { at: [-0.28, -0.06, 0.94], from: "level", elbow: [1, 0, -0.2], grip: 1 }, left: { at: [0.06, 0, 0.42], out: 4 }, right: { at: [0.1, 0.05, -0.34], out: 28, down: 28 } },
      { t: 1, ease: "out", hips: [0, 0.8, 0.17], r: { at: [-0.34, -0.2, 0.92], from: "level", elbow: [1, 0, -0.2], grip: 1 } },
    ],
  },
  fall: {
    label: "Fall",
    loops: false,
    lies: { x: [-0.16, 0.2], y: 0.17, z: [-0.78, 0.2] },
    seconds: 1.2,
    enter: 0.12,
    keys: [
      { t: 0 },
      { t: 0.22, ease: "out", hips: [0.02, 0.9, -0.14], lean: [-14, 0, 6], back: [-16, 6, 0], head: [14, 0, 0], both: { at: [0.78, 0.3, 0.25], from: "level", elbow: [0.4, -1, 0], grip: 0 }, left: { at: [0.06, 0.14, 0.26], down: -14 }, right: { at: [0.06, 0, 0] } },
      { t: 0.62, ease: "in", hips: [0.05, 0.06, -0.56], lean: [-58, 0, 8], back: [14, 0, 0], head: [22, 0, 0], both: { at: [0.72, 0.3, 0.45], from: "level", elbow: [0.4, -1, 0] }, left: { at: [0.12, 0.34, 0.16], down: -30, knee: [0.3, 1, 0.4] }, right: { at: [0.06, 0.02, 0.02], down: -16, knee: [0.3, 1, 0.4] } },
      { t: 0.8, ease: "in", hips: [0.05, 0, -0.62], on: 0, lean: [-90, 0, 8], back: [0, 0, 0], head: [2, 0, 24], l: { at: [0.86, 0.3, -0.12], palm: [0, 0, 1], grip: 0.3 }, r: { at: [0.8, -0.42, -0.12], palm: [0, 0, 1], grip: 0.3 }, left: { at: [0.18, 0, 0.18], down: -14, out: 26, knee: [0.7, 1, 0.2] }, right: { at: [0.12, 0, 0.36], down: -72, out: 24, knee: [0.4, 1, 0] } },
      { t: 1, ease: "out" },
    ],
  },
};

/** The way hands lie joined before the breast. */
const joined = (up: number): Hold => ({ at: [-0.25, -0.2 + up, 0.46], elbow: [0.55, -1, -0.1], palm: [-1, 0, 0], along: [0.13, 1, 0.3], grip: 0.08 });
const kneeling = (t: number, bow: number): Key => ({ t, hips: [0, 0.46, 0.02], lean: [4, 0, 0], back: [8 + bow, 0, 0], head: [24 + bow, 0, 0], both: joined(0), feet: { at: [0.01, -0.012, -0.5], down: 166, out: 0, knee: [0.1, -1, 0.35] } });

/** One round of a laugh: the head goes back, and the shoulders shake as the breath comes out. */
const LAUGH: readonly Key[] = Array.from({ length: 13 }, (_, i): Key => {
  const t = i / 12;
  const back = Math.sin(Math.PI * t) ** 0.7;
  const shake = i % 2 && t < 0.9 ? 1 : 0;
  return { t, hips: [0, 0.975 - 0.012 * shake, 0.03 * back], lean: [-4 * back, 0, 0], back: [6 - 24 * back + 5 * shake, 0, 0], head: [-26 * back - 4 + 6 * shake, 0, 0], l: { at: [-0.3, -0.46 + 0.02 * shake, 0.4], elbow: [1, 0.1, -0.5], palm: [0, 0, -1], along: [-1, 0, 0.1], grip: 0.15 }, r: { at: [-0.3, -0.62 + 0.02 * shake, 0.4], elbow: [1, 0.1, -0.5], palm: [0, 0, -1], along: [-1, 0, 0.1], grip: 0.15 }, feet: { at: [0.07, 0, 0], out: 12 } };
});

/** Fists on the hips, elbows wide. */
const AKIMBO: Hold = { at: [0.1, -0.56, 0.1], elbow: [1, 0, -0.35], palm: [-1, 0, -0.2], along: [-0.75, -0.65, 0.3], grip: 0.8 };
const guards = (t: number, look: number): Key => ({ t, hips: [0, 0.965, 0], lean: [0, 0, look * 0.08], back: [-3, 0, look * 0.2], head: [0, 0, look], both: AKIMBO, feet: { at: [0.13, 0, 0], out: 16 } });

/** A woman's movements. */
export const WOMAN: Readonly<Record<string, Move>> = {
  drink: DRINK,
  stamp: STAMP,
  spoon: SPOON,
  pray: { label: "Pray", loops: true, seconds: 4.4, enter: 0.9, keys: [kneeling(0, 0), kneeling(0.5, 9), kneeling(1, 0)] },
  sit: sitting({ both: { at: [-0.2, 0.37, -0.42], from: "knee", elbow: [1, 0, -0.6], palm: [0, -1, 0], along: [-0.9, -0.1, 0.55], grip: 0.3 } }, 0),
  carry: {
    label: "Carry",
    loops: true,
    seconds: 3.4,
    arms: true,
    keys: [0, 0.5, 1].map((t) => ({ t, back: [t === 0.5 ? -7 : -5, 0, 0] as V3, head: [10, 0, 0] as V3, l: { at: [-0.3, t === 0.5 ? -0.5 : -0.52, 0.48] as V3, elbow: [0.9, -0.5, -0.7] as V3, palm: [0, 0.8, -0.6] as V3, along: [-1, 0.1, 0.1] as V3, grip: 0.3 }, r: { at: [-0.3, t === 0.5 ? -0.36 : -0.38, 0.54] as V3, elbow: [0.9, -0.5, -0.7] as V3, palm: [0, 0.5, -0.9] as V3, along: [-1, 0.1, 0.1] as V3, grip: 0.3 } })),
  },
  lie: { ...MAN.lie!, keys: [...MAN.lie!.keys.slice(0, 3), { ...MAN.lie!.keys[3]!, both: undefined, l: { at: [-0.36, -0.58, 0.32], elbow: [1, 0, -0.2], palm: [0, 0, -1], along: [-1, -0.2, 0] }, r: { at: [-0.36, -0.52, 0.36], elbow: [1, 0, -0.2], palm: [0, 0, -1], along: [-1, -0.2, 0] }, head: [6, 0, 0], feet: { at: [0, 0, 1], down: -72, out: 8, knee: [0.1, 1, 0] } }] },
  laugh: { label: "Laugh", loops: true, seconds: 2, keys: LAUGH },
  guard: { label: "Stand guard", loops: true, seconds: 7, keys: [guards(0, 0), guards(0.12, 38), guards(0.42, 42), guards(0.6, -38), guards(0.88, -42), guards(1, 0)] },
};
