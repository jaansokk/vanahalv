// What the village's children do, as postures one after another (./moves.ts). A seat is high for
// them, so their feet hang. Numbers are Claude's trial values.

import { MAN, WOMAN, type Key, type Move } from "./moves";
import type { V3 } from "../made/kit";
import type { Hold } from "./posture";

/** Sits up on a seat 0.45 m high, the feet hanging clear of the ground. */
const perched = (hands: Partial<Key>): Move => ({
  label: "Sit",
  loops: false,
  seconds: 1.3,
  seat: 0.45,
  keys: [
    { t: 0 },
    { t: 0.5, hips: [0, 0.97, -0.24], lean: [26, 0, 0], back: [12, 0, 0], head: [-14, 0, 0], both: { at: [0.34, 0.86, -0.16], from: "place", palm: [0, -1, 0], along: [0, -0.2, 1], elbow: [1, 0, -0.6] }, feet: { at: [0.02, 0, 0.04] } },
    { t: 1, hips: [0, 0, -0.42], on: 0.45, lean: [-2, 0, 0], back: [9, 0, 0], head: [-3, 0, 0], left: { at: [0.02, 0.24, 0.1], down: 24, out: 4 }, right: { at: [0.02, 0.27, 0.15], down: 16, out: 4 }, ...hands },
  ],
});

/** Both hands drawn in before the face, for warmth. */
const tucked: Hold = { at: [-0.16, -0.08, 0.42], elbow: [0.2, -1, 0.6], palm: [-1, 0, 0], along: [-0.2, 0.9, 0.35], grip: 0.6 };

/** Lies down on the left side and draws arms and legs up small. The head is behind their place, as in lying down. */
const curl: Move = {
  label: "Curl up",
  loops: false,
  lies: { x: [-0.04, 0.32], y: 0.28, z: [-0.37, 0.22] },
  seconds: 3,
  keys: [
    { t: 0 },
    { ...MAN.lie!.keys[1]!, t: 0.26 },
    { ...MAN.lie!.keys[2]!, t: 0.48, feet: { at: [0.02, 0, 0.84], down: -20, knee: [0.1, 1, 0.3] } },
    { t: 0.76, hips: [0, 0, 0], on: 0.045, lean: [-76, 62, 0], back: [26, -16, 0], head: [14, 10, 0], both: { ...tucked, at: [-0.05, -0.3, 0.55] }, left: { at: [0.1, 0, 0.88], out: 40, roll: 70, down: -30, knee: [1, 0.4, 0] }, right: { at: [-0.08, 0.12, 0.86], out: -30, roll: -60, down: -30, knee: [-0.8, 0.7, 0] } },
    { t: 1, on: 0.068, lean: [-90, 84, 0], back: [46, -20, 0], head: [30, 4, 0], both: tucked, left: { at: [-0.1, -0.015, 0.26], out: 42, roll: 90, knee: [1, 0, -0.7] }, right: { at: [-0.13, 0.13, 0.29], out: -42, roll: -90, knee: [-1, 0, -0.7] } },
  ],
};

