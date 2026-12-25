// What a walking dead tree does, as postures one after another (./moves.ts), for the bodies made in
// ./wood.ts. It is slow, stands still before and after, and falls as a felled trunk does, all of a
// piece. Its hands never close. Numbers are Claude's trial values.

import type { Build } from "./frame";
import type { Key, Move } from "./moves";
import type { Hold } from "./posture";

const DEG = Math.PI / 180;
/** An arm hanging, a little forward and away from the trunk, its roots loose. */
const LOOSE: Hold = { at: [0.2, -0.95, 0.14], from: "level", elbow: [0.6, 0, -1], grip: 0.14 };

/** Lifts one arm slowly over its head, stands so, and brings it down across its front in one sweep. */
export const strike: Move = {
  label: "Strike",
  loops: false,
  seconds: 1.7,
  enter: 0.3,
  keys: [
    { t: 0, both: LOOSE },
    { t: 0.32, hips: [0, 0.97, -0.05], lean: [-3, 0, -10], back: [-6, 3, -14], head: [8, 0, 22], l: { at: [0.34, -0.72, 0.42], from: "level", elbow: [0.9, 0, -0.6], grip: 0.05 }, r: { at: [0.52, 0.5, 0.02], from: "level", elbow: [1, -0.2, -0.4], palm: [-0.3, 0, 1], along: [0.2, 1, 0.1], grip: 0.25 }, left: { at: [0.04, 0, 0.16], out: 6 }, right: { at: [0.08, 0, -0.16], out: 26 } },
    { t: 0.46, hips: [0, 0.96, -0.08], lean: [-5, 0, -14], back: [-9, 5, -20], head: [12, 0, 32], r: { at: [0.4, 0.84, -0.08], from: "level", elbow: [1, 0, -0.3], palm: [-0.3, 0, 1], along: [0.1, 1, 0.3], grip: 0.3 } },
    { t: 0.6 },
    { t: 0.7, ease: "in", hips: [0, 0.92, 0.04], lean: [6, 0, 0], back: [8, 0, 0], head: [-6, 0, 6], r: { at: [0.08, 0.36, 0.84], from: "level", elbow: [1, 0, -0.2], palm: [-0.4, -0.6, 0.5], along: [-0.1, 0.3, 1], grip: 0.05 }, left: { at: [0.05, 0, 0.3], out: 5 }, right: { at: [0.1, 0, -0.24], out: 30 } },
    { t: 0.79, ease: "none", hips: [0, 0.86, 0.12], lean: [18, 0, 10], back: [20, -3, 20], head: [-18, 0, -16], l: { at: [0.44, -0.66, -0.3], from: "level", elbow: [0.8, 0, -1], grip: 0.05 }, r: { at: [-0.3, -0.42, 0.78], from: "level", elbow: [1, 0, -0.2], palm: [-0.8, -0.4, 0], along: [-0.3, -0.7, 0.7], grip: 0 } },
    { t: 1, ease: "out", hips: [0, 0.86, 0.12], lean: [16, 0, 12], back: [18, -3, 22], head: [-20, 0, -20], r: { at: [-0.5, -0.7, 0.34], from: "level", elbow: [1, 0, -0.2], palm: [-0.8, -0.2, -0.4], along: [-0.6, -0.8, 0.1], grip: 0.1 } },
  ],
};

/** Leaning back by so many degrees over its heels, straight as a post. */
const leans = (t: number, by: number, arms: Hold): Key => ({ t, ease: "none", hips: [0, 0.985 * Math.cos(by * DEG), -0.985 * Math.sin(by * DEG)], lean: [-by, 0, 0], back: [0, 0, 0], both: arms, feet: { at: [0.03, 0.05 * Math.sin(by * DEG), 0], down: -Math.min(78, by) } });
const FLUNG: Hold = { at: [0.66, -0.3, 0.55], from: "level", elbow: [0.8, -1, 0], grip: 0 };

