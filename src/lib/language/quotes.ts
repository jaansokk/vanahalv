// How a level shows the telling's own words, in a quote and in a book: the player's choice, beside
// the language of the game. The menu's list of passages shows both languages whatever it is. See
// _specs/game-client.md, Languages. Pure, so it can be tested.

/** The Seto with its translation, the Seto alone, or the translation alone, in the game's language. */
export type QuotesId = "both" | "seto" | "reading";

/** The choices, in the order the menu lists them. */
export const QUOTES: readonly QuotesId[] = ["both", "seto", "reading"];

/** The Seto with its translation, until a player chooses otherwise. */
export const DEFAULT_QUOTES: QuotesId = "both";

export const isQuotes = (v: unknown): v is QuotesId => (QUOTES as readonly unknown[]).includes(v);
