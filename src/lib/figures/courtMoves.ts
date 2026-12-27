// What a king, a gentleman, a soldier and a priest do, as postures one after another (./moves.ts).
// What each holds is in the hand all through a movement, or lies beside them where it needs both
// hands: a posture says where (./posture.ts). Numbers are Claude's trial values.

import type { Build } from "./frame";
import type { Stick } from "./held";
import { MAN, WOMAN, type Key, type Move } from "./moves";
import { leaning, sitsByStaff } from "./oldMoves";
import type { Hold } from "./posture";

const legOf = (b: Build) => b.height * (b.legs - 0.045);

/** The left arm held out ahead, the hand open and the fingers together. */
const OUTSTRETCHED: Hold = { at: [0.12, 0.05, 0.98], from: "level", elbow: [0.6, -1, 0], palm: [-0.5, -0.8, 0], along: [-0.02, 0.06, 1], grip: 0.04 };

/** Points straight ahead with the left arm and holds it, the staff planted in the right hand. */
const pointsByStaff = (stick: Stick, b: Build): Move => ({
  label: "Point",
  loops: false,
  seconds: 1.5,
  enter: 0.3,
  keys: [
    { t: 0, ...leaning(stick, b) },
    { t: 0.34, lean: [-1, 0, -4], back: [-3, 0, -5], head: [2, 0, 6], l: { at: [0.12, -0.18, 0.42], from: "level", elbow: [0.8, -0.7, -0.4], palm: [-1, 0, 0], along: [-0.2, 0.7, 0.7], grip: 0.35 } },
    { t: 0.62, ease: "in", hips: [0, 0.98, 0.03], lean: [3, 0, -8], back: [5, 0, -10], head: [-4, 0, 16], l: OUTSTRETCHED, left: { at: [0.02, 0, 0.1] } },
    { t: 1, ease: "out", back: [4, 0, -9] },
  ],
});

/** The common fall onto the back, with the staff let go: it topples to the right and lies on the ground. */
const fallsFromStaff = (stick: Stick, b: Build): Move => {
  const [first, second, third, fourth, last] = MAN.fall!.keys as [Key, Key, Key, Key, Key];
  const leg = legOf(b);
  const [x, z] = [-stick.out / leg, stick.ahead / leg];
  return {
    ...MAN.fall!,
    seconds: 1.4,
    keys: [
      { ...first, ...leaning(stick, b) },
      { ...second, both: undefined, l: second.both!, r: { ...second.both!, at: [0.6, 0.1, 0.4] }, laid: { at: [x, 0, z], along: [-0.12, 1, 0.12] } },
      { ...third, laid: { at: [x - 0.03, 0.01, z], along: [-0.75, 0.5, 0.2] } },
      { ...fourth, laid: { at: [x - 0.05, 0.026, z], along: [-0.95, 0, 0.3] } },
      last,
    ],
  };
};

/** Sitting, the free hand lies on what covers the knee, not under it. */
const handOverCloak = (sit: Move): Move => ({ ...sit, keys: sit.keys.map((k, i) => (i === sit.keys.length - 1 ? { ...k, l: { ...k.l!, at: [0.02, 0.4, -0.16] } } : k)) });

/** A king's movements, with his staff. His seat is half a metre high. */
export const king = (stick: Stick, b: Build): Readonly<Record<string, Move>> => ({
  sit: handOverCloak(sitsByStaff(stick, b, 0.5)),
  point: pointsByStaff(stick, b),
  fall: fallsFromStaff(stick, b),
});

/** On both knees, bent forward and looking up, the joined hands held out and shaken as they beg. The stick lies on the ground beside them. */
const pleads = (stick: Stick, b: Build): Move => {
  const leg = legOf(b);
  const begs = (t: number, u: number): Key => ({
    t, hips: [0, 0.46, 0.02 + 0.03 * u], lean: [9 + 5 * u, 0, 0], back: [8 + 8 * u, 0, 0], head: [-16 - 8 * u, 0, 0],
    both: { at: [-0.27, 0.02 - 0.12 * u, 0.62 + 0.03 * u], from: "level", elbow: [0.5, -1, 0], palm: [-1, 0, 0], along: [0.12, 0.9, 0.55], grip: 0.3 },
    feet: { at: [0.02, -0.012, -0.5], down: 166, out: 0, knee: [0.14, -1, 0.35] },
    laid: { at: [-(stick.out + 0.12) / leg, 0.014 / leg, -0.1 / leg], along: [-0.3, 0, 1] },
  });
  return { label: "Plead on the knees", loops: true, seconds: 2.4, enter: 1, keys: [begs(0, 0), begs(0.25, 1), begs(0.5, 0.3), begs(0.72, 1), begs(1, 0)] };
};

/** A gentleman's movements, with his cane. */
export const gentleman = (stick: Stick, b: Build): Readonly<Record<string, Move>> => ({ point: pointsByStaff(stick, b), plead: pleads(stick, b) });

