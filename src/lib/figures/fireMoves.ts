// What people do at a small fire on the ground, as postures one after another (./moves.ts): they
// warm their hands, dig coals out of it with a long shovel and tip them to somebody, bank it, and
// sit down by it. Numbers are Claude's trial values.

import { sitting, type Key, type Move } from "./moves";
import type { Hold } from "./posture";

/**
 * The long shovel, its handle's end in the right hand at `r`, reaching to where its pan is: each to
 * the left, up and ahead of his place, in leg's lengths. The pan's middle is 1.04 m from that hand,
 * so only the way from one to the other counts. `shaft` is how far it is turned over to the left.
 */
type At = readonly [number, number, number];
const spade = (r: At, pan: At, shaft = 0): Partial<Key> => {
  const l = r.map((v, i) => v + (pan[i]! - v) * 0.38) as unknown as At;
  return {
    shaft,
    r: { at: [-r[0], r[1], r[2]], from: "place", elbow: [1, 0, -0.8] },
    l: { at: [...l], from: "place", elbow: [1, -0.5, -0.2] },
  };
};
const STANCE: Partial<Key> = { left: { at: [0.08, 0, 0.28], out: 12 }, right: { at: [0.1, 0, -0.16], out: 30 } };
/** The shovel stood before him with its pan on the ground, the right hand closed over its end. */
const stood = (r: At, pan: At): Partial<Key> => {
  const held = spade(r, pan);
  return { ...held, r: { ...held.r!, round: true } };
};
const RESTS: Partial<Key> = { ...STANCE, hips: [0, 0.97, 0], lean: [3, 0, -4], back: [5, 0, -4], head: [4, 0, 8], ...stood([-0.2, 1.36, 0.34], [-0.26, 0.1, 0.68]) };
/** It held low over the fire's edge. */
const LOW: Partial<Key> = { ...STANCE, hips: [0, 0.95, -0.02], lean: [8, 0, -14], back: [10, 0, -12], head: [2, 0, 20], ...spade([-0.32, 1.02, 0.02], [0, 0.14, 0.86]) };
/** It lifted level and full, at the height of the waist. */
const LIFTED: Partial<Key> = { ...STANCE, hips: [0, 0.955, -0.04], lean: [6, 0, -12], back: [2, 0, -12], head: [8, 0, 18], ...spade([-0.32, 0.98, -0.02], [0, 1.02, 1.12]) };

const scoop: Move = {
  label: "Lift a shovelful out of the fire",
  loops: false,
  seconds: 3.4,
  enter: 0.5,
  tool: "shovel",
  keys: [
    { t: 0, ...LOW },
    { t: 0.2, hips: [0, 0.8, -0.1], lean: [38, 0, -16], back: [26, 0, -14], head: [-6, 0, 16], ...spade([-0.35, 0.86, -0.02], [-0.02, 0.1, 0.86]) },
    // Its pan goes in under the coals along the ground.
    { t: 0.36, ease: "in", hips: [0, 0.7, 0.02], lean: [52, 0, -16], back: [28, 0, -14], ...spade([-0.36, 0.7, 0.16], [0, 0.09, 1.16]) },
    { t: 0.46, hips: [0, 0.71, 0.02], ...spade([-0.36, 0.6, 0.15], [0, 0.14, 1.24]), load: 1 },
    { t: 0.8, ...LIFTED },
    { t: 1, head: [8, 0, 14] },
  ],
};

/** Full, but down over the fire again, where it hides nobody behind it. */
const HELD_LOW: Partial<Key> = { ...STANCE, hips: [0, 0.95, -0.03], lean: [7, 0, -12], back: [6, 0, -12], head: [4, 0, 18], ...spade([-0.32, 1, -0.02], [0, 0.4, 0.98]), load: 1 };
const holdFull: Move = {
  label: "Hold the full shovel over the fire",
  loops: true,
  seconds: 4.4,
  enter: 0.9,
  tool: "shovel",
  keys: [{ t: 0, ...HELD_LOW }, { t: 0.5, back: [5, 0, -13], head: [0, 0, 16], ...spade([-0.32, 1.01, -0.02], [0, 0.43, 0.98]) }, { t: 1, ...HELD_LOW }],
};
const raiseFull: Move = {
  label: "Raise the full shovel",
  loops: false,
  seconds: 1.5,
  tool: "shovel",
  keys: [{ t: 0, ...HELD_LOW }, { t: 0.8, ...LIFTED, load: 1 }, { t: 1, load: 1 }],
};

/** Over the shirt that somebody holds out to him. */
const over = (shaft: number, up = 0): Partial<Key> => spade([-0.32, 1.2 + up, -0.08], [0, 1.34 + up, 1.08], shaft);
const tip: Move = {
  label: "Tip the shovel to somebody",
  loops: false,
  seconds: 4.4,
  enter: 0.4,
  tool: "shovel",
  keys: [
    { t: 0, ...LIFTED, load: 1 },
    { t: 0.24, hips: [0, 0.975, 0.02], lean: [7, 0, -10], back: [3, 0, -12], head: [12, 0, 16], ...over(0) },
    // The same slow turn of the wrist.
    { t: 0.5, ...over(62) },
    { t: 0.62, ...over(105), load: 0 },
    { t: 0.68, ...over(118, 0.02) },
    { t: 0.74, ...over(112, -0.01) },
    { t: 0.86, ...over(20) },
    { t: 1, ...LIFTED, head: [2, 0, 10], load: 0 },
  ],
};

