// What a man does with the front of his own shirt, as postures one after another (./moves.ts): he
// takes it up by the hem, carries something hot in it, tips it out. The cloth is the shirt he wears
// (./hang.ts). What is in it is a thing of the level's, between his palms (../made/things/fire.ts).
// All of these begin and end with the fold as `bear-shirt` has it, unless they say otherwise. Numbers
// are Claude's trial values.

import { STAND, type Key, type Move } from "./moves";
import type { Hold } from "./posture";

/** A corner of the hem in a closed hand, the thumb up, from the shoulder. The left and the right are the same. */
const corner = (out: number, up: number, ahead: number, more: Partial<Hold> = {}): Hold => ({ at: [out, up, ahead], from: "level", elbow: [0.9, -0.5, -0.8], palm: [-1, 0.25, 0], along: [-0.12, 0.08, 1], grip: 0.85, ...more });
/** The same from the ground where he stands, for what is low. */
const lowCorner = (out: number, up: number, ahead: number, more: Partial<Hold> = {}): Hold => ({ ...corner(out, up, ahead), from: "place", ...more });
const HELD = { l: 1, r: 1 } as const;

/** The fold level before his waist, the elbows bent and near his sides, so that the cloth hangs out before him and isn't one round heap with his arms. `by` lifts it, and `left` swings it to his left. */
const NEAR: Partial<Hold> = { elbow: [0.4, -1, -0.7] };
const borne = (by = 0, left = 0): Pick<Key, "l" | "r"> => ({ l: corner(0.085 + left, -0.62 + by, 0.43, NEAR), r: corner(0.085 - left, -0.62 + by, 0.43, NEAR) });
/** Standing with it, leaning back a little from the load. */
export const BEARS: Omit<Key, "t"> = { hips: [0, 0.98, 0.01], lean: [-1, 0, 0], back: [-2, 0, 0], head: [14, 0, 0], ...borne(), gathered: HELD, left: { at: [0.05, 0, 0.03], out: 12 }, right: { at: [0.05, 0, -0.02], out: 12 } };

/** Where the hem hangs beside his thighs, for the hands to take it. */
const atHem = (grip: number): Hold => lowCorner(0.24, 0.905, 0.1, { elbow: [0.8, 0, -1], palm: [-1, 0, 0], along: [-0.1, -1, 0.25], grip });

const gather: Move = {
  label: "Gather up the shirt",
  loops: false,
  seconds: 1.5,
  keys: [
    { t: 0 },
    { t: 0.3, hips: [0, 0.94, -0.05], lean: [10, 0, 0], back: [14, 0, 0], head: [16, 0, 0], both: atHem(0.1), feet: { at: [0.05, 0, 0], out: 12 } },
    { t: 0.42, both: atHem(0.85), gathered: HELD },
    { t: 0.72, hips: [0, 0.965, -0.02], lean: [3, 0, 0], back: [6, 0, 0], head: [20, 0, 0], both: corner(0.1, -0.72, 0.4) },
    { ...BEARS, t: 1 },
  ],
};

const bear: Move = {
  label: "Carry it in the shirt",
  loops: true,
  seconds: 3.4,
  arms: true,
  inStep: true,
  keys: [
    // It hangs from his hands: it swings over from one side to the other, and dips as each foot comes down.
    { ...BEARS, t: 0 },
    { t: 0.27, head: [18, 0, 3], ...borne(0.018, 0.026) },
    { t: 0.5, head: [6, 0, 0], ...borne(-0.004) },
    { t: 0.77, head: [8, 0, -3], ...borne(0.018, -0.026) },
    { ...BEARS, t: 1 },
  ],
};

