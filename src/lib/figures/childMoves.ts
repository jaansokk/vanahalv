// What the village's children do, as postures one after another (./moves.ts). A seat is high for
// them, so their feet hang. Numbers are Claude's trial values.

import { MAN, WOMAN, type Key, type Move } from "./moves";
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

/** A village boy's movements. */
export const BOY: Readonly<Record<string, Move>> = {
  // His hands hold on to the seat's edge beside him.
  sit: perched({ both: { at: [0.33, 0.87, -0.12], from: "place", palm: [0, -1, 0], along: [0.1, -0.35, 1], elbow: [0.9, 0.1, -0.8], grip: 0.4 } }),
  lie: MAN.lie!,
  curl,
  carry: MAN.carry!,
  jump: MAN.jump!,
  throw: throws,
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
