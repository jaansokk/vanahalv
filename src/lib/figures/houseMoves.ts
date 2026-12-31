// What the two brothers do in and before a house, as postures one after another (./moves.ts): with a
// bed, a bowl, bread, a door's latch, the rail in a fence and one another. What stands still is
// given in metres from the ground where the person is, so that a level knows where to put it, and
// said with each movement. Numbers are Claude's trial values.

import { STAND, sitting, type Key, type Move } from "./moves";
import type { Hold } from "./posture";
import { BEARS } from "./shirtMoves";
import type { V3 } from "../made/kit";

/** How long both men's legs are, which a hand's place is given in, in metres. */
const LEG = 0.78;
/** A hand's wrist so many metres outwards, up and ahead of the person's place. Its palm is 8 cm further along. */
const hand = (out: number, up: number, ahead: number, more: Partial<Hold>): Hold => ({ at: [out / LEG, up / LEG, ahead / LEG], from: "place", ...more });
const FEET: Partial<Key> = { feet: { at: [0.05, 0, 0], out: 12 } };
/** A foot before the other. */
const STEP: Partial<Key> = { left: { at: [0.06, 0, 0.2], out: 10 }, right: { at: [0.07, 0, -0.14], out: 22 } };

// The bed. His place is 0 to 17 cm before the middle of its long side, and the head of it is to his
// right. A companion told to sit on its edge is put there (../level/sitting.ts).

/** How high the bed is, in metres. */
const BED = 0.46;
/** Each hand in the other armpit. Where a hand is turns with the chest, but which way it points and faces doesn't, and he lies along x. */
const armpits: Partial<Key> = {
  l: { at: [-0.34, -0.36, 0.3], elbow: [1, 0.3, -0.6], palm: [0, -1, -0.2], along: [-0.2, -0.45, 1], grip: 0.3 },
  r: { at: [-0.34, -0.42, 0.36], elbow: [-1, 0.3, 0.6], palm: [0, -1, 0.2], along: [0.2, -0.45, -1], grip: 0.3 },
};
/** Lying on his back, turned a little to the room, the knees drawn up from the cold. */
const asleep = (t: number, breath: number): Key => ({
  t, hips: [-0.08, 0, -0.64], on: BED, lean: [-90, -24, 90], back: [12 + breath, 0, 0], head: [16 + breath * 0.5, 0, -8], ...armpits,
  left: { at: [0.56, 0.49, -0.26], out: 84, down: -12, knee: [0.3, 1, 0.1] }, right: { at: [-0.86, 0.49, -0.16], out: -84, down: -12, knee: [-0.3, 1, 0.25] },
});
const sits = sitting({}, 0.1, BED).keys[2]!;
const onKnees: Hold = { at: [0, 0.23, -0.24], from: "knee", elbow: [1, 0.1, -0.6], palm: [0, -1, 0], along: [-0.35, -0.35, 1], grip: 0.25 };

const sleepCold: Move = { label: "Sleep in the cold", loops: true, seconds: 4.8, enter: 1.2, seat: BED, seated: true, keys: [asleep(0, 0), asleep(0.45, 5), asleep(0.55, 5), asleep(1, 0)] };
/** Rolled over to the room and curled up against the cold, `far` of the way from 0 to 1, and shaken `by` so many degrees. */
const curled = (t: number, far: number, by: number): Key => ({
  ...asleep(t, 0), lean: [-90, -24 - 30 * far + by, 90], back: [12 + 24 * far + by * 0.8, 0, 0], head: [16 + 14 * far - by, 0, -8],
  left: { at: [0.56 - 0.12 * far, 0.49, -0.26 + 0.2 * far], out: 84, down: -12, knee: [0.3, 1, 0.1 + 0.5 * far] }, right: { at: [-0.86 + 0.16 * far, 0.49, -0.16 + 0.16 * far], out: -84, down: -12, knee: [-0.3, 1, 0.25 + 0.5 * far] },
});
/** He shivers, turns over and curls up, and shivers again. He doesn't wake. */
const turnOver: Move = {
  label: "Shiver and turn over asleep",
  loops: true,
  seconds: 3.4,
  seat: BED,
  seated: true,
  keys: [asleep(0, 0), ...[-3, 3, -3, 3].map((by, i) => curled(0.07 + i * 0.03, 0.15, by)), curled(0.42, 1, 0), ...[-4, 4, -4, 4, -3, 3].map((by, i) => curled(0.47 + i * 0.03, 1, by)), curled(0.68, 1, 0), curled(0.76, 0.9, 0), asleep(1, 0)],
};
const wakeUp: Move = {
  label: "Wake up and sit on the bed",
  loops: false,
  seconds: 4.2,
  seat: BED,
  seated: true,
  keys: [
    asleep(0, 0),
    { t: 0.14, head: [30, 0, -14] },
    { t: 0.22, head: [22, 0, -4] },
    // Up on his left elbow and off the bed with his feet.
    { t: 0.5, hips: [-0.03, 0, -0.54], on: BED, lean: [-46, -10, 62], back: [30, 0, 0], head: [10, 0, -20], l: { at: [0.2, -0.75, -0.3], elbow: [0.6, 0, -1], palm: [0, -1, 0], grip: 0.2 }, r: { at: [0, -0.5, 0.5], elbow: [1, -0.4, 0], palm: [-0.3, -1, 0], grip: 0.3 }, left: { at: [0.42, 0.42, 0.04], out: 60, down: 0, knee: [0.4, 1, 0.5] }, right: { at: [-0.6, 0.44, 0.1], out: -56, down: 0, knee: [-0.3, 1, 0.6] } },
    { t: 0.74, hips: [0, 0, -0.41], on: BED, lean: [-6, 0, 12], back: [24, 0, 4], head: [6, 0, 0], both: onKnees, left: { at: [0.16, 0.04, 0.14], out: 16, knee: [0.2, 0.4, 1] }, right: { at: [0.02, 0.06, 0.16], out: 2, knee: [0.1, 0.4, 1] } },
    { ...sits, t: 0.86, back: [22, 0, 0], head: [10, 0, 0], both: onKnees },
    { ...sits, t: 1, back: [16, 0, 0], head: [-4, 0, 0], both: onKnees },
  ],
};

