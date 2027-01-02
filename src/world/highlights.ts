// How bright a highlight may be. The sun or the moon mirrored in something smooth, as still water, a
// blade or a wet back, comes out of three's lighting up to a hundred times as bright as white, and
// far more on the smoothest surfaces. The bloom (./Effects.tsx) then spreads that over everything
// round it, so it blinds, and a number too great for the frame's half floats, or none at all, would
// spread as white and black. So every lit material keeps its highlights to a little over white, as
// it is worked out, and gives the frame only sound numbers, whatever its normals and roughness are.
//
// It is in the game's one lit material (./gpu/lit.ts), which stands in for three's own, so nothing drawn can
// be left out. What gives light, as a flame or a lit pane, isn't
// a highlight and keeps its brightness.

/** In the scene's light, where a well lit white is about 1 and the bloom starts at 0.85. */
export const HIGHLIGHT = Object.freeze({
  /** Up to here a highlight is as three has it. */
  knee: 0.7,
  /** It comes ever nearer to this and never past it. */
  most: 1.7,
  /** The brightest anything lit may be, its own light with it. */
  frame: 64,
});

/**
 * How bright one of a room's sources may light a surface that faces it, before the surface's own turn
 * from it dims it (./roomShaders.ts). Close by, a source is as bright as you like, and something pale, as
 * a nightgown beside a lamp, would be a white patch without a fold in it. A dark floor hardly gets there.
 */
export const LAMPLIGHT = Object.freeze({ knee: 0.45, most: 0.95 });

/** The brightness, by its strongest colour, of light three has at `l`. As `softLight` in ./gpu/tsl.ts. */
export function softened(l: number, { knee, most }: { knee: number; most: number }): number {
  return l <= knee ? l : knee + (most - knee) * (1 - Math.exp((knee - l) / (most - knee)));
}
/** The same of a highlight. */
export const highlightAt = (l: number): number => softened(l, HIGHLIGHT);
