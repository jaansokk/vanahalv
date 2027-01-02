// The sentence each ending closes the tale with, in the game's own voice, in English and Estonian. It is
// kept apart from the level, so that the camp can show an ending without loading it.

import type { Line } from "../../scenes";

export const CLOSINGS = {
  "shared-table": ["Half a loaf was enough for two brothers.", "Poolest leivast jätkus kahele vennale."],
  "own-fire": ["He begged for fire, and carried home his own.", "Ta palus tuld ja kandis koju omaenda tule."],
} as const satisfies Record<string, Line>;
