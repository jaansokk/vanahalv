// The sentence each ending closes the tale with, in the game's own voice, in English and Estonian. It is
// kept apart from the level, so that the camp can show an ending without loading it.

import type { Line } from "../../scenes";

export const CLOSINGS = {
  home: ["They went out for berries and came home with gold.", "Läksid marjule, tulid koju kullaga."],
} as const satisfies Record<string, Line>;