/** Throws overarm with the right hand, a step forward on the left foot. */
const throws: Move = {
  label: "Throw",
  loops: false,
  seconds: 1.35,
  enter: 0.15,
  keys: [
    { t: 0 },
    { t: 0.22, hips: [0, 0.95, -0.05], lean: [0, 0, -16], back: [0, 0, -14], head: [2, 0, 22], l: { at: [0.16, -0.5, 0.5], from: "level", elbow: [0.6, -0.3, -0.7] }, r: { at: [0.6, -0.3, -0.42], from: "level", elbow: [-0.3, -0.1, -0.6], grip: 0.8 }, left: { at: [0.04, 0.08, 0.14] }, right: { at: [0.05, 0, -0.06], out: 26 } },
    { t: 0.4, hips: [0, 0.91, -0.13], lean: [-10, 0, -30], back: [-12, -8, -26], head: [8, 6, 46], l: { at: [0.12, 0.12, 0.86], from: "level", elbow: [0.8, -0.6, 0], grip: 0.2 }, r: { at: [0.62, 0.34, -0.5], from: "level", elbow: [0.2, -1, -0.2], grip: 0.8 }, left: { at: [0.05, 0.12, 0.34], down: -8 }, right: { at: [0.06, 0, -0.16], out: 40 } },
    { t: 0.55, ease: "in", hips: [0, 0.88, 0.06], lean: [4, 0, -2], back: [-2, 4, 0], head: [0, 0, 6], l: { at: [0.42, -0.2, 0.3], from: "level", elbow: [0.6, 0, -0.8], grip: 0.4 }, r: { at: [0.3, 0.84, 0.18], from: "level", elbow: [1, -0.3, 0.3], grip: 0.6 }, left: { at: [0.05, 0, 0.44] }, right: { at: [0.06, 0.02, -0.24], out: 30, down: 14 } },
    { t: 0.66, ease: "none", hips: [0, 0.86, 0.14], lean: [16, 0, 16], back: [14, 6, 16], head: [-12, 0, -18], l: { at: [0.46, -0.46, -0.2], from: "level", elbow: [0.4, 0.4, -1] }, r: { at: [-0.06, 0.3, 0.9], from: "level", elbow: [1, 0, -0.2], grip: 0.05 }, right: { at: [0.06, 0.06, -0.28], out: 26, down: 34 } },
    { t: 0.8, ease: "out", hips: [0, 0.84, 0.18], lean: [24, 0, 22], back: [20, 4, 20], head: [-24, 0, -30], r: { at: [-0.42, -0.55, 0.62], from: "level", elbow: [1, 0.1, -0.2], grip: 0.2 } },
    { t: 1, hips: [0, 0.94, 0.14], lean: [6, 0, 4], back: [4, 0, 4], head: [-6, 0, -6], l: { at: [0.16, -0.94, 0.06], from: "level", grip: 0.3 }, r: { at: [0.1, -0.9, 0.22], from: "level", grip: 0.3 }, left: { at: [0.05, 0, 0.32] }, right: { at: [0.06, 0, -0.06], out: 20 } },
  ],
};

/** His hands hold on to the seat's edge beside him. */
const boySits = perched({ both: { at: [0.33, 0.87, -0.12], from: "place", palm: [0, -1, 0], along: [0.1, -0.35, 1], elbow: [0.9, 0.1, -0.8], grip: 0.4 } });

/** A hand at the mouth with something in it, from below and outside, its elbow lifted far out so that it shows from behind too. `off` is how far it is drawn away again. */
const bites = (off = 0): Hold => ({ at: [0.25 + 0.06 * off, -0.01 - 0.16 * off, 0.345 + 0.11 * off], from: "head", elbow: [1, -0.25, 0.3], palm: [-0.1, 0.1, -1], grip: 0.7 });

/** A hand in the hole in the wall before him, and one that has torn a piece out of it. */
const inHole = (out: number, up: number, grip: number): Hold => ({ at: [out, up, 0.77], from: "place", elbow: [1, -0.3, -0.2], palm: [-0.6, -0.8, 0], along: [-0.35, 0, 1], grip });
const tornOut: Hold = { at: [0.28, -0.2, 0.62], from: "level", elbow: [1, -0.1, -0.2], palm: [-0.6, -0.4, -0.7], grip: 0.85 };
/** The hand that has nothing to do meanwhile, before his belly. */
const idle: Hold = { at: [0.1, -0.5, 0.44], from: "level", elbow: [1, -0.1, -0.7], palm: [-0.3, -0.3, -0.9], grip: 0.45 };
const AT_WALL: Partial<Key> = { left: { at: [0.05, 0, 0.12], out: 10 }, right: { at: [0.07, 0, -0.12], out: 24 } };

