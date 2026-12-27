// The level is written scene by scene, each in a file of its own beside this one, as lists the level
// module joins (../mjp01006.level.ts). A scene's strings stand in it in both languages, each key once
// in the whole level.

import type { LevelModule, TextKey } from "@vanahalv/level";

const LISTS = ["books", "locations", "turns", "lights", "sources", "shapes", "buildings", "actors", "objects", "interactions", "hazards", "paces", "encounters", "movers", "sweeps", "arrivals", "moments", "checkpoints", "endings"] as const;
type Lists = Pick<LevelModule, (typeof LISTS)[number]>;

/** A line in both languages. The Estonian is a draft, pending a language review. */
export type Line = readonly [en: string, et: string];

export interface Scene extends Partial<Lists> {
  text: Readonly<Record<TextKey, Line>>;
}

/** The scenes' lists one after another, in the order they are played, and their strings by language. */
export function join(scenes: readonly Scene[]): Lists & Pick<LevelModule, "strings"> {
  const lists = Object.fromEntries(LISTS.map((k) => [k, scenes.flatMap((s) => (s[k] ?? []) as unknown[])])) as unknown as Lists;
  const lines = scenes.flatMap((s) => Object.entries(s.text));
  const twice = lines.map(([k]) => k).find((k, i, all) => all.indexOf(k) !== i);
  if (twice) throw new Error(`The line "${twice}" is written twice`);
  const of = (i: 0 | 1) => Object.fromEntries(lines.map(([k, line]) => [k, line[i]]));
  return { ...lists, strings: { en: of(0), et: of(1) } };
}