const rest: Move = {
  label: "Stand with the shovel",
  loops: true,
  seconds: 6,
  enter: 0.7,
  tool: "shovel",
  keys: [{ t: 0, ...RESTS }, { t: 0.5, hips: [0.01, 0.96, 0], back: [4, 0, -6], head: [0, 0, 4] }, { t: 1, ...RESTS }],
};

/** Its pan turned over, he draws ash from beyond the fire over the coals to himself. */
const draws = (t: number, near: number, up = 0): Key => ({ t, ...STANCE, hips: [0, 0.76 + 0.02 * near, 0.03 - 0.1 * near], lean: [44, 0, -16], back: [26, 0, -14], head: [-6, 0, 16], ...spade([-0.35, 0.84 + 0.16 * near + up, 0.18 - 0.24 * near], [0, 0.06 + up, 1.06 - 0.42 * near], 178) });
const bank: Move = {
  label: "Bank the fire",
  loops: true,
  seconds: 3.2,
  enter: 0.8,
  tool: "shovel",
  keys: [draws(0, 0), draws(0.42, 1), draws(0.56, 0.95, 0.09), draws(0.84, 0, 0.09), draws(1, 0)],
};

/** Open hands over a low fire, `up` and `ahead` in leg's lengths, the palms down to it. */
const warmed = (up: number, ahead: number, out = 0.16): Hold => ({ at: [out, up, ahead], from: "place", elbow: [1, 0, -0.6], palm: [0.1, -0.85, 0.5], along: [-0.15, 0.3, 1], grip: 0.12 });
/** One hand rubbed over the other, `by` to and fro. */
const rubbed = (up: number, ahead: number, by: number): { l: Hold; r: Hold } => ({
  l: { at: [0.1, up, ahead + by], from: "place", elbow: [1, 0, -0.5], palm: [-1, 0, 0.1], along: [-0.45, 0.25, 0.8], grip: 0.25 },
  r: { at: [0.08, up, ahead - by], from: "place", elbow: [1, 0, -0.5], palm: [-1, 0, 0.1], along: [-0.45, 0.25, 0.8], grip: 0.25 },
});

/** Warms the hands over a fire a step ahead: holds them out, turns them, rubs them. `low` is how the body is. */
const warms = (low: Partial<Key>, up: number, ahead: number): Move => ({
  label: "Warm the hands",
  loops: true,
  seconds: 5.2,
  enter: 0.8,
  keys: [
    { t: 0, ...low, both: warmed(up, ahead) },
    { t: 0.26, both: warmed(up + 0.03, ahead - 0.02) },
    { t: 0.4, both: warmed(up - 0.01, ahead + 0.02) },
    { t: 0.52, ...rubbed(up + 0.08, ahead - 0.12, 0.05) },
    { t: 0.6, ...rubbed(up + 0.08, ahead - 0.12, -0.05) },
    { t: 0.68, ...rubbed(up + 0.08, ahead - 0.12, 0.05) },
    { t: 0.76, ...rubbed(up + 0.08, ahead - 0.12, -0.05) },
    { t: 1, ...low, both: warmed(up, ahead) },
  ],
});

/** Stooped to a hearth on the floor, a foot before the other. */
const STOOPED: Partial<Key> = { hips: [0, 0.66, -0.16], lean: [30, 0, 0], back: [30, 0, 0], head: [-18, 0, 0], left: { at: [0.08, 0, 0.2], out: 14 }, right: { at: [0.1, 0, -0.12], out: 24, down: 10 } };
const HEARTH = [0.5, 0.62] as const;
const drawBack: Move = {
  label: "Draw the hands back from the heat",
  loops: false,
  seconds: 2.6,
  enter: 0.8,
  keys: [
    { t: 0, ...STOOPED, both: warmed(...HEARTH) },
    { t: 0.42, both: warmed(HEARTH[0] - 0.03, HEARTH[1] + 0.02) },
    // Too hot: they fly up to his chest, and he straightens a little.
    { t: 0.52, ease: "out", hips: [0, 0.72, -0.2], lean: [18, 0, 0], back: [18, 0, 0], head: [-6, 0, 0], both: { at: [0.1, -0.12, 0.52], from: "level", elbow: [0.6, -1, -0.3], palm: [-0.2, 0.1, 1], along: [-0.05, 1, 0.25], grip: 0.1 } },
    { t: 0.66, head: [4, 0, 0] },
    { t: 0.84, hips: [0, 0.7, -0.18], lean: [22, 0, 0], back: [22, 0, 0], both: { at: [0.06, -0.22, 0.56], from: "level", elbow: [0.6, -1, -0.3], palm: [-0.3, -0.1, 1], along: [-0.1, 1, 0.45], grip: 0.2 } },
    { t: 1, head: [-4, 0, 0] },
  ],
};

