// The sentence each ending closes the tale with, in the game's own voice, in English and Estonian. It is
// kept apart from the level, so that the camp can show an ending without loading it.

import type { Line } from "../../scenes";

export const CLOSINGS = {
  "room-for-six": ["Six of them, and room for four. It is a real bench.", "Neid on kuus ja ruumi on neljale. See on päris pink."],
} as const satisfies Record<string, Line>;
