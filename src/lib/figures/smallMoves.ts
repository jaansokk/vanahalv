// What a man no longer than a thumb does, as postures one after another (./moves.ts), with his
// trailing beard (./trail.ts). Numbers are Claude's trial values.

import { MAN, type Key, type Move } from "./moves";
import { STRONG } from "./strongMoves";
import type { Hold } from "./posture";

/** Reaching up to the beard he hangs by, one hand over the other. */
const UP_L: Hold = { at: [-0.22, 0.56, 0.56], from: "level", elbow: [1, 0, 0.2], palm: [-1, 0, 0], along: [-0.2, 0.7, 0.6], grip: 0.8 };
const UP_R: Hold = { at: [-0.22, 0.36, 0.56], from: "level", elbow: [1, -0.2, 0.2], palm: [-1, 0, 0], along: [-0.2, 0.7, 0.6], grip: 0.8 };
const HIGH = 2.05;
/** Swinging from the chin to one side, that side's leg drawn up and the other kicked out. */
const swings = (t: number, way: number): Key => {
  const kicks = (up: boolean): Key["left"] => (up ? { at: [0.12, HIGH - 0.52, 0.26], down: 20, knee: [0.4, 0.3, 1] } : { at: [0.1, HIGH - 0.88, -0.2], down: 50, knee: [0.3, 0, 1] });
  return { t, hips: [0.12 * way, HIGH + 0.02 * Math.abs(way), -0.04], lean: [-4, -9 * way, 10 * way], back: [-6, -4 * way, 0], head: [-26, 0, 0], l: UP_L, r: UP_R, left: kicks(way > 0), right: kicks(way <= 0), beard: { caught: 1 } };
};

const hang: Move = { label: "Hang by the beard", loops: true, seconds: 1.5, enter: 0.6, keys: [swings(0, 1), swings(0.5, -1), swings(1, 1)] };

/** Gets under something far too big and has it over his head on bent arms and knees, shaking under it. */
const strains = (t: number, by: number): Key => ({ t, hips: [0.02 * by, 0.8 - 0.015 * Math.abs(by), 0], lean: [-2, 2 * by, 0], back: [-10, 0, 0], head: [-16, 0, 0], both: { at: [0.4, 0.74 + 0.02 * by, 0.1], from: "level", elbow: [1, -0.1, 0.4], palm: [0, 1, 0], along: [0.4, 0, -1], grip: 0.15 }, feet: { at: [0.26, 0, 0.02], out: 28, knee: [0.8, 0, 1] } });
const lift: Move = { ...STRONG.lift!, label: "Lift something too big", seconds: 3.4, keys: [...STRONG.lift!.keys.slice(0, 5), strains(0.76, 1), strains(0.82, -1), strains(0.88, 0.7), strains(0.94, -0.4), strains(1, 0)] };

export const SMALL: Readonly<Record<string, Move>> = { jump: MAN.jump!, hang, lift };