// The bowl: 24 cm wide, its rim 11 cm over what it stands on.

/** The right hand at the bowl's rim, with the bowl's middle so far to the left, its foot so high and so far ahead. */
const rimRight = (x: number, y: number, z: number, more: Partial<Hold> = {}): Hold => hand(0.146 - x, y + 0.08, z - 0.08, { elbow: [0.8, -0.6, -0.6], palm: [-1, 0.15, 0], along: [-0.05, 0.05, 1], grip: 0.55, ...more });

/** On a table or a chest 0.6 m high, its middle 0.42 m ahead. */
const LOW = [0.6, 0.42] as const;
const bent: Partial<Key> = { ...STEP, hips: [0, 0.94, -0.05], lean: [18, 0, 0], back: [16, 0, 0], head: [6, 0, 0] };
const turnBowl: Move = {
  label: "Turn a bowl over",
  loops: false,
  seconds: 4.4,
  tool: "bowl",
  waits: true,
  keys: [
    { t: 0, ...bent, r: rimRight(-0.02, ...LOW), l: { at: [0.12, -0.8, 0.3], from: "level", grip: 0.3 }, brim: 0 },
    { t: 0.1 },
    { t: 0.32, ...STEP, hips: [0, 0.97, 0], lean: [2, 0, 0], back: [6, 0, 0], head: [18, 0, 0], r: rimRight(0, 1.06, 0.36), l: hand(-0.05, 0.96, 0.26, { elbow: [0.8, -0.8, -0.4], palm: [0, 1, 0], along: [-0.5, 0.05, 1], grip: 0.1 }) },
    { t: 0.46, brim: 165 },
    { t: 0.52, r: rimRight(0, 1.075, 0.36), brim: 165 },
    { t: 0.56, r: rimRight(0, 1.05, 0.36) },
    { t: 0.64, head: [24, 0, 4], brim: 165 },
    { t: 0.78, head: [16, 0, 0], brim: 0, r: rimRight(0, 1.02, 0.38) },
    { t: 0.95, ...bent, r: rimRight(-0.02, ...LOW), l: { at: [0.12, -0.8, 0.3], from: "level", grip: 0.3 }, brim: 0 },
    { t: 1 },
  ],
};
/** Both hands at the two sides of something as wide as a bowl of a table's, 30 cm, its foot so high and its middle so far ahead. What it is stands on the level, and he has it in his hands from there on (../level/bearing.ts). */
const sides = (foot: number, ahead: number, grip = 0.5, wide = 0.148): Hold => hand(wide + 0.024, foot + 0.082, ahead - 0.055, { elbow: [0.9, -0.3, -0.7], palm: [-1, 0.12, 0], along: [-0.02, -0.1, 1], grip });
/** Before him, as high and as far as `carry` has it, so that he goes off with it as he stands. */
const BEFORE_HIM: Partial<Key> = { hips: [0, 0.985, 0], lean: [0, 0, 0], back: [-5, 0, 0], head: [6, 0, 0], both: sides(1.026, 0.417), left: { at: [0.02, 0, 0] }, right: { at: [0.02, 0, 0] } };

