// Who Elli is: a child of six, in a nightgown and wellington boots. She is who the game and every
// level play, and every rule that measures from her body measures from hers (./traversal/body.ts).
// Her body is the grown body reshaped to a child's, at a fuller build (./reshape.ts), and she
// stands and moves her own way (./gait.ts). The grown Elli is the sleeper who dreams herself that
// child. She can be drawn, in her dark clothes with the kit's clips, for a scene that needs her and
// as a measure beside the child on the line-up page (../FiguresApp.tsx), and nothing plays her.

import { ADULT, ELLI } from "./traversal/body";

export type FigureId = "child" | "grown";
/** What a figure wears: the child her nightgown and boots, the grown Elli her dark coat, trousers and boots. */
export type Outfit = "nightgown" | "dark";
/**
 * How much the child's body carries: the fuller build, which is hers, nearer the middle of girls her
 * age, or the slight one it was made from (./reshape.ts), which the line-up page can show instead.
 */
export type Weight = "fuller" | "slight";

export interface Figure {
  id: FigureId;
  /** Her age in years, or null for the grown Elli. */
  age: number | null;
  /** Her standing height in metres. */
  height: number;
  outfit: Outfit;
}

/** Elli: six years old and 1.15 m tall, the median for girls of her age (./traversal/body.ts `HEIGHT`). */
export const CHILD: Figure = Object.freeze({ id: "child", age: 6, height: ELLI.height, outfit: "nightgown" });

/** The grown Elli, 1.66 m tall. Drawn only. */
export const GROWN: Figure = Object.freeze({ id: "grown", age: null, height: ADULT.height, outfit: "dark" });

/** The figures that can be drawn, the taller first. */
export const FIGURES: readonly Figure[] = Object.freeze([GROWN, CHILD]);

export const WEIGHTS: readonly Weight[] = Object.freeze(["fuller", "slight"]);

export function figureOf(id: FigureId): Figure {
  return id === "grown" ? GROWN : CHILD;
}

/** The child's build the address asks the line-up page for, `weight=slight`: hers, the fuller one, unless it says so. */
export function readWeight(search: string): Weight {
  const asked = new URLSearchParams(search).get("weight");
  return WEIGHTS.find((w) => w === asked) ?? "fuller";
}

/** Whether the address asks the line-up page for the kit's own clips on the child, `gait=kit`, to compare her gait with (./gait.ts). */
export function readKit(search: string): boolean {
  return new URLSearchParams(search).get("gait") === "kit";
}
