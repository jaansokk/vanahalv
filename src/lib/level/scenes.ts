// A level too long for one file is written scene by scene, each in a file of its own beside the level's
// module, which joins them (see ./README.md, One level, many files). A scene holds its share of the
// level's lists, its strings in both languages, each key once in the whole level, its own facts, its
// guidance and its share of the landscape.

import type { Facts, GuidanceDef, LevelModule, TextKey } from "./contract";
import type { LandscapeDef } from "./landscape/contract";

const LISTS = ["books", "locations", "turns", "lights", "sources", "shapes", "buildings", "actors", "objects", "interactions", "hazards", "paces", "encounters", "movers", "sweeps", "arrivals", "moments", "checkpoints", "endings"] as const;
type Lists = Pick<LevelModule, (typeof LISTS)[number]>;

/** A line in both languages. The Estonian is a draft, pending a language review. */
export type Line = readonly [en: string, et: string];

/** What a scene adds to the level's country: everything but what the whole country shares. */
const LAND = ["ground", "patches", "roads", "rises", "water", "gaps", "bounds", "borders", "planting", "standing", "keepClear"] as const;
type Land = Pick<LandscapeDef, (typeof LAND)[number] | "places">;

/** What a scene holds. Write it in this order: its text, its places and light, what stands there, what happens there, and its land last. */
export interface Scene extends Partial<Lists> {
  text: Readonly<Record<TextKey, Line>>;
  /** The facts it reads or sets, as a playthrough starts: null for one that has no value yet. */
  facts?: Facts;
  guidance?: Pick<GuidanceDef, "guides" | "steps">;
  land?: Partial<Land>;
}

export interface Joined extends Lists, Pick<LevelModule, "strings"> {
  facts: Facts;
  guidance?: GuidanceDef;
  land: Land;
}

/** The scenes' lists one after another, in the order they are played, and their strings by language. It throws for a line or a fact that two of them have. */
export function joinScenes(scenes: readonly Scene[]): Joined {
  const lists = Object.fromEntries(LISTS.map((k) => [k, scenes.flatMap((s) => (s[k] ?? []) as unknown[])])) as unknown as Lists;
  const once = <T>(what: string, of: (s: Scene) => Readonly<Record<string, T>> | undefined): [string, T][] => {
    const all = scenes.flatMap((s) => Object.entries(of(s) ?? {}));
    const twice = all.map(([k]) => k).find((k, i, keys) => keys.indexOf(k) !== i);
    if (twice !== undefined) throw new Error(`The ${what} "${twice}" is written twice`);
    return all;
  };
  const lines = once("line", (s) => s.text);
  const said = (i: 0 | 1) => Object.fromEntries(lines.map(([k, line]) => [k, line[i]]));
  const guided = scenes.flatMap((s) => s.guidance ?? []);
  const land = Object.fromEntries(LAND.map((k) => [k, scenes.flatMap((s) => (s.land?.[k] ?? []) as unknown[])])) as unknown as Land;
  return {
    ...lists,
    strings: { en: said(0), et: said(1) },
    facts: Object.fromEntries(once("fact", (s) => s.facts)),
    ...(guided.length > 0 ? { guidance: { guides: guided.flatMap((g) => g.guides), steps: guided.flatMap((g) => g.steps) } } : {}),
    land: { ...land, places: Object.assign({}, ...scenes.map((s) => s.land?.places)) },
  };
}
