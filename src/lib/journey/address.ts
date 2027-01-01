// Which screen the page's address opens, and the addresses the camp and a level lead to each other by.
// Going from one to the other loads the page anew, so nothing of a level's world is left behind on a
// phone. Pure, so it can be tested.

import { INSTALL_PARAM } from "../app/install";
import type { Id } from "../level/contract";

export type Screen = "camp" | "walk" | "level" | "figures" | "made";

/**
 * What belongs to the search walk: `?walk` opens it, and so does any of the options it had before the
 * camp led to levels, so that a link to one still works.
 */
const WALKS = ["walk", "fixtures", "dev", "mode", "view", "stage", "backdrop", "heritage", "time", "weather"] as const;

/** What the page's address opens: the camp, unless it asks for something else. */
export function screenOf(search: string): Screen {
  const params = new URLSearchParams(search);
  if (params.has("figures")) return "figures";
  if (params.has("made")) return "made";
  if (params.has("level")) return "level";
  return WALKS.some((w) => params.has(w)) ? "walk" : "camp";
}

/** The options that go along from the camp to a level and back: how it is shown and checked. */
const ALONG = ["lang", "quotes", "touch", "stats", "debug"] as const;

function along(search: string, first: readonly string[]): string {
  const params = new URLSearchParams(search);
  const said = ALONG.filter((k) => params.has(k)).map((k) => (params.get(k) ? `${k}=${encodeURIComponent(params.get(k)!)}` : k));
  const all = [...first, ...said];
  return all.length > 0 ? `?${all.join("&")}` : "";
}

/**
 * The page's address once the player has chosen a language on it. One that asks for a language, as the
 * landing page's links do, asks for the chosen one from then on, so that a reload and the next level
 * don't bring back the other.
 */
export const spokenAddress = (language: string, { pathname, search, hash }: Pick<Location, "pathname" | "search" | "hash">): string => `${pathname}${search.replace(/([?&]lang)(=[^&]*)?(?=&|$)/, `$1=${language}`)}${hash}`;

/** Where a level is played in the dream, from the camp at `path` with `search`. */
export const levelAddress = (level: Id, { pathname, search }: Pick<Location, "pathname" | "search">): string => `${pathname}${along(search, [`level=${encodeURIComponent(level)}`, "dream"])}`;

/** Where the camp is, from a level at `path` with `search`. */
export const campAddress = ({ pathname, search }: Pick<Location, "pathname" | "search">): string => `${pathname}${along(search, [])}`;

/** Where the camp first asks to be installed, from the camp at `path` with `search` (../app/install.ts). */
export const installAddress = ({ pathname, search }: Pick<Location, "pathname" | "search">): string => `${pathname}${along(search, [INSTALL_PARAM])}`;