/** Breaks pieces off a wall of bread before him, and eats: twice with the right hand and once with the left, no two of them alike. */
const eat: Move = {
  label: "Eat from a wall",
  loops: true,
  seconds: 5.6,
  enter: 0.5,
  laden: "eat-one-handed",
  keys: [
    { t: 0, ...AT_WALL, hips: [-0.02, 0.96, 0.05], lean: [8, -2, 6], back: [8, 0, 8], head: [-6, 0, -4], r: inHole(0.24, 1.62, 0.2), l: idle },
    { t: 0.04, r: inHole(0.22, 1.58, 0.9) },
    { t: 0.095, ease: "in", hips: [0, 0.965, -0.05], lean: [-3, 0, -6], back: [-2, 0, -10], head: [6, 0, 10], r: tornOut },
    { t: 0.15, ease: "out", hips: [0, 0.965, -0.02], lean: [4, 0, 0], back: [8, 0, -2], head: [21, -4, -4], r: bites() },
    { t: 0.185, head: [13, -4, -2] },
    { t: 0.215, head: [20, -4, -4], r: bites(0.1) },
    { t: 0.24, head: [9, -4, 2], r: bites(0.9) },
    // He chews, and the other hand goes for more.
    { t: 0.285, hips: [0.02, 0.96, 0.04], lean: [7, 0, -6], back: [7, 0, -9], head: [18, 0, 4], r: idle, l: inHole(0.2, 1.52, 0.2) },
    { t: 0.32, head: [8, 0, 6], l: inHole(0.2, 1.5, 0.9) },
    { t: 0.37, ease: "in", hips: [0, 0.965, -0.04], lean: [-2, 0, 5], back: [0, 0, 9], head: [6, 0, -8], l: tornOut },
    { t: 0.42, ease: "out", hips: [0, 0.965, -0.02], lean: [4, 0, 0], back: [8, 0, 2], head: [21, 4, 4], l: bites() },
    { t: 0.465, head: [15, 4, 2], l: bites(0.1) },
    { t: 0.49, head: [10, 5, 0], l: bites(0.8) },
    // What stuck out of his mouth goes in after it.
    { t: 0.52, head: [22, 4, 2], l: bites() },
    { t: 0.555, head: [16, 4, 2] },
    { t: 0.59, head: [9, 0, 0], l: { ...idle, at: [0.16, -0.4, 0.52] } },
    { t: 0.635, hips: [-0.02, 0.955, 0.05], lean: [8, 0, 6], back: [9, 0, 9], head: [16, 0, -2], l: idle, r: inHole(0.24, 1.66, 0.2) },
    // This one holds fast, and comes all at once.
    { t: 0.67, head: [-4, 0, -4], r: inHole(0.24, 1.62, 0.95) },
    { t: 0.725, hips: [-0.01, 0.95, -0.04], lean: [2, 0, -4], back: [4, 0, -6], head: [4, 0, 6], r: { ...inHole(0.26, 1.6, 0.95), at: [0.26, 1.6, 0.7] } },
    { t: 0.76, ease: "in", hips: [0, 0.965, -0.08], lean: [-7, 0, -8], back: [-6, 0, -12], head: [8, 0, 12], r: tornOut },
    { t: 0.815, ease: "out", hips: [0, 0.965, -0.02], lean: [3, 0, 0], back: [8, 0, -2], head: [22, -4, -4], r: bites() },
    { t: 0.85, head: [14, -4, -2] },
    { t: 0.88, head: [21, -4, -2], r: bites(0.1) },
    { t: 0.905, head: [10, -3, 0], r: bites(0.9) },
    { t: 0.935, head: [18, 0, 0], r: { ...idle, at: [0.22, -0.26, 0.58] } },
    { t: 1, hips: [-0.02, 0.96, 0.05], lean: [8, -2, 6], back: [8, 0, 8], head: [-6, 0, -4], r: inHole(0.24, 1.62, 0.2), l: idle },
  ],
};

