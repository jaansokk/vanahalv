// Who the player's figure is: the grown Elli, or the child she dreams herself as, at 6, 8 or 10. A
// trial of the character's design: the page's address or a switch chooses the figure, what she
// wears and how her body is made, and every rule that measures from her body follows her size
// (./traversal/body.ts). Pure but for the choice in play, so it can be tested.

import { ADULT, setBody } from "./traversal/body";

export type FigureId = "adult" | "child-10" | "child-8" | "child-6";
/** What she wears: today's dark coat, trousers and boots, or a nightgown and boots. */
export type Outfit = "dark" | "nightgown";
/** How a child's body is made: the grown body reshaped on the rig, or a child's own mesh. The grown Elli has one body, whichever is chosen. */
export type Build = "reshaped" | "mesh";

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

export function figureOf(id: FigureId): Figure {
  return FIGURES.find((f) => f.id === id) ?? GROWN;
}

/** A figure's height as a share of the grown Elli's. */
export function statureOf(id: FigureId): number {
  return figureOf(id).height / ADULT.height;
}

/** The figure in play, what she wears and how her body is made. */
export interface Choice {
  figure: FigureId;
  outfit: Outfit;
  build: Build;
}

/** The game as it is without a choice: the grown Elli in her dark clothes. */
export const DEFAULT_CHOICE: Readonly<Choice> = Object.freeze({ figure: "adult", outfit: "dark", build: "reshaped" });

/**
 * Reads the choice from the page's query string: `?elli=6`, `8`, `10` or `adult`, `?outfit=nightgown`
 * or `dark`, and `?body=mesh` or `reshaped`. Anything else is the default.
 */
export function readChoice(search: string): Choice {
  const params = new URLSearchParams(search);
  const age = params.get("elli");
  const figure = FIGURES.find((f) => (f.age === null ? age === "adult" : age === String(f.age)))?.id ?? DEFAULT_CHOICE.figure;
  const outfit = OUTFITS.find((o) => o === params.get("outfit")) ?? DEFAULT_CHOICE.outfit;
  const build = BUILDS.find((b) => b === params.get("body")) ?? DEFAULT_CHOICE.build;
  return { figure, outfit, build };
}

/** The query string with the choice written into it, the default left out, and the rest kept. */
export function writeChoice(search: string, choice: Choice): string {
  const params = new URLSearchParams(search);
  const set = (key: string, value: string | null) => (value === null ? params.delete(key) : params.set(key, value));
  const age = figureOf(choice.figure).age;
  set("elli", choice.figure === DEFAULT_CHOICE.figure ? null : String(age));
  set("outfit", choice.outfit === DEFAULT_CHOICE.outfit ? null : choice.outfit);
  set("body", choice.build === DEFAULT_CHOICE.build ? null : choice.build);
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

/** The level made for trying the figures in, where the switch always shows. */
export const FIGURE_LEVEL = "figure-yard";

/**
 * Whether the switch between the figures shows over a level: in the level made for trying them, and
 * anywhere the page's address already names a figure, an outfit or a body, or asks for it with
 * `?figures`. A player who was given none of these never sees it.
 */
export function switchShown(search: string, level: string | null): boolean {
  const params = new URLSearchParams(search);
  return level === FIGURE_LEVEL || ["elli", "outfit", "body", "figures"].some((key) => params.has(key));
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
    if (to.figure === choice.figure && to.outfit === choice.outfit && to.build === choice.build) return;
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