/** Is struck, stands rocking for a moment, and topples over backwards like a felled tree. `nods` is how far the heads are bent forward as it lies, in degrees: those of many stand off the ground behind it. */
export const topples = (nods = 16): Move => ({
  label: "Fall",
  loops: false,
  lies: { x: [-0.2, 0.2], y: 0.2, z: [-0.9, 0.05] },
  seconds: 2.1,
  enter: 0.15,
  keys: [
    { t: 0, both: LOOSE },
    { t: 0.12, ease: "out", hips: [0, 0.98, -0.05], lean: [-6, 0, 4], back: [-9, 4, 0], head: [16, 0, 0], both: { at: [0.5, -0.6, 0.45], from: "level", elbow: [0.8, 0, -0.6], grip: 0 } },
    { t: 0.26, hips: [0, 0.98, 0.02], lean: [3, 0, -2], back: [3, -2, 0], head: [0, 0, 0], both: LOOSE },
    { ...leans(0.38, 6, LOOSE), ease: "both", head: [nods * 0.3, 0, 0] },
    leans(0.5, 20, { ...FLUNG, at: [0.4, -0.7, 0.4] }),
    leans(0.58, 38, FLUNG),
    leans(0.645, 60, FLUNG),
    leans(0.695, 79, { ...FLUNG, at: [0.74, -0.1, 0.42] }),
    // It strikes the ground, rebounds a little, and lies.
    { t: 0.72, ease: "none", hips: [0, 0, -0.985], on: 0.0, lean: [-90, 0, 0], head: [nods, 0, 0], l: { at: [0.84, -0.32, -0.1], palm: [0, 0, 1], grip: 0.1 }, r: { at: [0.7, -0.6, -0.1], palm: [0, 0, 1], grip: 0.1 }, left: { at: [0.1, 0, -0.02], down: -74, out: 16, knee: [0.4, 1, 0] }, right: { at: [0.06, 0, 0], down: -74, out: 22, knee: [0.4, 1, 0] } },
    { t: 0.79, ease: "out", on: 0.045, lean: [-86, 0, 0], head: [nods + 4, 0, 0] },
    { t: 0.88, ease: "in", on: 0, lean: [-90, 0, 0], head: [nods, 0, 0] },
    { t: 1 },
  ],
});

/** Comes up out of water, upright and without a movement but the rising itself, its head hanging, and lifts the head when it stands. It begins `deep` metres under where it ends. */
export const rises = (b: Build, deep: number): Move => {
  const down = -deep / (b.height * (b.legs - 0.045));
  const at = (t: number, under: number, nod: number, more: Partial<Key> = {}): Key => ({ t, hips: [0, 0.985 + under, 0], lean: [0, 0, 0], back: [4 + nod * 0.1, 0, 0], head: [nod, 0, 0], both: LOOSE, feet: { at: [0.02, under, 0] }, ...more });
  return { label: "Rise out of water", loops: false, seconds: 6, enter: 0.01, keys: [at(0, down, 40), at(0.1, down, 40), at(0.78, 0, 40, { ease: "out" }), at(0.86, 0, 38), at(1, 0, 4)] };
};

/** Sits down and folds up until it is a stump: the knees drawn up before the trunk, the hands gone to the ground on both sides like two more roots, and the head hung down before the knees. */
export const sleep: Move = {
  label: "Sleep like a stump",
  loops: false,
  lies: { x: [-0.2, 0.2], y: 0.42, z: [-0.1, 0.28] },
  seconds: 3.6,
  enter: 0.5,
  keys: [
    { t: 0, both: LOOSE },
    { t: 0.32, hips: [0, 0.55, -0.16], lean: [26, 0, 0], back: [18, 0, 0], head: [6, 0, 0], both: { at: [0.42, -0.72, 0.4], from: "level", elbow: [1, 0, -0.5], grip: 0.1 }, feet: { at: [0.06, 0, 0.1], out: 12 } },
    { t: 0.58, hips: [0, 0, -0.18], on: 0.15, lean: [-6, 0, 0], back: [16, 0, 0], head: [20, 0, 0], both: { at: [0.5, 0.13, 0.2], from: "place", elbow: [1, 0.4, -0.2], palm: [0, -1, 0], along: [0.6, -0.1, 0.6], grip: 0.1 }, feet: { at: [0.05, 0, 0.34], out: 14, knee: [0.1, 1, 0.4] } },
    { t: 1, hips: [0, 0, -0.06], on: 0.16, lean: [4, 0, 0], back: [30, 0, 0], head: [158, 8, 0], feet: { at: [0.02, 0, 0.27], out: 18, knee: [0.1, 1, 0.3] }, l: { at: [0.34, 0.19, 0.2], from: "place", elbow: [1, 0.2, -0.3], palm: [0, -1, 0], along: [0.7, -0.2, 0.5], grip: 0.12 }, r: { at: [0.4, 0.23, 0.04], from: "place", elbow: [1, 0.2, -0.3], palm: [0, -1, 0], along: [0.9, -0.2, 0.1], grip: 0.12 } },
  ],
};

