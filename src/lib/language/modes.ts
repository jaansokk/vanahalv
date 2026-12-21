// The game's language modes: the language its interface speaks, and how it shows an original Seto
// passage. English and Estonian are offered, each showing the Seto original with a reading in the
// interface's language. Entirely Seto is prepared but not offered: it needs an interface that a Seto
// language specialist has reviewed. See _specs/game-client.md, Languages. Pure, so it can be tested.

export type ModeId = "en" | "et" | "seto";

export interface LanguageMode {
  id: ModeId;
  /** The BCP 47 tag for the `lang` attribute of text in this language. */
  tag: string;
  /** The language's name in itself, as the menu lists it. */
  name: string;
  /** Whether a player can choose it. */
  offered: boolean;
  /** The language of the reading shown beside an original passage, or null to show the original alone. */
  reading: "en" | "et" | null;
}

/**
 * The tag for Seto text, original passages included. No registered tag names Seto, so this is
 * Estonian with a private-use subtag, and a screen reader reads it as Estonian. An assumption that
 * awaits a Seto language specialist's advice.
 */
export const SETO_TAG = "et-x-seto";

export const MODES: Readonly<Record<ModeId, LanguageMode>> = {
  en: { id: "en", tag: "en", name: "English", offered: true, reading: "en" },
  et: { id: "et", tag: "et", name: "Eesti", offered: true, reading: "et" },
  seto: { id: "seto", tag: SETO_TAG, name: "Seto", offered: false, reading: null },
};

/** The mode the game starts in, until a player chooses another. */
export const DEFAULT_MODE: ModeId = "en";

/** The modes a player can choose, in the order the menu lists them. */
export const OFFERED: readonly ModeId[] = (Object.keys(MODES) as ModeId[]).filter((m) => MODES[m].offered);

export const isMode = (v: unknown): v is ModeId => typeof v === "string" && Object.prototype.hasOwnProperty.call(MODES, v);
