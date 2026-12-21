// The player's choice of language: one preference for the whole game, kept on the device apart from
// any save, so a level's save never holds it and switching never touches a playthrough. Pure but for
// the storage it is given, so it can be tested.

import { DEFAULT_MODE, MODES, isMode, type ModeId } from "./modes";

/** Where the preference is kept, under the browser's local storage. */
export const LANGUAGE_KEY = "vanahalv:language";

/** The parts of `Storage` the preference uses. */
export type PreferenceStore = Pick<Storage, "getItem" | "setItem">;

/** The browser's local storage, or null where it is unavailable, as in some private windows. */
export function localStore(): PreferenceStore | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * The language to start in: `?lang=` when it names a mode a player can choose, otherwise the one
 * kept from an earlier choice, otherwise English. A mode that isn't offered, as entirely Seto, is
 * taken from `?lang=` only with `preview`, which the dev server sets, and is never kept.
 */
export function startLanguage(asked: string | null, store: PreferenceStore | null, preview = false): ModeId {
  if (isMode(asked) && (MODES[asked].offered || preview)) return asked;
  let kept: string | null = null;
  try {
    kept = store?.getItem(LANGUAGE_KEY) ?? null;
  } catch {
    kept = null;
  }
  return isMode(kept) && MODES[kept].offered ? kept : DEFAULT_MODE;
}

/** Keeps a player's choice, if the mode is offered and the storage takes it. Says whether it did. */
export function keepLanguage(store: PreferenceStore | null, mode: ModeId): boolean {
  if (!store || !MODES[mode].offered) return false;
  try {
    store.setItem(LANGUAGE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}