/** Goes bent under a full sack on its back, one hand at the sack's neck and the other hanging low. */
const bears = (t: number, by: number): Key => ({
  t, hips: [0, 0.95, -0.06], lean: [16 + by, 0, 0], back: [16, 0, 0], head: [-14, 0, 0],
  r: { at: [0.02, 0.03, 0.36], elbow: [0.9, -1, 0.2], palm: [-0.4, 0, -1], along: [-0.5, 0.9, -0.1], grip: 0.8 },
  l: { at: [0.22, -0.9, 0.3], from: "level", elbow: [0.6, 0, -1], grip: 0.14 },
  feet: { at: [0.06, 0, 0], out: 12 },
});
export const carry: Move = { label: "Carry a sack", loops: true, seconds: 4, enter: 0.6, tool: "sack", goes: { clip: "walk", build: { stoop: 34, knees: 0.03 }, manner: { step: 0.8, sway: 0.04, roll: 4 } }, keys: [bears(0, 0), bears(0.5, 1.5), bears(1, 0)] };

/** All that the devil of one head does. */
export const DEAD = (b: Build): Readonly<Record<string, Move>> => ({ strike, fall: topples(), rise: rises(b, 2.5), carry, sleep });
/** What he does when he has many heads. */
export const MANY = (nods: number): Readonly<Record<string, Move>> => ({ strike, fall: topples(nods) });

/** Bends down and stretches a hand out to somebody as small as a child, and holds it there, open. */
export const reach: Move = {
  label: "Reach out",
  loops: false,
  seconds: 1.8,
  enter: 0.4,
  keys: [
    { t: 0 },
    { t: 0.4, hips: [0, 0.97, -0.05], lean: [10, 0, 0], back: [14, 0, 4], head: [-4, 0, 0], l: { at: [0.16, -0.86, 0.3], from: "level", elbow: [0.6, 0, -1], grip: 0.25 }, r: { at: [0.02, -0.5, 0.62], from: "level", elbow: [0.6, -0.6, -0.4], palm: [-0.6, 0.6, 0], along: [0, -0.1, 1], grip: 0.2 }, left: { at: [0.02, 0, 0.12] }, right: { at: [0.03, 0, -0.1] } },
    { t: 1, hips: [0, 0.94, -0.07], lean: [20, 0, 0], back: [24, 0, 10], head: [-14, 0, -4], l: { at: [0.14, -0.88, 0.26], from: "level", elbow: [0.6, 0, -1], grip: 0.25 }, r: { at: [-0.04, -0.36, 0.88], from: "level", elbow: [0.6, -0.6, -0.4], palm: [-0.5, 0.8, 0], along: [0, 0.05, 1], grip: 0.12 }, left: { at: [0.03, 0, 0.26] }, right: { at: [0.04, 0, -0.16], out: 16 } },
  ],
};

/** The blow of who has the devil in them: the same as his, out of a bent back, the head hanging as it does. */
export const STRIKE_BENT: Move = { ...strike, keys: strike.keys.map((k) => ({ ...k, head: [(k.head?.[0] ?? 0) + 34, 0, (k.head?.[2] ?? 0) * 0.5] })) };