const armsLength: Move = {
  label: "Hold it far off, then close",
  loops: false,
  seconds: 3.4,
  enter: 0.25,
  keys: [
    { ...BEARS, t: 0 },
    // Out and away from the heat, his body and his face drawn back from it.
    { t: 0.16, ease: "out", hips: [0, 0.96, -0.1], lean: [-8, 0, 0], back: [2, 0, 0], head: [-8, 0, 12], both: corner(0.06, -0.4, 0.92), right: { at: [0.06, 0, -0.16], out: 18 } },
    { t: 0.34, head: [2, 0, 9], both: corner(0.06, -0.42, 0.9) },
    { t: 0.52, head: [12, 0, 2] },
    { t: 0.62, both: corner(0.06, -0.44, 0.86) },
    { ...BEARS, t: 0.88 },
    { t: 1, head: [18, 0, 0] },
  ],
};

const coalsRoll: Move = {
  label: "The coals roll, and he levels them",
  loops: false,
  seconds: 2.2,
  keys: [
    { ...BEARS, t: 0 },
    { t: 0.3, hips: [0, 0.9, -0.08], lean: [16, 3, 0], back: [16, 4, 0], head: [-6, 0, 0], l: corner(0.09, -0.72, 0.5), r: corner(0.05, -0.62, 0.44) },
    // His left hand is the lower one, and they go that way.
    { t: 0.42, hips: [0, 0.87, -0.1], lean: [21, 5, 0], back: [19, 7, 0], head: [2, 0, 14], l: corner(0.12, -0.78, 0.52), r: corner(0.02, -0.56, 0.42) },
    { t: 0.56, ease: "out", hips: [0, 0.985, 0], lean: [-4, -2, 0], back: [-4, -3, 0], head: [22, 0, 16], l: corner(0.07, -0.5, 0.42), r: corner(0.06, -0.62, 0.42) },
    { t: 0.72, back: [-2, 0, 0], head: [22, 0, 8], l: corner(0.06, -0.64, 0.43), r: corner(0.06, -0.58, 0.43) },
    { ...BEARS, t: 1 },
  ],
};

/** Both corners low before him, over the floor, `up` and `ahead` in leg's lengths, the fists turned over. */
const overFloor = (up: number, ahead: number): Hold => lowCorner(0.27, up, ahead, { elbow: [1, 0.3, -0.3], palm: [-0.7, -0.6, 0.2], along: [-0.1, -0.75, 0.75] });
const tipOut: Move = {
  label: "Tip it out on the floor",
  loops: false,
  seconds: 2.8,
  keys: [
    { ...BEARS, t: 0 },
    { t: 0.24, hips: [0, 0.8, -0.16], lean: [36, 0, 0], back: [30, 0, 0], head: [-6, 0, 0], both: lowCorner(0.27, 0.72, 0.56, { along: [-0.1, -0.2, 1] }), feet: { at: [0.1, 0, 0.02], out: 16 } },
    { t: 0.36, ease: "in", hips: [0, 0.76, -0.2], lean: [44, 0, 0], back: [36, 0, 0], head: [-12, 0, 0], both: overFloor(0.5, 0.66), gathered: { ...HELD, spilt: 1 } },
    { t: 0.45, both: overFloor(0.62, 0.62) },
    { t: 0.51, both: overFloor(0.5, 0.66) },
    { t: 0.59, both: overFloor(0.62, 0.62) },
    { t: 0.65, both: overFloor(0.52, 0.64) },
    { t: 0.84, hips: [0, 0.94, -0.05], lean: [10, 0, 0], back: [14, 0, 0], head: [22, 0, 0], both: atHem(0.8) },
    { t: 0.9, both: atHem(0.1), gathered: { l: 0, r: 0, spilt: 1 } },
    { ...STAND, t: 1, head: [16, 0, 0], gathered: { l: 0, r: 0 } },
  ],
};

/** What both the poor man and the rich one do with their shirts. */
export const SHIRT: Readonly<Record<string, Move>> = { "gather-shirt": gather, "bear-shirt": bear, "arms-length": armsLength, "coals-roll": coalsRoll, "tip-out": tipOut };
