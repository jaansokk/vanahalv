// What follows when a browser takes the graphics away from the page, as a phone does when its memory runs short.
// The picture doesn't come back by itself, so the page is loaded again, and play goes on from what was saved.
// Pure but for the storage it is given, so it can be tested. The page's side of it is ../lost.ts.

/** The parts of `Storage` it uses. */
export type VisitStore = Pick<Storage, "getItem" | "setItem">;

/** When the page was last loaded again for this, kept for as long as the tab is open. */
export const RELOADED_KEY = "vanahalv:graphics-lost";

/**
 * How soon after it the graphics may not go again, in ms, or the player is asked first. A world that is too much
 * for a phone goes as it opens or soon after, and opening one has taken an iPhone 16 up to 28 s.
 */
export const SOON_MS = 120_000;

/**
 * How soon after the browser shows a page again that it had kept, in ms, a loss is one from while it was kept. The
 * page finds out only then, and another page of the game may have loaded itself again for the same loss.
 */
export const BACK_MS = 5000;

/** How the page stands as it finds its graphics gone. */
export interface Standing {
  online: boolean;
  /** How long ago the browser showed it again as it had kept it, in ms, or null if it didn't. */
  back: number | null;
}

/** Keeps that the page is loaded again at `now`. Says whether the storage took it. */
export function keepReload(visit: () => VisitStore, now: number): boolean {
  try {
    visit().setItem(RELOADED_KEY, String(now));
    return visit().getItem(RELOADED_KEY) === String(now);
  } catch {
    return false;
  }
}

/**
 * Whether the page loads itself again now that the graphics are gone, or the player is asked. It does so only if it
 * can tell the next time that it did, and never offline, where there would be no page at all. One that the browser
 * had kept always does: somebody has gone back to it, and it isn't a kept one after that, so this can't go round.
 */
export function afterLoss(visit: () => VisitStore, now: number, { online, back }: Standing): "reload" | "ask" {
  if (!online) return "ask";
  if (back !== null && back < BACK_MS) {
    keepReload(visit, now);
    return "reload";
  }
  try {
    const last = visit().getItem(RELOADED_KEY);
    // A clock that was set back counts as soon too.
    if (last !== null && now - Number(last) < SOON_MS) return "ask";
  } catch {
    return "ask";
  }
  return keepReload(visit, now) ? "reload" : "ask";
}