/** How far ahead of him something is that he takes up from the floor, and how far on a table, whose board is so high, in metres. */
export const TAKES = { floor: 0.62, table: 0.74, foot: 0.6 } as const;
const STOOPS: Partial<Key> = { hips: [0, 0.46, -0.16], lean: [44, 0, 0], back: [38, 0, 0], head: [-18, 0, 0], left: { at: [0.12, 0, 0.1], out: 16 }, right: { at: [0.13, 0, -0.14], out: 26, down: 14 } };
const OVER_TABLE: Partial<Key> = { hips: [0, 0.94, 0.01], lean: [36, 0, 0], back: [26, 0, 0], head: [-8, 0, 0], left: { at: [0.06, 0, 0.12], out: 10 }, right: { at: [0.07, 0, -0.14], out: 22, down: 6 } };
/** His hands are on it from 0.5 of the time, and it comes up with them. */
const liftLow: Move = {
  label: "Take something up from the floor",
  loops: false,
  seconds: 1.5,
  keys: [
    { t: 0 },
    { t: 0.24, hips: [0, 0.82, -0.12], lean: [28, 0, 0], back: [24, 0, 0], head: [-8, 0, 0], both: sides(0.22, 0.52, 0.15, 0.2), left: { at: [0.1, 0, 0.08], out: 14 }, right: { at: [0.1, 0, -0.1], out: 22 } },
    { t: 0.46, ...STOOPS, both: sides(0.035, TAKES.floor - 0.02, 0.2, 0.1) },
    { t: 0.54, both: sides(0.035, TAKES.floor - 0.02, 0.5, 0.1) },
    { t: 0.8, hips: [0, 0.88, -0.08], lean: [16, 0, 0], back: [12, 0, 0], head: [6, 0, 0], both: sides(0.68, 0.42) },
    { t: 1, ...BEFORE_HIM },
  ],
};
/** The same from a table. */
const takeUp: Move = {
  label: "Take something up from a table",
  loops: false,
  seconds: 1.3,
  keys: [{ t: 0 }, { t: 0.42, ...OVER_TABLE, both: sides(TAKES.foot, TAKES.table, 0.2) }, { t: 0.5, both: sides(TAKES.foot, TAKES.table) }, { t: 0.62, both: sides(TAKES.foot + 0.08, TAKES.table - 0.06) }, { t: 1, ...BEFORE_HIM }],
};
/** It stands there from 0.5 of the time on, and he takes his hands off it. */
const setDown: Move = {
  label: "Set something down on a table",
  loops: false,
  seconds: 1.2,
  enter: 0.2,
  keys: [{ t: 0, ...BEFORE_HIM }, { t: 0.36, ...OVER_TABLE, both: sides(TAKES.foot + 0.07, TAKES.table - 0.05) }, { t: 0.48, both: sides(TAKES.foot, TAKES.table) }, { t: 0.56, both: sides(TAKES.foot, TAKES.table, 0.15) }, { t: 0.68, both: sides(TAKES.foot + 0.05, TAKES.table - 0.06, 0.15, 0.21) }, { ...STAND, t: 1 }],
};
/** With a pile of them: he sets it down, and takes it up again at 0.5 of the time without the lowest. */
const setOne: Move = {
  label: "Set down the lowest of a pile",
  loops: false,
  seconds: 1,
  enter: 0.2,
  keys: [{ t: 0, ...BEFORE_HIM }, { t: 0.46, ...OVER_TABLE, both: sides(TAKES.foot + 0.03, TAKES.table) }, { t: 0.54, both: sides(TAKES.foot + 0.05, TAKES.table) }, { t: 1, ...BEFORE_HIM }],
};
/** Holds what he has in his hands a little way out, and draws it back. */
const offerBowl: Move = {
  label: "Hold a bowl out",
  loops: false,
  seconds: 1.9,
  keys: [
    { t: 0, ...BEFORE_HIM },
    { t: 0.4, hips: [0, 0.975, 0.02], lean: [8, 0, 0], back: [4, 0, 0], head: [8, 0, 0], both: sides(0.86, 0.56), left: { at: [0.05, 0, 0.12], out: 10 }, right: { at: [0.06, 0, -0.1], out: 20 } },
    { t: 0.62, head: [2, 0, 0], both: sides(0.88, 0.57) },
    { t: 1, ...BEFORE_HIM },
  ],
};

/** Looks at something for as long as it takes, and shifts his weight. */
const watch: Move = {
  label: "Stand and look at something",
  loops: true,
  seconds: 5.2,
  enter: 0.5,
  keys: [
    { ...STAND, t: 0, head: [-2, 0, 0] },
    { t: 0.3, hips: [0.012, 0.985, 0], head: [-5, 0, 5] },
    { t: 0.62, hips: [-0.012, 0.985, 0], head: [-2, 0, -4] },
    { t: 1, hips: STAND.hips!, head: [-2, 0, 0] },
  ],
};

// Seated at a table 0.6 m high, 15 cm over the seat. A bowl's middle is 0.47 m ahead of his place, which is itself 17 cm
// before the seat's front edge.

