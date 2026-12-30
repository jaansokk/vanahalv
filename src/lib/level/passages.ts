// A level's passages of the tale: which ones a playthrough has experienced, and what each shows in a
// language mode. A passage is experienced once Elli enacts its action, or reads its page in a book
// (./reading.ts), and the playthrough keeps it in the kept part of its state, so a failure that restores an earlier checkpoint leaves it listed,
// as something the player knows. The original passes through untouched: no trimming, change of
// case or Unicode normalisation. Pure, so it can be tested.

import { MODES, SETO_TAG, type ModeId } from "../language/modes";
import type { QuotesId } from "../language/quotes";
import type { Shown } from "../language/text";
import type { LevelModule, LevelState, PassageDef, Permission, ReadingDef, Review } from "./contract";
import { pairPhrases, phrasesOf, type Phrase } from "./reading";
import { enactedBy } from "./state";

/** Whether the player has seen `p`: kept as seen, as a page read in a book is, or its action in `state`, its work solved, its ending reached or its failure kept. */
export function enacted(p: PassageDef, state: LevelState): boolean {
  return state.kept.passages.includes(p.id) || (p.after !== undefined && enactedBy(p.after, state));
}

/** The passages a playthrough has experienced, in the level's order. */
export function experienced(module: LevelModule, state: LevelState): PassageDef[] {
  return (module.passages ?? []).filter((p) => enacted(p, state));
}

/** The passages that a step from `before` to `after` enacted, to show as they happen. */
export function newlyExperienced(module: LevelModule, before: LevelState, after: LevelState): PassageDef[] {
  return (module.passages ?? []).filter((p) => enacted(p, after) && !enacted(p, before));
}

/**
 * The passages on screen after a step, by id, the first showing now and the rest after it. Those the
 * step enacted come after them, in the level's order, so that a player who goes on fast misses none.
 * The ones shown stay while the playthrough still has them: a restore keeps every passage seen, and
 * only a new playthrough starts without them. So does one that a moment has `spoken`, whose outcome enacts it only later.
 */
export function showing(module: LevelModule, shown: readonly string[], state: LevelState, enacted: readonly PassageDef[], spoken: Iterable<string> = []): string[] {
  const kept = new Set([...experienced(module, state).map((p) => p.id), ...spoken]);
  const stay = shown.filter((id) => kept.has(id));
  return [...stay, ...enacted.map((p) => p.id).filter((id) => !stay.includes(id))];
}

/** The least and the most time a passage stays by itself, in ms. */
export const STAYS = Object.freeze({ least: 8000, most: 15000 });

/** How long a passage just acted out stays unless closed sooner, in ms: about as long as what it shows takes to read, and the seconds `longer` that the level gives it. */
export function staysFor(view: PassageView, longer = 0): number {
  const letters = (view.original?.text.length ?? 0) + (view.reading?.text.length ?? 0);
  return Math.min(STAYS.most, Math.max(STAYS.least, 3000 + letters * 48)) + longer * 1000;
}

/**
 * What a quote needs before another takes its place, as trial values: `least` seconds in any case, or
 * `comes`, which it loses to coming out of its blur behind the one before it and going back into it,
 * and then a second for every `letters` letters, spaces and marks.
 */
export const QUOTED = Object.freeze({ least: 4, comes: 1.5, letters: 13 });

/** How many seconds `p` needs as a quote to be read once: in the longest of the languages it may be shown in, since the player chooses. */
export function readIn(p: Pick<PassageDef, "original" | "readings">): number {
  const texts = [p.original ?? "", ...Object.values(p.readings ?? {}).map((r) => r.text)];
  return Math.max(QUOTED.least, QUOTED.comes + Math.max(...texts.map((t) => t.length)) / QUOTED.letters);
}