/** A hand over the table before him: on its way over the edge, at the dishes, and at rest on the boards. */
const overTable = (out: number, up: number, ahead: number, grip: number): Hold => ({ at: [out, up, ahead], from: "place", elbow: [1, 0.15, -0.5], palm: [-0.2, -1, 0], along: [-0.25, -0.1, 1], grip });
const lifted = overTable(0.38, 1.54, 0, 0.3);
const onBoards: Hold = { ...overTable(0.22, 1.45, 0.35, 0.35), along: [-0.5, -0.05, 0.9] };
/** The right hand at rest is nearer the middle: his hat stands on the boards on that side. */
const atEdge: Hold = { ...overTable(0.1, 1.45, 0.36, 0.35), along: [-0.75, -0.05, 0.7] };
const seated = boySits.keys[2]!;
const onSeat = seated.both!;
const eatSitting: Move = {
  label: "Eat at a table",
  loops: true,
  seconds: 5.8,
  enter: 0.9,
  seat: 0.45,
  keys: [
    { ...seated, t: 0 },
    { t: 0.06, lean: [8, 0, 0], back: [12, 0, 0], head: [6, 0, 0], both: lifted },
    { t: 0.115, lean: [25, 0, 7], back: [19, 0, 9], head: [-12, 0, -4], r: overTable(-0.02, 1.48, 0.7, 0.15), l: onBoards },
    { t: 0.145, r: overTable(-0.03, 1.44, 0.71, 0.8) },
    { t: 0.205, lean: [3, 0, 0], back: [11, 0, -2], head: [18, -4, -4], r: bites() },
    { t: 0.24, head: [10, -4, -2] },
    { t: 0.27, head: [16, -4, -4], r: bites(0.1) },
    { t: 0.3, head: [5, -5, 2], r: bites(0.8) },
    { t: 0.335, lean: [9, 0, 0], back: [14, 0, 0], head: [15, 0, 4], r: atEdge },
    { t: 0.38, lean: [25, 0, -7], back: [19, 0, -9], head: [-10, 0, 6], l: overTable(0.22, 1.48, 0.71, 0.15) },
    { t: 0.41, l: overTable(0.23, 1.45, 0.72, 0.8) },
    { t: 0.47, lean: [3, 0, 0], back: [11, 0, 2], head: [18, 4, 4], l: bites() },
    { t: 0.505, head: [9, 4, 2] },
    // The next is on its way before this one is down.
    { t: 0.535, head: [15, 4, 2], l: bites(0.1) },
    { t: 0.575, lean: [20, 0, 6], back: [17, 0, 3], head: [4, 0, -4], l: { ...onBoards, at: [0.24, 1.5, 0.31] }, r: overTable(0.03, 1.48, 0.58, 0.15) },
    { t: 0.605, l: onBoards, r: overTable(0.02, 1.44, 0.59, 0.8) },
    { t: 0.66, lean: [2, 0, 0], back: [11, 0, -2], head: [19, -4, -4], r: bites() },
    { t: 0.695, head: [9, -4, -2] },
    { t: 0.73, head: [16, -4, -2], r: bites(0.1) },
    { t: 0.76, head: [6, -4, 0], r: bites(0.8) },
    // Full for the moment, he looks over what there is.
    { t: 0.8, lean: [9, 0, 0], back: [14, 0, 0], head: [14, 0, 8], r: atEdge },
    { t: 0.84, head: [3, 0, 12] },
    { t: 0.88, lean: [8, 0, 0], back: [12, 0, 0], head: [12, 0, 6], both: { ...lifted, grip: 0.4 } },
    { t: 0.935, lean: seated.lean, back: seated.back, head: [4, 0, 2], both: onSeat },
    { t: 0.97, head: [9, 0, 0] },
    { ...seated, t: 1 },
  ],
};