const SEAT = 0.45;
const seated = sitting({}, 0.1, SEAT).keys[2]!;
const atTable: Key = { ...seated, t: 0, lean: [6, 0, 0], back: [12, 0, 0], head: [4, 0, 0] };
const [onBoard, raised] = [sides(0.6, 0.47), sides(0.84, 0.3)];
const REST: Partial<Key> = { both: hand(0.16, 0.6, 0.12, { elbow: [1, 0, -0.5], palm: [-0.2, -1, 0], along: [-0.4, -0.1, 0.9], grip: 0.3 }) };
/** It is in his hands from 0.4 of the time. */
const bowlUp: Move = {
  label: "Take up a bowl",
  loops: false,
  seconds: 1.6,
  enter: 0.3,
  seat: SEAT,
  seated: true,
  keys: [{ ...atTable, ...REST }, { t: 0.34, lean: [20, 0, 0], back: [18, 0, 0], head: [4, 0, 0], both: { ...onBoard, grip: 0.2 } }, { t: 0.42, both: onBoard }, { t: 0.85, lean: [0, 0, 0], back: [12, 0, 0], head: [14, 0, 0], both: raised }, { t: 1, head: [10, 0, 0] }],
};
/** It stands again from 0.5 of the time. */
const bowlDown: Move = {
  label: "Put a bowl down",
  loops: false,
  seconds: 1.6,
  seat: SEAT,
  seated: true,
  keys: [{ ...atTable, lean: [0, 0, 0], head: [10, 0, 0], both: raised }, { t: 0.46, lean: [20, 0, 0], back: [18, 0, 0], head: [2, 0, 0], both: onBoard }, { t: 0.56, both: { ...onBoard, grip: 0.15 } }, { t: 1, lean: [4, 0, 0], back: [12, 0, 0], head: [-6, 0, -14], ...REST }],
};

// Bread.

/** Takes a piece that somebody holds out to him 1 m high, 0.3 m to his right and 0.25 m ahead of his place. */
const takeBread: Move = {
  label: "Take a piece of bread",
  loops: false,
  seconds: 2.6,
  seat: SEAT,
  seated: true,
  tool: "bread",
  takes: 0.5,
  keys: [
    { ...atTable, ...REST },
    { t: 0.1, head: [-8, 0, -34] },
    { t: 0.4, lean: [8, 0, -10], back: [10, 0, -14], head: [-4, 0, -20], r: hand(0.34, 0.98, 0.18, { elbow: [0.8, -0.8, -0.3], palm: [-0.5, 0.85, 0], along: [0.1, 0.1, 1], grip: 0.15 }) },
    { t: 0.5, r: hand(0.34, 0.98, 0.18, { elbow: [0.8, -0.8, -0.3], palm: [-0.5, 0.85, 0], along: [0.1, 0.1, 1], grip: 0.6 }) },
    { t: 0.85, lean: [4, 0, 0], back: [12, 0, 0], head: [16, 0, -6], r: hand(0.16, 0.9, 0.16, { elbow: [0.9, -0.5, -0.4], palm: [-0.4, 0.9, 0], along: [-0.4, 0.1, 1], grip: 0.6 }) },
    { t: 1, head: [8, 0, -14] },
  ],
};
/** With half a loaf on the table before him, 0.5 m ahead and 0.2 m to his left: the left hand holds it down, and the right one has its near corner. The corner comes off at 0.5 of the time, and is in his hand from there on. */
const holdsDown = (grip: number): Hold => hand(0.21, 0.755, 0.42, { elbow: [1, 0.1, -0.5], palm: [0, -1, 0.1], along: [0.05, -0.3, 1], grip });
const atCorner = (up: number, ahead: number, out: number, grip: number): Hold => hand(out, up, ahead, { elbow: [1, 0, -0.5], palm: [-0.35, -0.85, 0.2], along: [-0.35, -0.45, 1], grip });
const tearBread: Move = {
  label: "Tear a piece off a loaf",
  loops: false,
  seconds: 2.6,
  seat: SEAT,
  seated: true,
  tool: "bread",
  takes: 0.5,
  keys: [
    { ...atTable, ...REST },
    { t: 0.24, lean: [18, 0, 6], back: [18, 0, 4], head: [6, 0, 8], l: holdsDown(0.2), r: atCorner(0.76, 0.42, -0.02, 0.15) },
    { t: 0.32, l: holdsDown(0.45), r: atCorner(0.72, 0.45, -0.05, 0.6) },
    { t: 0.42, back: [18, 0, -2], r: { ...atCorner(0.735, 0.44, -0.04, 0.65), palm: [-0.8, -0.5, 0.2] } },
    // It gives, at last, all at once.
    { t: 0.5, ease: "in", back: [16, 0, -4], r: { ...atCorner(0.75, 0.42, -0.02, 0.65), palm: [-0.9, 0, 0.2] } },
    { t: 0.62, ease: "out", lean: [12, 0, 0], back: [14, 0, -6], r: hand(0.1, 0.9, 0.32, { elbow: [0.9, -0.5, -0.4], palm: [-0.6, 0.7, 0], along: [-0.3, 0.2, 1], grip: 0.6 }) },
    { ...atTable, t: 1, head: [10, 0, -4], l: REST.both!, r: hand(0.1, 0.92, 0.26, { elbow: [0.9, -0.5, -0.4], palm: [-0.4, 0.9, 0], along: [-0.35, 0.15, 1], grip: 0.6 }) },
  ],
};
const offered: Hold = { at: [-0.02, -0.52, 0.86], from: "level", elbow: [0.7, -1, -0.2], palm: [-0.2, 1, 0], along: [-0.1, 0.1, 1], grip: 0.45 };
/** Holds a piece out about a metre high, 0.55 m before him, and leaves his hand there. */
const giveBread: Move = {
  label: "Hold out a piece of bread",
  loops: false,
  seconds: 1.6,
  tool: "bread",
  keys: [
    { t: 0, ...FEET, r: { ...offered, at: [0.02, -0.5, 0.5] } },
    { t: 0.6, ...STEP, hips: [0, 0.965, 0.03], lean: [8, 0, 6], back: [4, 0, 6], head: [6, 0, -8], r: offered },
    { t: 1, head: [0, 0, -10], r: { ...offered, at: [-0.02, -0.53, 0.85] } },
  ],
};
/** Goes with the piece in his right hand, close to him. */
const bringBread: Move = {
  label: "Carry a piece of bread",
  loops: true,
  seconds: 3,
  arms: true,
  tool: "bread",
  keys: [0, 0.5, 1].map((t): Key => ({ t, l: { at: [0.13, -0.95, t === 0.5 ? 0.14 : 0.08], from: "level", grip: 0.3 }, r: { ...offered, at: [0.02, t === 0.5 ? -0.49 : -0.5, 0.5] } })),
};