/** Where the two hands are on a rifle, in metres from the person's place: how far to the left, how high and how far ahead. Its butt is behind the right hand. */
const aimed = (leg: number, r: readonly [number, number, number], l: readonly [number, number, number]): Partial<Key> => ({
  shaft: 0,
  r: { at: [-r[0] / leg, r[1] / leg, r[2] / leg], from: "place", elbow: [1, -0.7, -0.4] },
  l: { at: [l[0] / leg, l[1] / leg, l[2] / leg], from: "place", elbow: [0.3, -1, 0] },
});

/** A soldier's movements. His rifle hangs from his left shoulder, and is in his hands to stand guard and to shoot. The sword comes with its stroke. */
export const soldier = (b: Build): Readonly<Record<string, Move>> => {
  const leg = legOf(b);
  const k = b.height / 1.74;
  const m = (v: readonly [number, number, number]) => [v[0] * k, v[1] * k, v[2] * k] as const;
  /** On guard, looking to a side: the rifle upright beside the right foot. */
  const guards = (t: number, look: number): Key => ({
    t, hips: [0, 0.985, 0], lean: [0, 0, look * 0.05], back: [-3, 0, look * 0.14], head: [0, 0, look],
    stick: [-0.31 / leg, 0.014, 0.13 / leg], r: { at: [0.29 / leg, (1.02 * k) / leg, 0.12 / leg], from: "place" },
    l: { at: [0.27, -0.93, 0.05], from: "level", palm: [-1, 0, 0], grip: 0.45 }, feet: { at: [0.06, 0, 0], out: 14 },
  });
  const ready = aimed(leg, m([-0.22, 1.05, 0.22]), m([0.0, 1.22, 0.58]));
  const aims = { ...aimed(leg, m([-0.12, 1.425, 0.2]), m([-0.075, 1.435, 0.63])), hips: [0, 0.955, 0], lean: [2, 0, -34], back: [4, 0, -14], head: [4, -9, 46], left: { at: [0.06, 0, 0.26], out: 4 }, right: { at: [0.1, 0, -0.2], out: 48 } } satisfies Partial<Key>;
  const lowered = { hips: [0, 0.965, 0], lean: [1, 0, -20], back: [3, 0, -8], head: [2, 0, 26], left: { at: [0.05, 0, 0.18], out: 5 }, right: { at: [0.08, 0, -0.14], out: 36 }, ...ready } satisfies Partial<Key>;
  const [first, second, third, fourth, last] = MAN.fall!.keys as [Key, Key, Key, Key, Key];
  const cuts = (r: Hold): Partial<Key> => ({ r: { ...r, from: "level", grip: 0.92 } });
  return {
    guard: { label: "Stand guard", loops: true, seconds: 8, enter: 0.5, tool: "rifle", keys: [guards(0, 0), guards(0.16, 34), guards(0.42, 38), guards(0.62, -34), guards(0.86, -38), guards(1, 0)] },
    shoot: {
      label: "Shoot",
      loops: false,
      seconds: 2.6,
      enter: 0.4,
      tool: "rifle",
      keys: [
        { t: 0, ...lowered },
        { t: 0.12 },
        { t: 0.36, ...aims },
        { t: 0.6 },
        // The shot throws the muzzle up and the shoulder back.
        { t: 0.635, ease: "out", ...aimed(leg, m([-0.13, 1.42, 0.14]), m([-0.08, 1.49, 0.56])), lean: [-2, 0, -36], back: [-3, 0, -18], head: [-2, -8, 50] },
        { t: 0.74, ...aims },
        { t: 0.82 },
        { t: 1, ...lowered },
      ],
    },
    stroke: {
      label: "Sword stroke",
      loops: false,
      seconds: 1.3,
      enter: 0.25,
      tool: "sword",
      keys: [
        { t: 0, back: [2, 0, -6], head: [2, 0, 8], ...cuts({ at: [0.2, -0.55, 0.5], elbow: [0.6, -0.3, -1], palm: [-1, 0, 0], along: [0, -0.3, 1] }), feet: { at: [0.05, 0, 0] } },
        { t: 0.2, hips: [0, 0.96, -0.05], lean: [-2, 0, -14], back: [-3, 0, -14], head: [2, 0, 24], l: { at: [0.2, -0.5, 0.5], from: "level", elbow: [0.6, -0.3, -0.7], grip: 0.5 }, ...cuts({ at: [0.5, 0.05, 0.4], elbow: [0.9, -0.6, -0.3], palm: [-1, 0, 0], along: [0, 0.7, 0.7] }), left: { at: [0.05, 0.05, 0.14] }, right: { at: [0.08, 0, -0.14], out: 26 } },
        // Up behind the shoulder, the blade down the back.
        { t: 0.42, hips: [0, 0.93, -0.12], lean: [-6, 0, -22], back: [-10, 5, -22], head: [6, 0, 38], l: { at: [0.2, -0.15, 0.68], from: "level", elbow: [1, -0.5, 0], grip: 0.4 }, ...cuts({ at: [0.4, 0.68, -0.06], elbow: [1, 0.1, -0.2], palm: [-1, 0, 0.1], along: [0, 0.9, 0.3] }), left: { at: [0.06, 0, 0.32], out: 4 }, right: { at: [0.1, 0, -0.26], out: 38 } },
        { t: 0.5 },
        { t: 0.6, ease: "in", hips: [0, 0.89, 0], lean: [4, 0, -4], back: [6, 0, 2], head: [-4, 0, 4], l: { at: [0.4, -0.4, 0.1], from: "level", elbow: [0.7, 0, -0.8], grip: 0.6 }, ...cuts({ at: [0.1, 0.42, 0.74], elbow: [1, 0, -0.2], palm: [-1, 0, 0], along: [0, 0.1, 1] }) },
        { t: 0.7, ease: "none", hips: [0, 0.82, 0.14], lean: [16, 0, 14], back: [20, -3, 20], head: [-14, 0, -22], l: { at: [0.46, -0.6, -0.36], from: "level", elbow: [0.4, 0.4, -1], grip: 0.7 }, ...cuts({ at: [-0.3, -0.3, 0.84], elbow: [1, 0, -0.2], palm: [-1, 0.2, 0], along: [-0.25, -0.75, 0.6] }), left: { at: [0.06, 0, 0.44], out: 4 }, right: { at: [0.1, 0.05, -0.34], out: 28, down: 28 } },
        { t: 0.8, ease: "out", hips: [0, 0.8, 0.16], ...cuts({ at: [-0.46, -0.52, 0.6], elbow: [1, 0, -0.2], palm: [-1, 0.3, 0], along: [-0.5, -0.8, 0.3] }) },
        { t: 1, hips: [0, 0.86, 0.12], lean: [10, 0, 8], back: [12, 0, 10], head: [-12, 0, -12], ...cuts({ at: [-0.2, -0.5, 0.62], elbow: [1, 0, -0.4], palm: [-1, 0.1, 0], along: [-0.2, -0.5, 0.8] }) },
      ],
    },
    fall: {
      ...MAN.fall!,
      tool: "rifle",
      keys: [
        { ...first, laid: { at: [0.2 / leg, 0.6 / leg, -0.19 / leg], along: [-0.09, 1, 0.05] } },
        { ...second, laid: { at: [0.33 / leg, 0.55 / leg, -0.27 / leg], along: [0.35, 1, -0.2] } },
        // It slips off the shoulder and falls beside him.
        { ...third, laid: { at: [0.5 / leg, 0.1 / leg, -0.16 / leg], along: [0.85, 0.42, 0.1] } },
        { ...fourth, laid: { at: [0.5 / leg, 0.03 / leg, -0.02 / leg], along: [0.86, -0.004, 0.42] } },
        last,
      ],
    },
  };
};

