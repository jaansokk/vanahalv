// The words a level shows: its own strings in the player's language, falling back to its default,
// and the runtime's few, such as "Pick up". Pure, so it can be tested.

import type { LevelModule, TextKey } from "./contract";

/** The runtime's own strings, by language. Keys start with @, which a module's ids can't. */
export const RUNTIME_TEXT: Readonly<Record<string, Readonly<Record<TextKey, string>>>> = {
  en: {
    "@take": "Pick up {name}",
    "@put": "Put down {name}",
    "@again": "Play again",
    "@done": "Level complete",
    "@fell": "Elli finds her way back.",
    "@jump": "Jump",
    "@interact": "Act",
    "@hint-hang-keys": "W or ↑, or Space: climb · S or ↓: let go",
    "@hint-hang-touch": "Stick up or Jump: climb · stick down: let go",
    "@hint-swim-keys": "Space by a bank: climb out",
    "@hint-swim-touch": "Jump by a bank: climb out",
    "@hint-dive-keys": "Hold S or ↓ to dive · Space by a bank: climb out",
    "@hint-dive-touch": "Hold the stick down to dive · Jump by a bank: climb out",
    "@hint-under-keys": "Steer with the keys · let go to float up",
    "@hint-under-touch": "Steer with the stick · let go to float up",
  },
  // Pending a language review.
  et: {
    "@take": "Võta {name}",
    "@put": "Pane {name} maha",
    "@again": "Mängi uuesti",
    "@done": "Tase läbitud",
    "@fell": "Elli leiab tee tagasi.",
    "@jump": "Hüppa",
    "@interact": "Tee",
    "@hint-hang-keys": "W või ↑ või tühik: roni üles · S või ↓: lase lahti",
    "@hint-hang-touch": "Pulk üles või Hüppa: roni üles · pulk alla: lase lahti",
    "@hint-swim-keys": "Tühik kalda ääres: roni välja",
    "@hint-swim-touch": "Hüppa kalda ääres: roni välja",
    "@hint-dive-keys": "Sukeldumiseks hoia S või ↓ · tühik kalda ääres: roni välja",
    "@hint-dive-touch": "Sukeldumiseks hoia pulka all · Hüppa kalda ääres: roni välja",
    "@hint-under-keys": "Juhi klahvidega · lase lahti, et pinnale tõusta",
    "@hint-under-touch": "Juhi pulgaga · lase lahti, et pinnale tõusta",
  },
};

/**
 * The runtime's hint for the controls while Elli does something that needs them explained: hanging,
 * swimming and diving. Nothing for walking, running, jumping or sliding.
 */
export function controlHint(pose: string, canDive: boolean, input: "keys" | "touch"): TextKey | null {
  if (pose === "hang") return `@hint-hang-${input}`;
  if (pose === "swim") return canDive ? `@hint-dive-${input}` : `@hint-swim-${input}`;
  if (pose === "dive") return `@hint-under-${input}`;
  return null;
}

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
