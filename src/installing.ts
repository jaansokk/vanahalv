// The page's side of installing the game (./lib/app/install.ts): whether this is the installed app, the
// browser's own question on Android, and the manifest in the player's language. Imported first by
// ./main.tsx, as the browser may offer to install before the camp is there.

import { useEffect, useSyncExternalStore } from "react";
import { APP_PARAM, isAppLanguage, manifestFile, type AppLanguage } from "./lib/app/manifest";
import { BROWSER_KEY, type Visitor } from "./lib/app/install";
import type { ModeId } from "./lib/language/modes";
import { LANGUAGE_KEY, keepLanguage, localStore } from "./lib/language/preference";
import { wantsTouch } from "./lib/touch";

/** What Chrome and its kin on Android hand over in place of asking by themselves. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Whether the browser can be made to ask now, or the game has just been installed. */
export type Installing = "unasked" | "ready" | "installed";

const matches = (query: string) => window.matchMedia?.(query).matches === true;

/** Whether this is the installed app. A browser's own fullscreen matches too, but it doesn't outlive a page load on a phone. */
export const installed: boolean = matches("(display-mode: standalone)") || matches("(display-mode: fullscreen) and (pointer: coarse)") || (navigator as { standalone?: boolean }).standalone === true;

/** Whether the menu offers fullscreen: not where the browser has none, as on an iPhone, nor in the installed app, which is in it. */
export const canFullscreen: boolean = document.fullscreenEnabled === true && !installed;

let offer: InstallEvent | null = null;
let state: Installing = "unasked";
const listeners = new Set<() => void>();
const turn = (to: Installing) => {
  state = to;
  listeners.forEach((tell) => tell());
};

window.addEventListener("beforeinstallprompt", (e) => {
  // Without this the browser may lay a banner of its own over the game.
  e.preventDefault();
  offer = e as InstallEvent;
  turn("ready");
});
window.addEventListener("appinstalled", () => {
  offer = null;
  // On Android the app shares this browser's storage, where another language may be kept from before.
  if (named) keepLanguage(store, named);
  turn("installed");
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useInstalling = (): Installing => useSyncExternalStore(subscribe, () => state);

/** Has the browser ask. Each of its events asks once, and another may follow a no. */
export async function install(): Promise<void> {
  const asked = offer;
  if (!asked) return;
  offer = null;
  try {
    await asked.prompt();
    const { outcome } = await asked.userChoice;
    if (outcome === "dismissed" && state === "ready" && !offer) turn("unasked");
  } catch (e) {
    console.error("The browser didn't ask to install the game", e);
    if (!offer) turn("unasked");
  }
}

/** The language that the game would be installed in now, or null on a screen that names none. */
let named: AppLanguage | null = null;

/** Names the manifest in `language`, so that the game is installed in it. */
export function nameApp(language: ModeId): void {
  named = isAppLanguage(language) ? language : "en";
  document.querySelector('link[rel="manifest"]')?.setAttribute("href", `${import.meta.env.BASE_URL}${manifestFile(named)}`);
}

/** Does so for the language a screen speaks. A phone's browser can install the game from any of them. */
export const useAppLanguage = (language: ModeId): void => useEffect(() => nameApp(language), [language]);

const store = localStore();
const params = new URLSearchParams(window.location.search);

// An installed app may start with nothing kept, and says which language it was installed in.
const first = params.get(APP_PARAM);
if (installed && isAppLanguage(first)) {
  try {
    if (store?.getItem(LANGUAGE_KEY) === null) keepLanguage(store, first);
  } catch {
    // It opens in English then.
  }
}

/** Keeps that the player chose the browser, if the storage takes it. */
export function keepBrowser(): void {
  try {
    store?.setItem(BROWSER_KEY, "yes");
  } catch {
    // It asks again on the next visit.
  }
}

/** Who opens the page, in what, but for the dreams kept there. */
export function visitor(): Omit<Visitor, "dreams"> {
  let choseBrowser = false;
  try {
    choseBrowser = store?.getItem(BROWSER_KEY) != null;
  } catch {
    // Not known, so not chosen.
  }
  return {
    agent: navigator,
    touch: wantsTouch({ touchPoints: navigator.maxTouchPoints ?? 0, coarse: matches("(pointer: coarse)"), param: params.get("touch") }),
    screen: window.screen,
    installed,
    search: window.location.search,
    choseBrowser,
  };
}
