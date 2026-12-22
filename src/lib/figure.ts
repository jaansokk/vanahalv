// Who the player's figure is: the grown Elli, or the child she dreams herself as, at 6, 8 or 10. A
// trial of the character's design: the page's address or a switch chooses the figure, what she
// wears, how her body is made and how full it is, and every rule that measures from her body
// follows her size (./traversal/body.ts). Pure but for the choice in play, so it can be tested.

import { ADULT, setBody } from "./traversal/body";

export type FigureId = "adult" | "child-10" | "child-8" | "child-6";
/** What she wears: today's dark coat, trousers and boots, or a nightgown and boots. */
export type Outfit = "dark" | "nightgown";
/** How a child's body is made: the grown body reshaped on the rig, or a child's own mesh. The grown Elli has one body, whichever is chosen. */
export type Build = "reshaped" | "mesh";
/** How much a child's reshaped body carries: the slight build the trial began with, or a fuller one, nearer the middle of girls her age (./reshape.ts). The grown Elli and a child's own mesh have one build each. */
export type Weight = "slight" | "fuller";

export interface Figure {
  id: FigureId;
  /** Her age in years, or null for the grown Elli. */
  age: number | null;
  /** Her standing height in metres. */
  height: number;
}

/**
 * The figures, tallest first. A child's height is the median for girls of her age in the World Health
 * Organization's 2007 growth reference: 115.1, 126.6 and 138.6 cm at 6, 8 and 10.
 */
const GROWN: Figure = { id: "adult", age: null, height: ADULT.height };
export const FIGURES: readonly Figure[] = Object.freeze([
  GROWN,
  { id: "child-10", age: 10, height: 1.39 },
  { id: "child-8", age: 8, height: 1.27 },
  { id: "child-6", age: 6, height: 1.15 },
]);

export const OUTFITS: readonly Outfit[] = Object.freeze(["dark", "nightgown"]);
export const BUILDS: readonly Build[] = Object.freeze(["reshaped", "mesh"]);
export const WEIGHTS: readonly Weight[] = Object.freeze(["slight", "fuller"]);

export function figureOf(id: FigureId): Figure {
  return FIGURES.find((f) => f.id === id) ?? GROWN;
}

/** A figure's height as a share of the grown Elli's. */
export function statureOf(id: FigureId): number {
  return figureOf(id).height / ADULT.height;
}

/** The figure in play, what she wears, how her body is made and how full it is. */
export interface Choice {
  figure: FigureId;
  outfit: Outfit;
  build: Build;
  /** A child's build, where her body is the reshaped one. The grown Elli ignores it. */
  weight: Weight;
}

/** The game as it is without a choice: the grown Elli in her dark clothes. A child, once chosen, has the fuller build. */
export const DEFAULT_CHOICE: Readonly<Choice> = Object.freeze({ figure: "adult", outfit: "dark", build: "reshaped", weight: "fuller" });

/** The figure the trial settled on: the child of six, the grown body reshaped, at the fuller build, in her nightgown. */
export const CHOSEN: Readonly<Choice> = Object.freeze({ figure: "child-6", outfit: "nightgown", build: "reshaped", weight: "fuller" });

/** The level made for trying the figures in, where the switch always shows. */
export const FIGURE_LEVEL = "figure-yard";

/** What the address says of her, one key for each part of the choice. */
const KEYS = ["elli", "outfit", "body", "weight"] as const;

/** Whether the address opens the level made for trying the figures in and names nothing of her: then she is the chosen figure. */
function opensChosen(params: URLSearchParams): boolean {
  return params.get("level") === FIGURE_LEVEL && !KEYS.some((key) => params.has(key));
}

/**
 * Reads the choice from the page's query string: `?elli=6`, `8`, `10` or `adult`, `?outfit=nightgown`
 * or `dark`, `?body=mesh` or `reshaped`, and `?weight=slight` or `fuller`. Anything else is the
 * default, but for the level made for trying the figures in, which opens as the chosen figure when
 * the address names none of these.
 */
