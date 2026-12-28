// Somebody in the dark: a pair of pale eyes, and nothing of whoever looks out of them.

import type { MadeState, MadeThing, Stir } from "../contract";
import { EYES, eyes, shutEyes, type EyePair } from "../eyes";
import type { V3 } from "../kit";

/** A little larger than a grown man's and wide apart, so that they are found in a dark picture as small as a hand. */
const PAIR: EyePair = { size: 0.066, gap: 0.26, at: [0, 0.8, 0], way: [0, 0.06, 1] };

/** Open, turned `side` radians to their left about the point between them. */
const looking = (label: string, side: number, stir: Stir): MadeState => ({ label, seconds: 0.35, parts: { [EYES]: { about: PAIR.at, turn: [0, side, 0] as V3 } }, stirs: { [EYES]: stir } });

const eyesInTheDark: MadeThing = {
  id: "eyes-in-the-dark",
  name: "Pair of eyes in the dark",
  category: "foliage",
  settings: ["forest", "road", "field", "underworld"],
  draw: () => eyes(PAIR),
  states: {
    shut: { label: "Shut", seconds: 0.35, parts: { [EYES]: shutEyes(PAIR) } },
    // Three who talk: one looks from one of the others to the next, and those look at it.
    tells: looking("Talks to both sides", 0, { every: 4.6, turn: [0.04, 0.42, 0], at: [0.03, 0.02, 0], blink: 3.7 }),
    "to-the-left": looking("Talks to its left", 0.4, { every: 2.9, turn: [0.09, 0.1, 0.05], at: [0, 0.035, 0], on: 0.3, blink: 4.9 }),
    "to-the-right": looking("Talks to its right", -0.4, { every: 3.7, turn: [0.07, 0.12, 0.06], at: [0.02, 0.028, 0], on: 0.65, blink: 4.3 }),
    // On whoever has been heard: they hold still, and don't blink.
    "stares-left": { label: "Stares to its left", seconds: 0.25, parts: { [EYES]: { about: PAIR.at, turn: [0, 0.75, 0], scale: 1.18 } } },
    "stares-right": { label: "Stares to its right", seconds: 0.25, parts: { [EYES]: { about: PAIR.at, turn: [0, -0.55, 0], scale: 1.18 } } },
    stares: { label: "Stares straight ahead", seconds: 0.25, parts: { [EYES]: { about: PAIR.at, scale: 1.18 } } },
  },
  // Only where they are: nothing of what they belong to can be walked into.
  body: [{ at: [0, 0.8, 0], size: [0.4, 0.16, 0.1] }],
  references: [],
  changed: "",
  guessed: "A design of our own: the pair of pale eyes that all of its kind have, with nothing round it. They stand at the height of somebody sitting among bushes.",
};

export default [eyesInTheDark];
