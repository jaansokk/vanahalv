// The player's choice of language, and of how quotes from the tale appear: preferences for the whole
// game, kept on the device apart from any save, so a level's save never holds them and switching never
// touches a playthrough. Pure but for the storage they are given, so they can be tested.

import { DEFAULT_MODE, MODES, isMode, type ModeId } from "./modes";
import { DEFAULT_QUOTES, isQuotes, type QuotesId } from "./quotes";

/** Where each preference is kept, under the browser's local storage. */
export const LANGUAGE_KEY = "vanahalv:language";
export const QUOTES_KEY = "vanahalv:quotes";

/** The parts of `Storage` the preferences use. */
export type PreferenceStore = Pick<Storage, "getItem" | "setItem">;

/** The browser's local storage, or null where it is unavailable, as in some private windows. */
export function localStore(): PreferenceStore | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** What the storage keeps under `key`, or null, as where it refuses. */
function kept(store: PreferenceStore | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Keeps `value` under `key`, if the storage takes it. Says whether it did. */
function keep(store: PreferenceStore | null, key: string, value: string): boolean {
  if (!store) return false;
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * The language to start in: `?lang=` when it names a mode a player can choose, otherwise the one
 * kept from an earlier choice, otherwise English. A mode that isn't offered, as entirely Seto, is
 * taken from `?lang=` only with `preview`, which the dev server sets, and is never kept.
 */
export function startLanguage(asked: string | null, store: PreferenceStore | null, preview = false): ModeId {
  if (isMode(asked) && (MODES[asked].offered || preview)) return asked;
  const was = kept(store, LANGUAGE_KEY);
  return isMode(was) && MODES[was].offered ? was : DEFAULT_MODE;
}

/** Keeps a player's choice, if the mode is offered and the storage takes it. Says whether it did. */
export function keepLanguage(store: PreferenceStore | null, mode: ModeId): boolean {
  return MODES[mode].offered && keep(store, LANGUAGE_KEY, mode);
}

/** How quotes appear at first: `?quotes=` when it names a choice, otherwise the one kept, otherwise the Seto with its translation. */
export function startQuotes(asked: string | null, store: PreferenceStore | null): QuotesId {
  if (isQuotes(asked)) return asked;
  const was = kept(store, QUOTES_KEY);
  return isQuotes(was) ? was : DEFAULT_QUOTES;
}

/** Keeps a player's choice of how quotes appear, if the storage takes it. Says whether it did. */
export const keepQuotes = (store: PreferenceStore | null, quotes: QuotesId): boolean => keep(store, QUOTES_KEY, quotes);