// The rich man at his door: bread in the left hand, the right one on the latch. It is 0.95 m high, 0.5 m ahead of him and 0.1 m to his right.

const withBread: Hold = { at: [0.02, -0.52, 0.5], from: "level", elbow: [1, -0.8, -0.4], palm: [-0.7, 0.7, 0], along: [-0.4, 0.15, 1], grip: 0.6 };
const latch = (up: number, ahead: number, grip = 0.55): Hold => hand(0.1, up, ahead - 0.08, { elbow: [0.9, -0.5, -0.7], palm: [-0.35, -0.9, 0], along: [-0.1, 0.1, 1], grip });
const openLatch: Move = {
  label: "Lift the latch and open",
  loops: false,
  seconds: 2.4,
  tool: "bread-left",
  keys: [
    { t: 0, ...FEET, l: withBread },
    { t: 0.28, ...STEP, hips: [0, 0.95, 0], lean: [10, 0, 4], back: [10, 0, 2], head: [12, 0, -4], r: latch(0.93, 0.5, 0.3) },
    { t: 0.36, r: latch(0.94, 0.5, 0.7) },
    { t: 0.48, back: [8, 0, 2], r: latch(1.01, 0.5, 0.7) },
    // The door goes away from him, and he after it.
    { t: 0.85, hips: [0, 0.95, 0.12], lean: [10, 0, 12], back: [6, 0, 6], head: [-8, 0, -14], r: latch(1.0, 0.78, 0.6), left: { at: [0.06, 0, 0.32], out: 10 } },
    { t: 1, head: [-6, 0, -16] },
  ],
};
const behind: Hold = { at: [-0.22, -0.66, -0.36], from: "level", elbow: [1, 0.1, -0.7], palm: [-0.2, 0, -1], along: [-1, 0.15, -0.1], grip: 0.6 };
const beside: Hold = { at: [0.34, -0.72, -0.06], from: "level", elbow: [0.9, -0.1, -0.7], palm: [-0.7, 0, -0.7], along: [-0.4, -0.7, 0.4], grip: 0.6 };
const hideBread: Move = {
  label: "Hide a piece of bread",
  loops: false,
  seconds: 2.4,
  tool: "bread-left",
  keys: [
    { t: 0, ...FEET, l: withBread, head: [10, 0, 6] },
    { t: 0.24, head: [-4, 0, 0] },
    { t: 0.44, back: [0, 0, 2], head: [-4, 0, 0] },
    { t: 0.62, back: [-2, 0, 8], head: [-3, 0, -6], l: beside },
    { t: 0.82, back: [-4, 0, 6], head: [-4, 0, -5], l: behind },
    { t: 1, lean: [-2, 0, 0], back: [-4, 0, 3], head: [-6, 0, -3], l: behind },
  ],
};
const pullShut: Move = {
  label: "Pull the door shut",
  loops: false,
  seconds: 1.8,
  tool: "bread-left",
  keys: [
    { t: 0, ...FEET, lean: [-2, 0, 0], back: [-4, 0, 3], head: [-6, 0, -3], l: behind },
    { t: 0.3, hips: [0, 0.94, 0.12], lean: [12, 0, 14], back: [8, 0, 8], head: [-6, 0, -18], r: latch(1.0, 0.78, 0.7), l: behind, left: { at: [0.06, 0, 0.32], out: 10 }, right: { at: [0.07, 0, -0.1], out: 22 } },
    { t: 0.5, hips: [0, 0.95, -0.02], lean: [2, 0, 4], back: [4, 0, 4], left: { at: [0.06, 0.05, 0.12], out: 10 }, r: latch(1.0, 0.58, 0.7) },
    { t: 0.72, ease: "in", hips: [0, 0.965, -0.08], lean: [-4, 0, 0], back: [2, 0, 0], head: [2, 0, -4], left: { at: [0.06, 0, 0], out: 10 }, r: latch(0.97, 0.42, 0.7) },
    { t: 1, back: [4, 0, 0], head: [8, 0, -2] },
  ],
};
/** With his fold full he lifts an elbow to the latch. The coals roll away from it, to his left, and he gives up. */
const elbowLatch: Move = {
  label: "Try the latch with an elbow",
  loops: false,
  seconds: 3.6,
  keys: [
    { ...BEARS, t: 0 },
    { t: 0.12, head: [8, 0, -22] },
    { t: 0.36, hips: [0.02, 0.96, 0.02], lean: [2, 8, 16], back: [2, 8, 8], head: [10, 0, -26], l: { ...BEARS.both!, at: [0.12, -0.72, 0.42] }, r: { ...BEARS.both!, at: [0.1, -0.4, 0.4], elbow: [1, 0.35, 0] } },
    { t: 0.46, lean: [2, 10, 18], back: [2, 10, 8], r: { ...BEARS.both!, at: [0.1, -0.34, 0.4], elbow: [1, 0.55, 0.1] }, l: { ...BEARS.both!, at: [0.13, -0.76, 0.42] } },
    { t: 0.56, ease: "out", hips: [0, 0.98, 0], lean: [-2, 0, 4], back: [-2, 0, 0], head: [22, 0, 14], l: { ...BEARS.both!, at: [0.08, -0.54, 0.43] }, r: { ...BEARS.both!, at: [0.08, -0.62, 0.43] } },
    { t: 0.72, ...BEARS, head: [20, 0, 6] },
    { t: 0.88, head: [0, 0, -12] },
    { t: 1, head: [4, 0, -6] },
  ],
};

