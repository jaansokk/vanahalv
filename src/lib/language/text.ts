// Looking up text, and marking what falls back. A string a language lacks shows in English, marked
// as such, so a gap is honest and never hides a prompt. Pure, so it can be tested.

import { INTERFACE, type Copy } from "./catalogue";
import { MODES, type ModeId } from "./modes";

/** A run of text as shown: its words, their language's tag, and whether they stand in for a missing translation. */
export interface Shown {
  text: string;
  /** The BCP 47 tag of the language the text is in. */
  lang: string;
  /** True when the text is a fallback for a string the player's language lacks. */
  fallback: boolean;
}

/** Text as shown, in runs, so a fallback inside a sentence stays marked, as an English name in an Estonian prompt. */
export type Words = readonly Shown[];

/** A value for a `{name}` in a string: text in a known language, or words already looked up. */
export type Fill = Words | string;

/** The words as one plain string, for where markup can't go, such as the page's title. */
export const plain = (words: Words): string => words.map((w) => w.text).join("");

/** Whether any run of the words is a fallback. */
export const fellBack = (words: Words): boolean => words.some((w) => w.fallback);

/**
 * Fills each `{name}` in `template`, shown as `base`, with its value, as runs. A string value takes
 * the template's language. A `{name}` without a value stays as it is, so a gap shows.
 */
export function fill(template: string, base: Omit<Shown, "text">, values: Readonly<Record<string, Fill>> = {}): Words {
  const out: Shown[] = [];
  const push = (s: Shown) => {
    if (s.text === "") return;
    const last = out[out.length - 1];
    if (last && last.lang === s.lang && last.fallback === s.fallback) out[out.length - 1] = { ...last, text: last.text + s.text };
    else out.push(s);
  };
  let at = 0;
  for (const m of template.matchAll(/\{([a-z]+)\}/g)) {
    const value = values[m[1]!];
    if (value === undefined) continue;
    push({ ...base, text: template.slice(at, m.index) });
    if (typeof value === "string") push({ ...base, text: value });
    else value.forEach(push);
    at = m.index! + m[0].length;
  }
  push({ ...base, text: template.slice(at) });
  return out;
}

/**
 * The interface text for `key` in `mode`, with `{name}`s filled. A key the mode lacks shows in
 * English, marked as a fallback, and a key English lacks shows as itself, marked.
 */
export function uiText(mode: ModeId, key: string, values: Readonly<Record<string, Fill>> = {}, catalogue: Readonly<Record<ModeId, Copy>> = INTERFACE): Words {
  const own = catalogue[mode].strings[key];
  if (typeof own === "string") return fill(own, { lang: MODES[mode].tag, fallback: false }, values);
  const english = catalogue.en.strings[key];
  return fill(english ?? key, { lang: MODES.en.tag, fallback: mode !== "en" || english === undefined }, values);
}

/** `uiText` as one plain string, for an attribute such as an `aria-label`. */
export const uiPlain = (mode: ModeId, key: string, values: Readonly<Record<string, Fill>> = {}): string => plain(uiText(mode, key, values));
