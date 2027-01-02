// The page's side of losing its graphics (./lib/lost.ts): the page is loaded again, or the player is asked to
// (./ui/LostPicture.tsx). The canvases of the game say when it happens (./world/WatchGraphics.tsx).

import { afterLoss, keepReload } from "./lib/lost";

const visit = (): Storage => window.sessionStorage;

let ask = () => {};
/** Calls `show` when the player is to be asked. */
export const onAsk = (show: () => void): void => void (ask = show);

/** Loads the page again, as the player asked. A level saves each change as it comes, so there is nothing left to keep. */
export function tryAgain(): void {
  keepReload(visit, Date.now());
  window.location.reload();
}

/** Runs `then` now, or once the page is looked at again. Nobody sees a page that is out of sight, and its graphics would be taken again. */
function onceSeen(then: () => void): void {
  const look = () => {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", look);
    window.removeEventListener("pageshow", look);
    then();
  };
  document.addEventListener("visibilitychange", look);
  window.addEventListener("pageshow", look);
  look();
}

/**
 * There are no graphics to be had for a canvas. Chrome gives a page none for a while after they were taken away
 * twice, so loading it again at once would bring nothing.
 */
export const noGraphics = (): void => ask();

let known = false;
/** The graphics of a canvas of the game are gone. */
export function graphicsLost(): void {
  if (known) return;
  known = true;
  console.error("The browser took the graphics away from the page");
  onceSeen(() => {
    if (afterLoss(visit, Date.now(), navigator.onLine) === "reload") window.location.reload();
    else ask();
  });
}