/** A priest's movements. */
export const priest = (): Readonly<Record<string, Move>> => {
  const raised: Partial<Key> = {
    hips: [0, 0.985, 0], back: [-1, 0, 0], head: [9, 0, -3],
    r: { at: [0.16, 0.2, 0.5], from: "level", elbow: [0.8, -1, -0.1], palm: [-0.15, 0, 1], along: [0.02, 1, 0.12], grip: 0.12 },
    l: { at: [-0.24, -0.42, 0.42], from: "level", elbow: [1, -0.3, -0.5], palm: [0, 0, -1], along: [-1, 0.15, 0.1], grip: 0.2 },
    feet: { at: [0.04, 0, 0], out: 10 },
  };
  return {
    "run-load": {
      label: "Run with a sack",
      loops: true,
      seconds: 1,
      enter: 0.4,
      tool: "sack",
      goes: { clip: "run", always: true, build: { stoop: 26 }, manner: { step: 0.72, lift: 0.5, lean: 9, sway: 0.03 } },
      keys: [0, 1].map((t): Key => ({
        t, hips: [0, 0.94, 0], lean: [14, 0, 0], back: [12, 0, 0], head: [-14, 0, 0], lifted: 0.3,
        // The right hand has the sack's neck at the shoulder, and the left gathers up the cloth.
        r: { at: [-0.06, 0.02, 0.34], elbow: [0.5, -1, 0.2], palm: [-0.4, 0, -1], along: [-0.5, 0.9, -0.1], grip: 0.95 },
        l: { at: [0.2, -0.52, 0.62], elbow: [1, 0.1, -0.7], palm: [-0.5, -0.6, -0.6], along: [-0.4, -0.5, 0.7], grip: 0.95 },
      })),
    },
    lie: WOMAN.lie!,
    bless: { label: "Raise the hand", loops: false, seconds: 1.8, enter: 0.4, keys: [{ t: 0 }, { t: 0.45, r: { at: [0.18, -0.35, 0.5], from: "level", elbow: [0.9, -0.7, -0.4], palm: [-1, 0, 0.2], along: [0, 0.4, 1], grip: 0.25 } }, { t: 1, ease: "out", ...raised }] },
  };
};