/** Lays the right palm flat on the floor before him, on the right knee, the left hand on the other one. */
const palmDown: Move = {
  label: "Lay a palm on the floor",
  loops: false,
  seconds: 2.4,
  leave: 0.8,
  keys: [
    { t: 0 },
    { t: 0.45, hips: [0, 0.52, -0.08], lean: [16, 0, 0], back: [18, 0, 0], head: [8, 0, 0], l: { at: [0, 0.33, -0.06], from: "knee", elbow: [1, -0.1, -0.7], palm: [0, -1, 0], along: [-0.3, -0.2, 1], grip: 0.3 }, r: { at: [0.1, 0.5, 0.5], from: "place", elbow: [1, 0.2, -0.4], palm: [0, -1, 0.1], along: [-0.1, -0.4, 1], grip: 0.1 }, left: { at: [0.1, 0, 0.36], out: 14, knee: [0.35, 0.3, 1] }, right: { at: [0.03, 0.17, -0.4], down: 60, knee: [0.15, -0.4, 1] } },
    { t: 0.72, hips: [0, 0.41, 0], lean: [40, -8, 4], back: [36, -14, 4], head: [-4, 6, -2], l: { at: [0, 0.3, 0.02], from: "knee", elbow: [1, 0, -1], palm: [0, -1, 0], along: [-0.35, -0.3, 1], grip: 0.3 }, r: { at: [0.1, 0.05, 0.7], from: "place", elbow: [1, 0.2, -0.4], palm: [0, -1, 0], along: [-0.12, 0.05, 1], grip: 0 }, left: { at: [0.12, 0, 0.48], out: 14, knee: [0.35, 0.3, 1] }, right: { at: [0.03, -0.012, -0.46], down: 150, out: 0, knee: [0.12, -1, 0.35] } },
    { t: 1, head: [10, 0, 2] },
  ],
};

/** The poor man's, at the hearth on his floor. */
export const HEARTHSIDE: Readonly<Record<string, Move>> = { "warm-hands": warms(STOOPED, ...HEARTH), "draw-back": drawBack, "palm-down": palmDown };

/** Settles on a root of a tree, 0.35 m high, and stays, the hands on the knees. */
const settles: Move = { ...sitting({ both: { at: [0, 0.21, -0.22], from: "knee", elbow: [1, 0.1, -0.6], palm: [0, -1, 0], along: [-0.35, -0.35, 1], grip: 0.25 }, back: [8, 0, 0] }, 0.12, 0.35), label: "Sit down by the fire", seconds: 2.6, enter: 0.5 };

/** The tall traveller's, with the shovel. He has laid it down when he sits. */
export const STOKES: Readonly<Record<string, Move>> = { scoop, "hold-shovel": holdFull, "raise-shovel": raiseFull, "tip-shovel": tip, "shovel-rest": rest, "bank-fire": bank, "sit-down": settles };

/** Before he takes the corners of his coat, bent to them, and as he holds them out. */
const cornered = (out: number, up: number, ahead: number, grip: number, along: Hold["along"]): Hold => ({ at: [out, up, ahead], from: "place", elbow: [0.9, -0.2, -0.8], palm: [-1, 0.2, 0], along, grip });
/** The bent traveller's. He shows somebody how to hold something in a loose hem. */
export const SHOWS: Readonly<Record<string, Move>> = {
  "warm-hands": warms({ hips: [0, 0.9, -0.08], lean: [10, 0, 0], back: [14, 0, 0], head: [-4, 0, 0], left: { at: [0.06, 0, 0.12], out: 12 }, right: { at: [0.08, 0, -0.08], out: 20 } }, 0.78, 0.56),
  "hold-corners": {
    label: "Hold out the hem like a bowl",
    loops: false,
    seconds: 2.8,
    keys: [
      { t: 0 },
      { t: 0.3, hips: [0, 0.74, -0.14], lean: [32, 0, 0], back: [28, 0, 0], head: [0, 0, 0], both: cornered(0.27, 0.46, 0.3, 0.15, [-0.1, -0.8, 0.5]), feet: { at: [0.08, 0, 0], out: 14 } },
      { t: 0.4, both: cornered(0.27, 0.44, 0.3, 0.85, [-0.1, -0.8, 0.5]), gathered: { l: 1, r: 1 } },
      { t: 0.74, hips: [0, 0.94, -0.03], lean: [2, 0, 0], back: [2, 0, 0], head: [6, 0, 0], both: cornered(0.33, 1.1, 0.42, 0.85, [-0.1, 0.08, 1]) },
      { t: 0.86, head: [-6, 0, 0], both: cornered(0.33, 1.14, 0.5, 0.85, [-0.1, 0.1, 1]) },
      { t: 1, both: cornered(0.33, 1.13, 0.49, 0.85, [-0.1, 0.1, 1]) },
    ],
  },
  "sit-down": settles,
};