/** A reading as shown: its text and language, whether it stands in for the player's language, who made it and its review. */
export interface ShownReading {
  text: string;
  lang: string;
  fallback: boolean;
  /** How the level cuts it into the original's phrases, if it does. */
  phrases?: readonly string[];
  by: ReadingDef["by"];
  review: Review;
}

/** What a passage shows in a mode. With neither its original nor a reading, its permission covers the reference only. */
export interface PassageView {
  id: string;
  /** The original exactly as written, with its language's tag, or null when its permission covers the reference only or the player wants the reading alone. */
  original: { text: string; lang: string } | null;
  /** The reading in the mode's language, or in English, marked, or null. */
  reading: ShownReading | null;
  /** True when the mode wants a reading and the passage has none to show. */
  noReading: boolean;
  ref: string;
  credit: string;
  permission: Permission;
  invented: boolean;
}

/**
 * What `p` shows in `mode`. Its original when the permission allows the text, with the reading in
 * the mode's language, or in English marked as a fallback. Entirely Seto shows the original alone.
 * Under a `reference` permission, only what can be said of it: its source, credit and permission.
 */
export function passageView(p: PassageDef, mode: ModeId): PassageView {
  const base = { id: p.id, ref: p.ref, credit: p.credit, permission: p.permission, invented: p.invented === true };
  if (p.permission !== "text" || typeof p.original !== "string") return { ...base, original: null, reading: null, noReading: false };
  const want = MODES[mode].reading;
  const own = want === null ? undefined : p.readings?.[want];
  const english = p.readings?.en;
  const pick = own ? { r: own, lang: want!, fallback: false } : english && want !== null ? { r: english, lang: "en", fallback: true } : null;
  return {
    ...base,
    original: { text: p.original, lang: p.lang ?? SETO_TAG },
    reading: pick && { text: pick.r.text, lang: MODES[pick.lang as ModeId].tag, fallback: pick.fallback, ...(pick.r.phrases && { phrases: pick.r.phrases }), by: pick.r.by, review: pick.r.review },
    noReading: want !== null && pick === null,
  };
}

/**
 * What `p` shows as a quote or in a book, where the player chooses: as `passageView` has it, the
 * original alone, or the reading alone. Without any reading to show, the original stands in for it.
 * The menu's list of passages, which is the record of the telling, shows `passageView` whole.
 */
export function quoteView(p: PassageDef, mode: ModeId, quotes: QuotesId): PassageView {
  const view = passageView(p, mode);
  if (view.original !== null && quotes === "seto") return { ...view, reading: null, noReading: false };
  if (view.reading !== null && quotes === "reading") return { ...view, original: null };
  return view;
}

/**
 * The phrases of a passage's page: the original's, each with the reading it turns into, or those of
 * the one language it shows. A reading alone turns into nothing, so it falls into phrases at its own
 * commas and ends, not where the level cuts it to match the original.
 */
export function pagePhrases(view: PassageView): Phrase[] {
  if (view.original !== null) return pairPhrases(view.original.text, view.reading?.text ?? null, view.reading?.phrases);
  return view.reading === null ? [] : phrasesOf(view.reading.text).map((words) => ({ original: words, reading: null }));
}

/** Whether what `view` shows turns in a book: only where both its languages are there. */
export const canTurn = (view: PassageView): boolean => view.original !== null && view.reading !== null;

/** Whether any line of the level's books turns, as the player reads them. */
export const booksTurn = (module: LevelModule, mode: ModeId, quotes: QuotesId): boolean =>
  (module.books ?? []).some((book) => (module.passages ?? []).some((p) => book.passages.includes(p.id) && canTurn(quoteView(p, mode, quotes))));

/** What a screen reader says of a passage's page: its reading, or the original where the mode or the passage has none. */
export function pageHeard(view: PassageView): Shown | null {
  if (view.reading) return { text: view.reading.text, lang: view.reading.lang, fallback: view.reading.fallback };
  return view.original && { ...view.original, fallback: false };
}