/** The forefinger of his left hand, up beside his face and out from him, where it stands clear of his clothes from any side. */
const fingerUp = (up = 0): Hold => ({ at: [0.32, 0.3 + up, 0.52], from: "level", elbow: [0.5, -1, 0.5], palm: [-0.8, 0.1, -0.6], along: [-0.25, 1, 0.1], grip: 0.95 });
/** At a table he holds up a finger and looks at it, then at what lies there, `towards` which his head turns, and then at who sits round the corner to his left. */
const minds = (label: string, towards: V3): Move => ({
  label,
  loops: true,
  seconds: 7.5,
  enter: 0.6,
  seat: 0.45,
  tool: "finger",
  keys: [
    { ...seated, t: 0 },
    { t: 0.06, lean: [2, 0, 0], l: { ...lifted, grip: 0.9 } },
    { t: 0.15, lean: [0, 0, 0], back: [6, 0, 5], head: [-2, 0, 34], l: fingerUp() },
    { t: 0.23, head: [1, 3, 32], l: fingerUp(0.05) },
    { t: 0.34, head: [-2, -2, 34], l: fingerUp(0.01) },
    { t: 0.42, lean: [5, 0, 0], back: [11, 0, towards[2] * 0.2], head: towards, l: fingerUp(-0.02) },
    { t: 0.56, head: [towards[0] - 3, 0, towards[2]], l: fingerUp(-0.02) },
    { t: 0.64, lean: [1, 0, 0], back: [6, 0, 8], head: [-3, 0, 48], l: fingerUp(-0.16) },
    { t: 0.8, head: [0, 4, 50], l: fingerUp(-0.18) },
    { t: 0.88, lean: seated.lean, back: seated.back, head: [2, 0, 14], l: { ...lifted, grip: 0.6 } },
    { t: 0.94, head: seated.head, l: onSeat },
    { ...seated, t: 1 },
  ],
});

/** On one knee before a heap: `low` is how far he is bent to it, from 0 to 1, and `turn` how far he is turned to the left, where he has the hat. It rests on his knee, the left hand on its brim. */
const kneels = (t: number, low: number, turn: number, r: Hold): Key => ({
  t, hips: [0, 0.46, -0.04 + 0.07 * low], lean: [6 + 26 * low, 0, turn * 0.5], back: [8 + 22 * low, 0, turn * 0.7], head: [8 - 20 * low, 0, turn * 0.4],
  l: { at: [0.6 + 0.03 * low, 0.93 - 0.05 * low, 0.44], from: "place", elbow: [1, 0, -0.6], palm: [-0.3, 1, 0], grip: 0.7 }, r,
  left: { at: [0.12, 0, 0.34], out: 16, knee: [0.4, 0.3, 1] }, right: { at: [0.02, -0.012, -0.52], down: 150, out: 0, knee: [0.12, -1, 0.35] },
});
const inGold = (out: number, up: number, ahead: number, grip: number): Hold => ({ at: [out, up, ahead], from: "place", elbow: [1, 0.5, -0.2], palm: [-0.35, -0.6, -0.7], along: [-0.15, -0.45, 1], grip });
const overHat = (up: number, grip: number): Hold => ({ at: [-0.28, up, 0.57], from: "place", elbow: [1, 0.5, 0], palm: [-0.3, -1, -0.1], along: [-0.95, -0.2, 0.4], grip });
/** On the way from the one to the other. */
const dragged = (up: number): Hold => ({ at: [-0.03, up, 0.68], from: "place", elbow: [1, 0.5, -0.1], palm: [-0.2, -0.6, -0.8], along: [-0.8, -0.35, 0.4], grip: 0.65 });
/** On one knee before a heap of gold, he scoops coins out of it and drags them into his hat, a big handful and a smaller one. */
const fill: Move = {
  label: "Fill his hat",
  loops: true,
  seconds: 3.3,
  enter: 0.8,
  tool: "hat",
  full: "gold",
  keys: [
    kneels(0, 0.8, -4, inGold(0.42, 0.92, 0.82, 0.1)),
    kneels(0.1, 1, 8, inGold(0.3, 0.55, 0.92, 0.3)),
    kneels(0.17, 0.9, 14, { ...inGold(0.14, 0.6, 0.88, 0.6), along: [-0.45, -0.4, 0.8] }),
    kneels(0.27, 0.35, 18, dragged(1.12)),
    kneels(0.34, 0, 20, overHat(1.3, 0.55)),
    kneels(0.41, 0.1, 18, overHat(1.16, 0.05)),
    kneels(0.55, 0.7, 0, inGold(0.52, 0.86, 0.72, 0.1)),
    kneels(0.63, 0.85, 6, inGold(0.42, 0.6, 0.86, 0.35)),
    kneels(0.7, 0.75, 12, { ...inGold(0.2, 0.66, 0.8, 0.6), along: [-0.45, -0.4, 0.8] }),
    kneels(0.79, 0.3, 18, dragged(1.1)),
    kneels(0.85, 0.05, 20, overHat(1.26, 0.5)),
    kneels(0.905, 0.1, 18, overHat(1.16, 0.05)),
    kneels(1, 0.8, -4, inGold(0.42, 0.92, 0.82, 0.1)),
  ],
};

