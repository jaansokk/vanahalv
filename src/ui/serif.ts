// How wide words are in the game's serif, so that a book's lines can be broken before they are drawn
// (../lib/level/bookLayout.ts). The serif comes over the network, and until it is there the browser draws
// in the next typeface of `--serif` and measures in that too. So as a part of it comes, whoever has set
// lines hears of it and sets them anew. Where it never comes, the lines stay as they are drawn.

import { useSyncExternalStore } from "react";
import { roughly, type Measure } from "../lib/level/bookLayout";

/** The size the letters are measured at, in pixels: large, so that no rounding shows. */
const AT = 100;

let pen: CanvasRenderingContext2D | null = null;
let measuring: Measure | null = null;
/** What has been measured, as the typefaces there then draw it. */
const known = new Map<string, number>();
const listeners = new Set<() => void>();

/** Sets the pen to the stylesheet's serif (`--serif`) as it is drawn now. */
function dip(): void {
  pen!.font = `400 ${AT}px ${getComputedStyle(document.documentElement).getPropertyValue("--serif") || "serif"}`;
}

const measure = (text: string): number => pen!.measureText(text).width / AT;

function measureAnew(): Measure {
  known.clear();
  return (text) => {
    let wide = known.get(text);
    if (wide === undefined) known.set(text, (wide = measure(text)));
    return wide;
  };
}

/** Another part of a typeface is there. Most often no word measured so far has a letter of it. */
function came(): void {
  if (!measuring) return;
  dip();
  if (![...known].some(([text, wide]) => measure(text) !== wide)) return;
  measuring = measureAnew();
  for (const heard of listeners) heard();
}

const asked = new Set<FontFace>();

/** Asks for every part of the game's typefaces, each once. The browser would wait for a word that needs it. */
export function askForTypefaces(): void {
  document.fonts?.forEach((face) => {
    if (asked.has(face)) return;
    asked.add(face);
    face.load().then(came, () => {});
  });
}

/** Measures words in the stylesheet's serif, as drawn, each once. It is another function once they are drawn otherwise. */
export function serif(): Measure {
  if (measuring) return measuring;
  pen ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!pen) return roughly;
  askForTypefaces();
  dip();
  return (measuring = measureAnew());
}

/** Calls `onChange` whenever words measured before are drawn in another width. */
export function watchSerif(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

/** `serif`, for a component to draw again as it changes. */
export const useSerif = (): Measure => useSyncExternalStore(watchSerif, serif, () => roughly);
