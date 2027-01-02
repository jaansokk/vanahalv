// The page's side of losing its graphics (./lib/lost.ts). The game makes way at once, as nobody sees it any more,
// and the page is loaded again, or the player is asked to (./ui/LostPicture.tsx). The canvases of the game say
// when it happens (./world/WatchGraphics.tsx).

import { afterLoss, keepReload } from "./lib/lost";

const visit = (): Storage => window.sessionStorage;

let show = (_asks: boolean) => {};
/** Calls `put` to have the game make way: for the message if the player is asked, or for what a page begins with. */
export const onLost = (put: (asks: boolean) => void): void => void (show = put);

/** Whether the page is on its way to another. */
let leaving = false;
/** When the browser last showed the page again as it had kept it, or null. */
let back: number | null = null;
window.addEventListener("pageshow", (e) => {
  leaving = false;
  if (e.persisted) back = Date.now();
});

/** Goes to another page of the game. Until that has come this one is still here, and mustn't load itself again instead. */
export function leaveFor(address: string): void {
  leaving = true;
  window.location.assign(address);
}

/** How long the page may still be here once it was to go, in ms, before the player is asked: Esc can stop it on its way. */
const STILL_HERE_MS = 10_000;
const askLater = () => void window.setTimeout(() => show(true), STILL_HERE_MS);

/** Loads the page again, as the player asked. A level saves each change as it comes, so there is nothing left to keep. */
export function tryAgain(): void {
  keepReload(visit, Date.now());
  window.location.reload();
}

/** Runs `then` now, or once the page is looked at again. Nobody sees a page that is out of sight, and its graphics would be taken again. */
function onceSeen(then: () => void): void {
  const look = () => {
    if (leaving || document.visibilityState !== "visible") return;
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
export const noGraphics = (): void => show(true);

let gone = false;
/** Whether the graphics are gone. Nothing may be played from then on: it would be saved, and nobody would have seen it. */
export const isLost = (): boolean => gone;

/** The graphics of a canvas of the game are gone. */
export function graphicsLost(): void {
  if (gone) return;
  gone = true;
  console.error("The browser took the graphics away from the page");
  show(false);
  if (leaving) askLater();
  onceSeen(() => {
    const now = Date.now();
    if (afterLoss(visit, now, { online: navigator.onLine, back: back === null ? null : now - back }) === "ask") return show(true);
    window.location.reload();
    askLater();
  });
}
