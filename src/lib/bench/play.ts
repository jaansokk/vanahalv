// The report of play timed while somebody plays: how many finished pictures a second reached the screen in every
// ten seconds, and what each took. Pure, so it can be tested. See ../../world/bench/README.md.

import type { Shown } from "../../world/gpu/pace";

/** One picture, with the physics' share of its work. */
export interface Timed extends Shown {
  /** Steps the physics took for the picture after it, and their ms. */
  steps: number;
  physics: number;
}

export const EACH_MS = 10_000;

export const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;
/** What all but one in twenty stay under. */
export const worst = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.95)] ?? NaN;

/** Finished pictures a second in each whole stretch of `each` ms from `from` on. */
export function rates(at: readonly number[], from: number, each: number = EACH_MS): number[] {
  const end = at.at(-1) ?? from;
  return Array.from({ length: Math.floor((end - from) / each + 0.01) }, (_, i) => (at.filter((t) => t > from + i * each && t <= from + (i + 1) * each).length * 1000) / each);
}

const ms = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "–");

export interface PlayRun {
  place: string;
  /** When it began, in the pictures' own time. */
  from: number;
  pictures: readonly Timed[];
  /** When the player said that it flickered, in ms from its beginning. */
  flickers: readonly number[];
  /** The width and height drawn, in points of the screen's own. */
  size: readonly [number, number];
  by: string;
  calls: number;
  triangles: number;
  /** What the graphics said was wrong, if anything. */
  trouble: readonly string[];
  /** Each shader made meanwhile, by the material's name, when, in the pictures' own time, and whether behind the veil between two scenes. Every picture waits for one, which only shows where there is no veil. */
  shaders: readonly { name: string; at: number; veiled: boolean }[];
}

/** How many shaders are named. */
const NAMED = 12;
function shadersMade(shaders: PlayRun["shaders"], from: number): string {
  const seen = shaders.filter((s) => !s.veiled);
  const behind = shaders.length > seen.length ? ` Behind the veil between two scenes: ${shaders.length - seen.length}.` : "";
  if (seen.length === 0) return `  No shader was first made during play.${behind}`;
  const named = seen.slice(0, NAMED).map(({ name, at }) => `${name} at ${Math.round((at - from) / 1000)} s`);
  return `  Shaders first made during play: ${seen.length}, which the chip was held up for (${named.join(", ")}${seen.length > NAMED ? " …" : ""}).${behind}`;
}

/** The three longest waits for a picture, when they came, and what took the time. */
function longest(pictures: readonly Timed[], from: number): string[] {
  return pictures
    .map((p, i) => ({ ...p, gap: i > 0 ? p.at - pictures[i - 1]!.at : 0 }))
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 3)
    .map((p) => `${Math.round(p.gap)} ms at ${Math.round((p.at - from) / 1000)} s (the game's work ${Math.round(p.work)}, the chip after it ${Math.round(p.rest)}, handing over ${Math.round(p.waits)})`);
}

export function playReport({ place, from, pictures, flickers, size, by, calls, triangles, trouble, shaders }: PlayRun): string[] {
  const perSecond = rates(pictures.map((p) => p.at), from);
  const gaps = pictures.slice(1).map((p, i) => p.at - pictures[i]!.at);
  const late = pictures.slice(-Math.ceil(pictures.length / 3));
  const of = (key: "work" | "waits" | "rest" | "physics" | "steps") => late.map((p) => p[key]);
  return [
    `Play at ${place}, by ${by}. Finished pictures a second, every ${EACH_MS / 1000} s:`,
    `  ${perSecond.map((v) => String(Math.round(v)).padStart(3)).join(" ")}`,
    `  The chip had each for, in ms:`,
    `  ${perSecond.map((_, i) => String(Math.round(middle(pictures.filter((p) => p.at > from + i * EACH_MS && p.at <= from + (i + 1) * EACH_MS).map((p) => p.work + p.rest)))).padStart(3)).join(" ")}`,
    `  The least in ten seconds: ${perSecond.length > 0 ? Math.round(Math.min(...perSecond)) : "–"}. The longest wait for a picture: ${ms(Math.max(...gaps))} ms, and 19 times in 20 within ${ms(worst(gaps))}.`,
    `  The longest waits: ${longest(pictures, from).join("; ")}.`,
    shadersMade(shaders, from),
    flickers.length > 0 ? `  FLICKER at ${flickers.map((t) => Math.round(t / 1000)).join(", ")} s` : "  No flicker was tapped.",
    ...(trouble.length > 0 ? [`  TROUBLE: ${trouble.join("; ")}`] : []),
    `In the last third, for each picture:`,
    `  The game's work while the chip draws: ${ms(middle(of("work")))} ms, 19 times in 20 within ${ms(worst(of("work")))}. The physics is ${ms(middle(of("physics")))} of it, in ${middle(of("steps"))} steps.`,
    `  The chip draws on after that for ${ms(middle(of("rest")))} ms. Where this is near 0, the game's work is what takes the longest.`,
    `  The chip waits while the picture is handed over and shown: ${ms(middle(of("waits")))} ms, 19 times in 20 within ${ms(worst(of("waits")))}.`,
    `  ${size[0]} × ${size[1]}, ${calls} draw calls, ${Math.round(triangles / 1000)} thousand triangles.`,
  ];
}
