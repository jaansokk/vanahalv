// How large the page lies on the screen, and how much of its sides and its foot a phone takes for its
// camera and its bar, measured on the page as it is laid out. `window.innerWidth` won't do: as an iPhone
// is turned, an installed app says that the window has changed while it still gives the width from
// before, and doesn't say so again (WebKit bug 170595). So an empty sheet over the whole page is measured
// and watched instead.

import { useLayoutEffect, useState } from "react";
import type { Screen } from "../lib/journey/page";

let sheet: HTMLElement | null = null;

/** The sheet, as far in from the left and right as words keep there, and with the bar's room at its foot: `--side` and `--home` in ../styles.css. */
function sheetOver(): HTMLElement {
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.style.cssText = "position: fixed; inset: 0 var(--side, 0px); padding-bottom: var(--home, 0px); visibility: hidden; pointer-events: none";
  document.body.append(sheet);
  return sheet;
}

export function screenNow(): Required<Screen> {
  const over = sheetOver();
  const { left, width, height } = over.getBoundingClientRect();
  return { width: width + 2 * left, height, sides: left, foot: parseFloat(getComputedStyle(over).paddingBottom) || 0 };
}

/** Calls `onChange` once at first, and then whenever the page is laid out in another size, before that is drawn. */
export function watchScreen(onChange: () => void): () => void {
  const observer = new ResizeObserver(onChange);
  observer.observe(sheetOver());
  return () => observer.disconnect();
}

const portrait = () => window.matchMedia?.("(orientation: portrait)");

/** Whether the phone or its browser says that it is held upright, which it may long before the page is laid out so. */
export const saysUpright = (): boolean => portrait()?.matches === true || window.screen.orientation?.type?.startsWith("portrait") === true;

/** Calls `onTurn` as `watchScreen` does, and also as the phone or its browser says that it has been turned. */
export function watchTurn(onTurn: () => void): () => void {
  const unwatch = watchScreen(onTurn);
  const says = [portrait(), window.screen.orientation];
  says.forEach((s) => s?.addEventListener?.("change", onTurn));
  return () => {
    unwatch();
    says.forEach((s) => s?.removeEventListener?.("change", onTurn));
  };
}

/** The screen as it is now, which draws again as it changes. */
export function useScreen(): Required<Screen> {
  const [screen, setScreen] = useState(screenNow);
  useLayoutEffect(() => {
    const read = () =>
      setScreen((was) => {
        const now = screenNow();
        return now.width === was.width && now.height === was.height && now.sides === was.sides && now.foot === was.foot ? was : now;
      });
    // It may have changed since it was first asked, before anything is drawn.
    read();
    return watchScreen(read);
  }, []);
  return screen;
}
