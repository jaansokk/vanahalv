// A line of the paths' own list, in the player's language, marked where it stands in for a missing one.

import { MODES, type ModeId } from "../language/modes";
import type { Words } from "../language/text";
import type { Line } from "../level/scenes";

export const lineText = (line: Line, mode: ModeId): Words => [
  mode === "et" ? { text: line[1], lang: MODES.et.tag, fallback: false } : { text: line[0], lang: MODES.en.tag, fallback: mode !== "en" },
];