export function readChoice(search: string): Choice {
  const params = new URLSearchParams(search);
  if (opensChosen(params)) return { ...CHOSEN };
  const age = params.get("elli");
  const figure = FIGURES.find((f) => (f.age === null ? age === "adult" : age === String(f.age)))?.id ?? DEFAULT_CHOICE.figure;
  const outfit = OUTFITS.find((o) => o === params.get("outfit")) ?? DEFAULT_CHOICE.outfit;
  const build = BUILDS.find((b) => b === params.get("body")) ?? DEFAULT_CHOICE.build;
  const weight = WEIGHTS.find((w) => w === params.get("weight")) ?? DEFAULT_CHOICE.weight;
  return { figure, outfit, build, weight };
}

/**
 * The query string with the choice written into it, the default left out, and the rest kept. In the
 * level made for trying the figures in, the default is written as `elli=adult`, since an address
 * there that names nothing of her opens the chosen figure.
 */
export function writeChoice(search: string, choice: Choice): string {
  const params = new URLSearchParams(search);
  const set = (key: string, value: string | null) => (value === null ? params.delete(key) : params.set(key, value));
  const age = figureOf(choice.figure).age;
  set("elli", choice.figure === DEFAULT_CHOICE.figure ? null : String(age));
  set("outfit", choice.outfit === DEFAULT_CHOICE.outfit ? null : choice.outfit);
  set("body", choice.build === DEFAULT_CHOICE.build ? null : choice.build);
  set("weight", choice.weight === DEFAULT_CHOICE.weight ? null : choice.weight);
  if (opensChosen(params)) params.set("elli", "adult");
  const text = params.toString().replace(/=(&|$)/g, "$1");
  return text ? `?${text}` : "";
}

/** The one after `item` in `list`, round again from the last to the first. */
function after<T>(list: readonly T[], item: T): T {
  return list[(list.indexOf(item) + 1) % list.length] ?? item;
}

/** The next figure after `id`, round again from the last to the first. */
export function nextFigure(id: FigureId): FigureId {
  return after(FIGURES, figureOf(id)).id;
}

export function nextOutfit(outfit: Outfit): Outfit {
  return after(OUTFITS, outfit);
}

export function nextBuild(build: Build): Build {
  return after(BUILDS, build);
}

export function nextWeight(weight: Weight): Weight {
  return after(WEIGHTS, weight);
}

/** Whether a choice of weight changes the figure: only a child in the reshaped body has two builds. */
export function weighed(choice: Choice): boolean {
  return choice.figure !== "adult" && choice.build === "reshaped";
}

/**
 * Whether the switch between the figures shows over a level: in the level made for trying them, and
 * anywhere the page's address already names a figure, an outfit, a body or a weight, or asks for it
 * with `?figures`. A player who was given none of these never sees it.
 */
export function switchShown(search: string, level: string | null): boolean {
  const params = new URLSearchParams(search);
  return level === FIGURE_LEVEL || [...KEYS, "figures"].some((key) => params.has(key));
}

/** How the body can be made today: both ways. A child's own mesh is in ./childMesh.ts. */
export const BUILDS_READY: readonly Build[] = Object.freeze(["reshaped", "mesh"]);

let choice: Choice = { ...DEFAULT_CHOICE };
const listeners = new Set<() => void>();

/**
 * The choice in play. Setting it puts the figure's body in play too, before anyone who listens hears
 * of it, so a listener that builds from the body builds from the new one.
 */
export const figureStore = {
  get(): Choice {
    return choice;
  },
  set(next: Partial<Choice>): void {
    const to = { ...choice, ...next };
    if (to.figure === choice.figure && to.outfit === choice.outfit && to.build === choice.build && to.weight === choice.weight) return;
    choice = to;
    setBody(statureOf(choice.figure));
    for (const listener of [...listeners]) listener();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

// The page's address chooses the figure as the page loads, before anything measures from her body.
if (typeof window !== "undefined") figureStore.set(readChoice(window.location.search));