// What they ask and show each other.

const askFire: Move = {
  label: "Ask with open hands",
  loops: false,
  seconds: 1.6,
  keys: [
    { t: 0 },
    { t: 0.7, ...FEET, hips: [0, 0.965, 0.01], lean: [6, 0, 0], back: [6, 0, 0], head: [-8, 0, 0], both: { at: [0.02, -0.42, 0.78], from: "level", elbow: [0.6, -1, -0.2], palm: [-0.15, 1, 0], along: [-0.05, 0.1, 1], grip: 0.12 } },
    { t: 1, head: [-6, 0, 0], both: { at: [0.02, -0.4, 0.8], from: "level", elbow: [0.6, -1, -0.2], palm: [-0.15, 1, 0], along: [-0.05, 0.12, 1], grip: 0.1 } },
  ],
};
const oneFinger: Move = {
  label: "Raise one finger",
  loops: false,
  seconds: 1.5,
  tool: "finger-right",
  keys: [
    { t: 0 },
    { t: 0.6, ...FEET, hips: [0, 0.97, 0], lean: [5, 0, 0], back: [6, 0, 0], head: [-6, 0, 0], r: { at: [0.1, 0.02, 0.6], from: "level", elbow: [0.5, -1, 0], palm: [-0.5, 0, 0.85], along: [0, 1, 0.12], grip: 0.95 } },
    { t: 0.8, head: [0, 0, 0], r: { at: [0.1, 0.06, 0.6], from: "level", elbow: [0.5, -1, 0], palm: [-0.5, 0, 0.85], along: [0, 1, 0.12], grip: 0.95 } },
    { t: 1, head: [-5, 0, 0], r: { at: [0.1, 0.04, 0.6], from: "level", elbow: [0.5, -1, 0], palm: [-0.5, 0, 0.85], along: [0, 1, 0.12], grip: 0.95 } },
  ],
};
/** To the ear of a taller man who stands 0.5 m to his left and faces the same way: up on his toes he leans over to it, the right hand beside his mouth. */
const toHisEar = (t: number, nods: number): Key => ({
  t, hips: [0.06, 1.01, 0.03], lean: [1, 9, 8], back: [nods * 0.6, 10, 14], head: [-8 + nods, 8, 34],
  left: { at: [0.05, 0.035, 0.05], out: 12, down: 16 }, right: { at: [0.03, 0.035, -0.03], out: 14, down: 16 },
  r: { at: [0.06, -0.12, 0.36], from: "head", elbow: [1, -0.8, 0], palm: [-1, 0, -0.35], along: [-0.1, 1, 0.12], grip: 0.12 },
});
const whisper: Move = {
  label: "Whisper",
  loops: false,
  seconds: 3.4,
  keys: [{ t: 0 }, toHisEar(0.22, 0), toHisEar(0.36, 4), toHisEar(0.5, 0), toHisEar(0.64, 5), toHisEar(0.8, 1), { t: 1, ...STAND }],
};

// With the front of the shirt.