/** Carries the full hat before his belly, a hand on its brim at either side. It is heavy, and he watches it. */
const brings = (t: number, up: number, look: number): Key => ({
  t, hips: [0, 0.975, -0.01], back: [-6 - up, 0, 0], head: [look, 0, 0],
  both: { at: [0.17, -0.47 + 0.02 * up, 0.56], elbow: [1, -0.15, -0.7], palm: [-0.4, 1, 0], grip: 0.72 }, feet: { at: [0.05, 0, 0], out: 12 },
});
const bring: Move = { label: "Carry the full hat", loops: true, seconds: 3.6, arms: true, tool: "hat", full: "gold", keys: [brings(0, 0, 20), brings(0.4, 1, 17), brings(0.6, 0.6, 4), brings(0.8, 0.1, 6), brings(1, 0, 20)] };

/** How the left hand has a hat of berries: over its brim from outside, near its front, with the arm round the rest of it. */
const overBrim: Pick<Hold, "palm" | "along" | "elbow" | "grip"> = { elbow: [1, 0.3, -0.7], palm: [0.15, -1, 0], along: [-0.35, -0.25, 0.9], grip: 0.6 };
/** Has a hat of berries against his left hip, the right arm free. It is light. Standing, he looks into it now and then, and about him. */
const light = (t: number, up: number, aside: number, pitch: number, yaw: number): Key => ({
  t, hips: [0.03 * aside, 0.978, 0], lean: [0, -2 * aside, 0], back: [-up, 3 * aside, yaw * 0.12], head: [pitch, 0, yaw], brim: 54,
  l: { ...overBrim, at: [0.58, -0.56 + 0.012 * up, 0.48] }, r: { at: [0.14, -0.95, 0.12], from: "level", grip: 0.3 }, left: { at: [0.05, 0, 0.03], out: 14 }, right: { at: [0.05, 0, -0.02], out: 14 },
});
const bringLight: Move = { label: "Carry the hat of berries", loops: true, seconds: 6.4, arms: "left", tool: "hat", full: "berries", keys: [light(0, 0, 0, 4, 0), light(0.18, 1, 0.6, 20, 24), light(0.36, 0, 0.8, 18, 22), light(0.5, 1, 0.8, 0, 8), light(0.68, 0, -0.6, 1, -20), light(0.86, 1, -0.6, 3, -8), light(1, 0, 0, 4, 0)] };

