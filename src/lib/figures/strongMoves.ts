// What a very strong man does, as postures one after another (./moves.ts). His hands are empty for
// what he lifts or bears, which a level puts there: it may be anything. Numbers are Claude's trial
// values.

import { MAN, type Key, type Move } from "./moves";
import { shovel, shovelled } from "./oldMoves";
import type { Hold } from "./posture";

/** Both hands under the hind edge of what lies along his back. */
const BEHIND: Hold = { at: [0.16, -0.52, -0.42], elbow: [1, 0.3, -0.3], palm: [0, 0.8, 0.6], along: [-0.8, 0.1, -0.5], grip: 0.45 };
const bears = (t: number, sinks: number): Key => ({ t, hips: [0, 0.88 - 0.012 * sinks, -0.16], lean: [40 + sinks, 0, 0], back: [26, 0, 0], head: [-34, 0, 0], both: BEHIND, feet: { at: [0.12, 0, 0.02], out: 14 } });

/** Bends to it, takes it from below at both sides, brings it to the shoulders, and thrusts it up over his head on straight arms. */
const lift: Move = {
  label: "Lift overhead",
  loops: false,
  seconds: 2.8,
  enter: 0.4,
  keys: [
    { t: 0 },
    { t: 0.24, hips: [0, 0.52, -0.2], lean: [38, 0, 0], back: [14, 0, 0], head: [-20, 0, 0], both: { at: [0.16, 0.2, 0.38], from: "place", elbow: [1, 0.2, 0], palm: [-0.5, 0.8, 0.2], along: [-0.3, -0.5, 0.8], grip: 0.4 }, feet: { at: [0.2, 0, 0.04], out: 24, knee: [0.6, 0, 1] } },
    { t: 0.32, hips: [0, 0.54, -0.2] },
    { t: 0.52, hips: [0, 0.9, -0.04], lean: [2, 0, 0], back: [-10, 0, 0], head: [-6, 0, 0], both: { at: [0.3, 0.02, 0.36], from: "level", elbow: [0.6, -1, 0.2], palm: [0, 1, 0], along: [0.4, 0.1, -1], grip: 0.25 } },
    { t: 0.62, hips: [0, 0.8, -0.03] },
    { t: 0.8, ease: "out", hips: [0, 0.955, 0], lean: [0, 0, 0], back: [-4, 0, 0], head: [-14, 0, 0], both: { at: [0.27, 0.96, 0.04], from: "level", elbow: [1, 0, 0.3], palm: [0, 1, 0], along: [0.5, 0, -1], grip: 0.15 } },
    { t: 1, head: [-8, 0, 0] },
  ],
};

/** Digs with a spade: thrusts it in with his arms alone, breaks the ground loose, and throws it out to the left as with a shovel, his right hand clear of his own broad hip. */
const dig: Move = {
  label: "Dig",
  loops: true,
  seconds: 3.6,
  enter: 0.5,
  tool: "spade",
  keys: ([
    { t: 0, hips: [0, 0.95, -0.04], lean: [16, 0, 0], back: [14, 0, 0], head: [2, 0, 0], ...shovelled([-0.2, 1.3, 0.42], [-0.06, 1.03, 0.55]), left: { at: [0.12, 0, 0.12], out: 14 }, right: { at: [0.1, 0, -0.18], out: 28 } },
    // His weight alone drives it in, to the top of the blade.
    { t: 0.1, hips: [0, 0.97, -0.02], ...shovelled([-0.2, 1.35, 0.42], [-0.06, 1.08, 0.55]) },
    { t: 0.24, ease: "in", hips: [0, 0.74, 0.02], lean: [46, 0, 0], back: [26, 0, 0], head: [-8, 0, 0], ...shovelled([-0.2, 0.95, 0.5], [-0.08, 0.64, 0.6]) },
    // He bears down on its handle, and the ground breaks.
    { t: 0.4, hips: [0, 0.74, -0.16], lean: [38, 0, -8], back: [24, 0, -8], ...shovelled([-0.5, 0.74, 0.02], [-0.18, 0.5, 0.32]) },
    ...shovel.keys.filter((k) => k.t >= 0.4 && k.t < 0.8).map((k): Key => ({ ...k, t: 0.54 + (k.t - 0.4) * 0.92, r: { ...k.r!, at: [k.r!.at[0] + (k.t < 0.5 ? 0.15 : 0.07), k.r!.at[1], k.r!.at[2] + 0.04] } })),
    { t: 1, hips: [0, 0.95, -0.04], lean: [16, 0, 0], back: [14, 0, 0], head: [2, 0, 0], ...shovelled([-0.2, 1.3, 0.42], [-0.06, 1.03, 0.55]), left: { at: [0.12, 0, 0.12], out: 14 }, right: { at: [0.1, 0, -0.18], out: 28 } },
  ] satisfies Key[]).map((k): Key => ({ ...k, r: { ...k.r!, round: true } })),
};

export const STRONG: Readonly<Record<string, Move>> = {
  lie: MAN.lie!,
  chop: MAN.chop!,
  lift,
  back: { label: "Carry on the back", loops: true, seconds: 3, enter: 0.7, goes: { clip: "walk", build: { stoop: 58, knees: 0.07 }, manner: { step: 0.8, lift: 0.3, sway: 0.03, roll: 3, apart: 0.04 } }, keys: [bears(0, 0), bears(0.5, 1), bears(1, 0)] },
  dig,
};