const corner = (out: number, up: number, ahead: number): Hold => ({ ...BEARS.both!, at: [out, up, ahead] });
const atHem = (grip: number): Hold => ({ at: [0.24, 0.905, 0.1], from: "place", elbow: [0.8, 0, -1], palm: [-1, 0, 0], along: [-0.1, -1, 0.25], grip });
const [HELD, LOOSE] = [{ l: 1, r: 1 }, { l: 0, r: 0 }] as const;
/** The right hand's fingers on the darn, low on the left of his shirt's front, `by` along it. */
const feels = (by: number): Hold => hand(0.03 - by, 0.78, 0.2, { elbow: [1, -0.1, -0.5], palm: [-0.2, -0.25, -1], along: [-1, -0.45, 0], grip: 0.12 });
const spareShirt: Move = {
  label: "Snatch the shirt away and feel its darn",
  loops: false,
  seconds: 4.6,
  enter: 0.2,
  keys: [
    { t: 0, ...FEET, both: atHem(0.2) },
    { t: 0.06, both: atHem(0.85), gathered: HELD },
    { t: 0.14, ease: "out", hips: [0, 0.96, -0.1], lean: [-4, 0, -6], back: [6, 0, -4], head: [10, 0, 6], both: corner(-0.02, -0.7, 0.3), right: { at: [0.07, 0, -0.18], out: 20 } },
    { t: 0.3, head: [22, 0, 6] },
    // He lets it hang, and the right hand goes over the darn.
    { t: 0.4, hips: [0, 0.955, -0.05], lean: [12, 0, 0], back: [18, 0, 6], head: [18, 0, 8], both: atHem(0.6), gathered: { l: 0.3, r: 0.3 } },
    { t: 0.44, gathered: LOOSE },
    { t: 0.52, r: feels(0) },
    { t: 0.6, r: feels(0.06) },
    { t: 0.68, r: feels(0) },
    { t: 0.76, r: feels(0.06) },
    { t: 0.84, r: feels(0.02), head: [10, 0, 6] },
    { ...STAND, t: 1, head: [8, 0, 0], gathered: LOOSE },
  ],
};
/** How somebody shows a fold in his hem: up from where it hangs, out to the other, and its two corners moved. */
const showFold: Move = {
  label: "Show how the shirt is held",
  loops: false,
  seconds: 4,
  keys: [
    { t: 0 },
    { t: 0.16, ...FEET, hips: [0, 0.94, -0.05], lean: [10, 0, 0], back: [14, 0, 0], head: [10, 0, 0], both: atHem(0.1) },
    { t: 0.24, both: atHem(0.85), gathered: HELD },
    { t: 0.42, hips: [0, 0.975, 0], lean: [0, 0, 0], back: [0, 0, 0], head: [10, 0, 0], both: corner(0.12, -0.5, 0.62) },
    { t: 0.52, l: corner(0.14, -0.38, 0.6), head: [6, 0, 8] },
    { t: 0.6, l: corner(0.12, -0.5, 0.62), r: corner(0.14, -0.38, 0.6), head: [6, 0, -8] },
    { t: 0.68, r: corner(0.12, -0.5, 0.62), head: [-4, 0, 0] },
    { t: 0.8 },
    { t: 0.92, hips: [0, 0.965, -0.02], lean: [4, 0, 0], back: [6, 0, 0], both: atHem(0.6) },
    { ...STAND, t: 1, gathered: LOOSE },
  ],
};
const tryFold: Move = {
  label: "Try how the shirt is held",
  loops: false,
  seconds: 4.2,
  keys: [
    { t: 0 },
    { t: 0.14, head: [22, 0, 0], both: { ...atHem(0.1), at: [0.28, 0.98, 0.14] }, ...FEET },
    { t: 0.26, head: [-4, 0, 0] },
    { t: 0.4, hips: [0, 0.94, -0.05], lean: [10, 0, 0], back: [14, 0, 0], head: [18, 0, 0], both: atHem(0.1) },
    { t: 0.48, both: atHem(0.85), gathered: HELD },
    // He stops halfway to look up.
    { t: 0.62, hips: [0, 0.965, -0.02], lean: [4, 0, 0], back: [8, 0, 0], head: [16, 0, 0], both: corner(0.1, -0.8, 0.36) },
    { t: 0.74, head: [-6, 0, 0], both: corner(0.1, -0.78, 0.37) },
    { ...BEARS, t: 1 },
  ],
};
/** He turns the fold out over his open left hand, the hem in the right one, and nothing comes. */
const emptyPalm: Move = {
  label: "Turn the shirt out over a palm",
  loops: false,
  seconds: 3.2,
  keys: [
    { ...BEARS, t: 0 },
    { t: 0.24, l: corner(0.1, -0.74, 0.42), head: [22, 0, 0], gathered: { l: 0, r: 1 } },
    { t: 0.44, hips: [0, 0.97, 0], l: hand(0.1, 0.9, 0.34, { elbow: [1, -0.5, -0.3], palm: [0, 1, 0], along: [-0.75, 0.05, 1], grip: 0.08 }), r: { ...corner(-0.16, -0.48, 0.66), palm: [-0.7, -0.7, 0] }, gathered: { l: 0, r: 1, spilt: 1 } },
    { t: 0.52, r: { ...corner(-0.16, -0.42, 0.68), palm: [-0.7, -0.7, 0] } },
    { t: 0.58, r: { ...corner(-0.16, -0.5, 0.66), palm: [-0.7, -0.7, 0] } },
    { t: 0.64, r: { ...corner(-0.16, -0.42, 0.68), palm: [-0.7, -0.7, 0] } },
    { t: 0.74, r: { ...corner(-0.16, -0.48, 0.66), palm: [-0.7, -0.7, 0] } },
    { t: 1, head: [26, 0, 6] },
  ],
};

