// Which of a library figure's own clips it stands, walks and runs with, and how fast each one goes.
// The packs name theirs after their armature: "AnimalArmature|Walk".

/** A clip that carries a figure along, and how fast its feet go in metres a second, or null where they don't touch the ground. */
export interface GoingClip {
  name: string;
  pace: number | null;
}

export interface FigureClips {
  idle: string | null;
  walk: GoingClip | null;
  run: GoingClip | null;
}

/** About how fast a clip looks to go where the manifest doesn't say, in heights of the figure a second. */
const GUESSED = { walk: 0.8, run: 2.2 };

/** A clip's name without its armature's. */
export const shortName = (name: string) => name.replace(/^.*\|/, "");

/**
 * A figure's clips among `names`, for one `height` metres tall. `gaits` is the manifest's: the speed
 * of its walk and run in heights a second. A figure that only walks or only runs does the one for
 * both, and what never stands still, such as a fish or a bird always in the air, idles in the clip
 * it swims or flies in. A beetle that only crawls has no idle: it stands as its model does.
 */
export function figureClips(names: readonly string[], height: number, gaits: Readonly<Record<string, number>> = {}): FigureClips {
  const named = (re: RegExp) => names.find((n) => re.test(n)) ?? null;
  const going = (name: string | null, guess: number): GoingClip | null =>
    name === null ? null : { name, pace: /flying$/i.test(name) ? null : (gaits[shortName(name)] ?? guess) * height };
  const swim = named(/(^|\||_)swim$/i);
  const walk = going(named(/(^|\||_)walk(ing)?$/i) ?? swim ?? named(/(^|\||_)crawl$/i), GUESSED.walk);
  const run = going(named(/(^|\||_)(run|gallop|flying)$/i), GUESSED.run);
  return { idle: named(/(^|\||_)idle$/i) ?? swim ?? named(/(^|\||_)flying$/i), walk: walk ?? run, run: run ?? walk };
}

/** How fast to play `clip` for a figure going `speed` metres a second, within what still looks like it. */
export const playedAt = (clip: GoingClip, speed: number) => (clip.pace === null ? 1 : Math.min(2.5, Math.max(0.5, speed / clip.pace)));
