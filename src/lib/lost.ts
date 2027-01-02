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
 * can tell the next time that it did, and never offline, where there would be no page at all.
 */
export function afterLoss(visit: () => VisitStore, now: number, online: boolean): "reload" | "ask" {
  if (!online) return "ask";
  try {
    const last = visit().getItem(RELOADED_KEY);
    // A clock that was set back counts as soon too.
    if (last !== null && now - Number(last) < SOON_MS) return "ask";
  } catch {
    return "ask";
  }
  return keepReload(visit, now) ? "reload" : "ask";
}