// The rail in the fence: its end lies across before him, 0.36 m ahead, his hands under it 0.3 m apart.

/** Both hands under the rail when it is so high, in metres. As it goes up past his face the fingers go up with it. */
const under = (high: number, grip = 0.65): Hold => {
  const u = Math.min(1, Math.max(0, (high - 0.9) / 1));
  const along: V3 = [-0.08, 0.05 + 0.85 * u, 1 - 0.5 * u];
  const long = Math.hypot(...along);
  return hand(0.15, high - 0.03 * (1 - u * 0.4) - (0.085 * along[1]) / long, 0.36 - (0.085 * along[2]) / long + 0.02 * u, { elbow: [0.6, -0.6 - 0.4 * u, -0.9 + 0.9 * u], palm: [0, 1 - 0.45 * u, -0.85 * u], along, grip });
};
/** His body with it that high. */
const lifts = (high: number): Partial<Key> => {
  const low = Math.max(0, (1.3 - high) / 0.6);
  return { hips: [0, 0.99 - 0.1 * low, -0.02 - 0.08 * low], lean: [16 * low, 0, 0], back: [16 * low - 4 * (1 - low), 0, 0], head: [high > 1.3 ? -14 : 4, 0, 0], both: under(high) };
};
const RAIL = { low: 0.9, high: 1.9, down: 0.7 };
/** The rail is his from 0.25 of the time, and up at 0.85. */
const raiseRail: Move = {
  label: "Raise the rail",
  loops: false,
  seconds: 2.6,
  keys: [{ t: 0 }, { t: 0.18, ...STEP, ...lifts(RAIL.low), both: under(RAIL.low - 0.04, 0.1) }, { t: 0.25, both: under(RAIL.low) }, { t: 0.4, ease: "in", ...lifts(1.15) }, { t: 0.56, ease: "none", ...lifts(1.5) }, { t: 0.85, ease: "out", ...lifts(RAIL.high) }, { t: 1 }],
};
const holdRail: Move = { label: "Hold the rail up", loops: true, seconds: 4, keys: [0, 0.5, 1].map((t): Key => ({ t, ...STEP, ...lifts(RAIL.high), head: [t === 0.5 ? -4 : -10, 0, t === 0.5 ? 14 : 0], back: [t === 0.5 ? -5 : -4, 0, 0] })) };
/** Down from 0.05 of the time, and at rest at 0.75, when he lets go. */
const lowerRail: Move = {
  label: "Lower the rail",
  loops: false,
  seconds: 2.6,
  keys: [{ t: 0, ...STEP, ...lifts(RAIL.high) }, { t: 0.05 }, { t: 0.3, ease: "in", ...lifts(1.5) }, { t: 0.5, ease: "none", ...lifts(1.1) }, { t: 0.75, ease: "out", ...lifts(RAIL.down) }, { t: 0.82, both: under(RAIL.down - 0.04, 0.1) }, { ...STAND, t: 1 }],
};

const BOTH: Readonly<Record<string, Move>> = { "ask-fire": askFire, "raise-rail": raiseRail, "hold-rail": holdRail, "lower-rail": lowerRail };
/** What the poor man does besides, and what the rich one does. */
export const POOR: Readonly<Record<string, Move>> = {
  "sleep-cold": sleepCold,
  "turn-over": turnOver,
  "wake-up": wakeUp,
  "turn-bowl": turnBowl,
  ...BOTH,
  "one-finger": oneFinger,
  "spare-shirt": spareShirt,
  watch,
  "offer-bowl": offerBowl,
  "lift-low": liftLow,
  "take-up": takeUp,
  "set-down": setDown,
  "set-one": setOne,
  whisper,
  "show-fold": showFold,
  "tear-bread": tearBread,
  "bring-bread": bringBread,
  "give-bread": giveBread,
};
export const RICH: Readonly<Record<string, Move>> = {
  "open-latch": openLatch,
  "hide-bread": hideBread,
  "pull-shut": pullShut,
  ...BOTH,
  "try-fold": tryFold,
  "bowl-up": bowlUp,
  "bowl-down": bowlDown,
  "take-bread": takeBread,
  "elbow-latch": elbowLatch,
  "empty-palm": emptyPalm,
};