/** How long the round is in which he eats with one hand, in seconds. */
const EATS = 6.2;
/** One piece out of the wall and into his mouth with the right hand, from `s` seconds on, `slow` times as slowly as the first. */
const piece = (s: number, slow: number, out: number, up: number): Key[] => {
  const at = (by: number) => (s + by * slow) / EATS;
  return [
    { t: at(0), hips: [-0.02, 0.96, 0.05], lean: [8, -2, 6], back: [8, 0, 8], head: [-6, 0, -4], r: inHole(out, up, 0.2) },
    { t: at(0.22), r: inHole(out - 0.02, up - 0.04, 0.9) },
    { t: at(0.53), ease: "in", hips: [0, 0.965, -0.05], lean: [-3, 0, -6], back: [-2, 0, -10], head: [6, 0, 10], r: tornOut },
    { t: at(0.84), ease: "out", hips: [0, 0.965, -0.02], lean: [4, 0, 0], back: [8, 0, -2], head: [21, -4, -4], r: bites() },
    { t: at(1.03), head: [13, -4, -2] },
    { t: at(1.2), head: [20, -4, -4], r: bites(0.1) },
    { t: at(1.36), head: [9, -4, 2], r: bites(0.9) },
  ];
};
/** Eats from the wall with the hat against his hip meanwhile: the right hand does it all. */
const eatOneHanded: Move = {
  label: "Eat from a wall, his hat in the other hand",
  loops: true,
  seconds: EATS,
  enter: 0.5,
  tool: "hat",
  full: "berries",
  keys: [
    ...piece(0, 1, 0.24, 1.62).map((k, i) => (i ? k : { ...light(0, 0, 0, 0, 0), ...AT_WALL, ...k })),
    // He chews, and sees to his berries.
    { t: 1.75 / EATS, hips: [0.02, 0.965, 0], lean: [4, 0, 2], back: [6, 0, 6], head: [20, 0, 22], r: idle },
    { t: 1.95 / EATS, head: [15, 0, 22] },
    { t: 2.15 / EATS, head: [19, 0, 20] },
    ...piece(2.55, 1.12, 0.18, 1.5),
    { t: 4.35 / EATS, head: [16, 0, 0], r: { ...idle, at: [0.2, -0.32, 0.56] } },
    ...piece(4.6, 0.95, 0.27, 1.68),
    { ...piece(0, 1, 0.24, 1.62)[0]!, t: 1 },
  ],
};

