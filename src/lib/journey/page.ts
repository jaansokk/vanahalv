// How the passage a path promises stands at the camp: in lines like a book's (../level/bookLayout.ts),
// as large as it fits between the camp's line over it and the stars, the way to sleep and the credit
// under it (../../styles.css, .camp-page). Pure, so it can be tested.

import { TYPE, bookRoom, layoutBook, roughly, type BookLayout, type BookRoom, type Measure } from "../level/bookLayout";
import { pagePhrases, type PassageView } from "../level/passages";

export interface Screen {
  width: number;
  height: number;
  /** How much of its left and right a phone's camera takes, in pixels, or none. */
  sides?: number;
  /** How much of its foot the bar an iPhone draws there takes, in pixels, or none. */
  foot?: number;
}

/** Up to this height a screen is low, as a phone's held sideways, and the stars stand beside the way to sleep (../../styles.css). */
export const LOW = 480;

/**
 * What else stands on the screen, in pixels, as the stylesheet has it: how far down the camp's line
 * begins, as a share of the height or in pixels, how high all but the passage is, how much of the width
 * is not the passage's, and how far from the screen's foot the credit stands, which a bar there lifts.
 */
const REST = { low: { top: 10, others: 136, sides: 140, credit: 6 }, high: { share: 0.2, others: 258, sides: 44, credit: 10 } } as const;

export function campRoom({ width, height, sides: taken = 0, foot = 0 }: Screen): BookRoom {
  const low = height <= LOW;
  const top = low ? REST.low.top : height * REST.high.share;
  const { others, sides: apart, credit } = low ? REST.low : REST.high;
  const sides = apart + 2 * taken;
  return { side: sides / 2, top, foot: 0, width: width - sides, height: height - top - others - Math.max(0, foot - credit), most: bookRoom(width, height).most };
}

/** `view` set on one page in `room`: where even the smallest letters don't fit, it goes on under the screen's foot, and the camp scrolls. */
export function layoutPromise(view: PassageView, room: BookRoom, measure: Measure = roughly): BookLayout {
  // Each phrase may stand on another page of a book, but here they are one passage.
  const text = [{ passage: view.id, phrases: pagePhrases(view) }];
  const layout = layoutBook(text, room, measure);
  return layout.leaves.length === 1 ? layout : layoutBook(text, { ...room, height: Infinity, most: TYPE.least }, measure);
}
