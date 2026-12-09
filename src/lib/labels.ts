// Where a label in the clearing stands on screen. An exit's label wraps at a width of its own, and
// stays whole on screen near an edge: it stops at the edge while the point it hangs from is in view,
// and a little past it, about as far as the lit path still shows, then leaves with its point. Pure,
// so it can be tested.

export interface Point {
  x: number;
  y: number;
}

/**
 * The space a label keeps from each edge of the screen, in pixels. The top keeps clear of the title,
 * the goal and the meter's reading under it, and the menu button.
 */
export const LABEL_EDGE = { side: 16, top: 104, bottom: 16 };

/** How wide an exit's label grows before it wraps, in pixels, as `.stage-exit` sets it. */
export const EXIT_LABEL_WIDTH = 200;

/**
 * Where along one axis a label's centre stands, for its anchor at `a`, half its size `half`, the
 * screen's `extent`, and the space kept from the near and far edges. The label stops where it would
 * touch an edge, and stays there until its anchor is as far past the edge as the label's half and the
 * space kept. Then it moves with the anchor, so it leaves the screen without a jump. A label larger
 * than the screen is centred.
 */
export function keepOnAxis(a: number, half: number, extent: number, near: number, far: number): number {
  const lo = near + half;
  const hi = extent - far - half;
  if (lo > hi) return (lo + hi) / 2;
  const before = -lo;
  const after = extent + far + half;
  if (a < before) return lo + (a - before);
  if (a > after) return hi + (a - after);
  return Math.min(Math.max(a, lo), hi);
}

/** Where a label's centre stands on a screen of `size`, for its anchor and half its width and height. */
export function keepOnScreen(anchor: Point, half: Point, size: { width: number; height: number }, edge = LABEL_EDGE): Point {
  return {
    x: keepOnAxis(anchor.x, half.x, size.width, edge.side, edge.side),
    y: keepOnAxis(anchor.y, half.y, size.height, edge.top, edge.bottom),
  };
}