/** On one knee before a low shrub: `low` is how far he is bent to it, from 0 to 1, and `turn` how far he is turned to the left. The left hand has the hat by its brim, on his thigh, and out over his knee towards the shrub as he bends. */
const crouches = (s: number, low: number, turn: number, head: V3, r?: Hold): Key => ({
  t: s / PICKS, hips: [0, 0.46, -0.05 + 0.07 * low], lean: [5 + 15 * low, 0, turn * 0.5], back: [9 + 36 * low, 0, turn * 0.7], head, brim: -45 + turn * 1.2,
  l: { ...overBrim, at: [0.58 + 0.09 * low, 1.02 - 0.06 * low, 0.15 + 0.14 * low], from: "place", along: [-0.3, -0.3, 0.9], elbow: [1, 0.2, -0.8] }, ...(r ? { r } : {}),
  left: { at: [0.12, 0, 0.34], out: 16, knee: [0.4, 0.3, 1] }, right: { at: [0.02, -0.012, -0.52], down: 150, out: 0, knee: [0.12, -1, 0.35] },
});
/** The right hand among the leaves, open, closed on a berry, and with it pulled off. */
const among = (out: number, up: number, ahead: number, grip: number): Hold => ({ at: [out, up, ahead], from: "place", elbow: [1, 0.35, -0.4], palm: [-0.6, -0.5, -0.5], along: [-0.2, -0.6, 0.8], grip });
/** One berry, from `s` seconds on: the hand reaches it, closes and tugs, all in `long` seconds. */
const plucks = (s: number, long: number, low: number, out: number, up: number, ahead: number, tug: V3 = [0.02, 0.1, -0.08]): Key[] => [
  crouches(s, low, 7, [2, 0, -4], among(out, up, ahead, 0.15)),
  crouches(s + long * 0.4, low, 7, [4, 0, -4], among(out - 0.01, up - 0.01, ahead + 0.01, 0.75)),
  { ...crouches(s + long, low - 0.09, 6, [1, 0, -2], among(out + tug[0], up + tug[1], ahead + tug[2], 0.7)), ease: "out" },
];
const overBerries = (up: number, grip: number): Hold => ({ at: [-0.16, up, 0.46], from: "place", elbow: [1, -0.3, -0.3], palm: [-0.2, -1, -0.1], along: [-0.95, -0.35, -0.1], grip });
/** What is in the hand goes into the hat: over it, let go, and shaken off. */
const drops = (s: number): Key[] => [
  crouches(s, 0, 10, [16, 0, 18], overBerries(1.22, 0.7)),
  crouches(s + 0.16, 0.02, 11, [20, 0, 18], overBerries(1.1, 0.1)),
  crouches(s + 0.28, 0, 11, [18, 0, 18], overBerries(1.16, 0.05)),
  crouches(s + 0.4, 0.02, 11, [19, 0, 18], overBerries(1.11, 0.1)),
];
/** How long one round takes, in seconds. */
const PICKS = 6.75;
const rests: Hold = { at: [0.02, 1.06, 0.42], from: "place", elbow: [1, 0, -0.5], palm: [-0.4, -0.9, 0], along: [-0.6, -0.2, 0.6], grip: 0.45 };
/** Down on one knee he picks a handful of berries into his hat and the next into his mouth, looks about him as he chews, and picks on. No two tugs are alike. */
const pick: Move = {
  label: "Pick berries into his hat",
  loops: true,
  seconds: PICKS,
  enter: 0.8,
  leave: 0.65,
  tool: "hat",
  full: "berries",
  keys: [
    ...plucks(0, 0.42, 0.95, -0.08, 0.54, 1),
    ...plucks(0.6, 0.36, 1, 0.04, 0.5, 1.02),
    ...plucks(1.14, 0.46, 0.92, -0.14, 0.56, 0.96),
    ...drops(2.05),
    ...plucks(2.95, 0.4, 0.96, 0.1, 0.52, 0.94),
    ...plucks(3.52, 0.38, 0.98, -0.04, 0.5, 1.04, [0.04, 0.12, -0.12]),
    crouches(4.4, 0.02, 0, [14, 0, -2], bites()),
    crouches(4.56, 0, 0, [4, 0, 0], bites()),
    crouches(4.74, 0, 0, [8, 0, 2], bites(0.9)),
    // He chews, and looks about him.
    crouches(5.05, 0.02, 2, [-6, 0, 20], rests),
    crouches(5.2, 0.02, 3, [-1, 0, 30]),
    crouches(5.38, 0, 3, [-7, 0, 34]),
    crouches(5.56, 0.02, 3, [-2, 0, 30]),
    crouches(5.8, 0, 0, [-7, 0, 4]),
    crouches(6.0, 0.02, -2, [-3, 0, -18]),
    crouches(6.2, 0.02, -2, [-7, 0, -24]),
    { ...crouches(PICKS, 0.95, 7, [2, 0, -4], among(-0.08, 0.54, 1, 0.15)) },
  ],
};

/** A village boy's movements. */
export const BOY: Readonly<Record<string, Move>> = {
  sit: boySits,
  lie: MAN.lie!,
  curl,
  carry: MAN.carry!,
  jump: MAN.jump!,
  throw: throws,
  eat,
  "eat-one-handed": eatOneHanded,
  "eat-sitting": eatSitting,
  // His hat stands on the table to his right, and the plate before him.
  "finger-or-hat": minds("Look from his finger to his hat", [22, 0, -30]),
  "finger-or-plate": minds("Look from his finger to the plate", [25, 0, 6]),
  fill,
  bring,
  "bring-light": bringLight,
  pick,
};

/** A village girl's. */
export const GIRL: Readonly<Record<string, Move>> = {
  sit: perched({ both: { at: [0.02, 1.1, -0.06], from: "place", palm: [0, -1, 0], along: [-0.5, -0.05, 0.9], elbow: [1, -0.1, -0.7], grip: 0.3 } }),
  // Her knees low, so that the dress covers them all the way down.
  lie: { ...WOMAN.lie!, keys: WOMAN.lie!.keys.map((k, i) => (i === 2 ? { ...k, feet: { at: [0.02, 0, 0.84], down: -20 } } : k)) },
  curl,
  carry: WOMAN.carry!,
  jump: MAN.jump!,
};
