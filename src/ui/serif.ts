// How wide words are in the game's serif, so that a book's lines can be broken before they are drawn
// (../lib/level/bookLayout.ts).

import { roughly, type Measure } from "../lib/level/bookLayout";

/** The size the letters are measured at, in pixels: large, so that no rounding shows. */
const AT = 100;

let measuring: Measure | null = null;

/** Measures words in the stylesheet's serif (`--serif`), as drawn, each once. */
export function serif(): Measure {
  if (measuring) return measuring;
  const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!pen) return roughly;
  pen.font = `${AT}px ${getComputedStyle(document.documentElement).getPropertyValue("--serif") || "serif"}`;
  const known = new Map<string, number>();
  return (measuring = (text) => {
    let wide = known.get(text);
    if (wide === undefined) known.set(text, (wide = pen.measureText(text).width / AT));
    return wide;
  });
}
