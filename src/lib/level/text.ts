// The words a level shows: its own strings in the player's language, falling back to its default,
// and the runtime's few, such as "Pick up". Pure, so it can be tested.

import type { LevelModule, TextKey } from "./contract";

/** The runtime's own strings, by language. Keys start with @, which a module's ids can't. */
export const RUNTIME_TEXT: Readonly<Record<string, Readonly<Record<TextKey, string>>>> = {
  en: { "@take": "Pick up {name}", "@put": "Put down {name}", "@again": "Play again", "@done": "Level complete", "@fell": "Elli finds her way back." },
  // Pending a language review.
  et: { "@take": "Võta {name}", "@put": "Pane {name} maha", "@again": "Mängi uuesti", "@done": "Tase läbitud", "@fell": "Elli leiab tee tagasi." },
};

/** The language to show `module` in: `wanted` if its strings cover it, otherwise its default. */
export function languageOf(module: LevelModule, wanted: string | null): string {
  return wanted !== null && module.languages.includes(wanted) ? wanted : module.languages[0]!;
}

/**
 * The text for `key` in `lang`, with `{name}` replaced by the text for `name`. A key a language
 * lacks falls back to the default language, then to the key itself, so a gap shows rather than
 * hiding the prompt.
 */
export function textOf(module: LevelModule, lang: string, key: TextKey, name: TextKey | null = null): string {
  const fallback = module.languages[0]!;
  const look = (k: TextKey) =>
    k.startsWith("@") ? (RUNTIME_TEXT[lang]?.[k] ?? RUNTIME_TEXT.en![k] ?? k) : (module.strings[lang]?.[k] ?? module.strings[fallback]?.[k] ?? k);
  const text = look(key);
  return name === null ? text : text.replace("{name}", look(name));
}
