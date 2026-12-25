// The words a level shows: its own authored strings in the player's language, and the runtime's few,
// such as "Pick up", from the interface copy (../language/catalogue.ts). A string the player's
// language lacks shows in English, or else in the level's default, marked as a fallback. Pure, so it
// can be tested.

import { MODES, type ModeId } from "../language/modes";
import { fill, uiText, type Shown, type Words } from "../language/text";
import type { LevelModule, TextKey } from "./contract";

/**
 * The runtime's hint for the controls while Elli does something that needs them explained: hanging,
 * swimming and diving. Nothing for walking, running, jumping or sliding. A swimmer is told how to
 * dive only where she can, and how to climb out only by a bank she can climb out over: in water with
 * neither, nothing. Wading with her hands full to where she would swim (`tooDeep`), she is told to
 * put the thing down first. Hanging, she is told how to move along only where she can (`canMove`),
 * and how to pull up only where there is room.
 */
export function controlHint(pose: string, canDive: boolean, input: "keys" | "touch", canClimb = true, tooDeep = false, canMove = false): TextKey | null {
  if (pose === "hang") {
    if (canMove) return canClimb ? `@hint-along-${input}` : `@hint-along-drop-${input}`;
    return canClimb ? `@hint-hang-${input}` : `@hint-drop-${input}`;
  }
  if (tooDeep && (pose === "wade" || pose === "stand")) return `@hint-laden-${input}`;
  if (pose === "swim") {
    if (canDive) return canClimb ? `@hint-dive-${input}` : `@hint-plunge-${input}`;
    return canClimb ? `@hint-swim-${input}` : null;
  }
  if (pose === "dive") return `@hint-under-${input}`;
  return null;
}

/** The tag for a level's language id: a mode's tag, or the id itself. */
const tagOf = (lang: string): string => (lang in MODES ? MODES[lang as ModeId].tag : lang);

/**
 * A level's own string for `key` in `mode`: its own, or English, or its default language, marked as
 * a fallback when it isn't the player's, or the key itself, marked, so a gap shows rather than
 * hiding the prompt.
 */
function levelText(module: LevelModule, mode: ModeId, key: TextKey): { template: string; base: Omit<Shown, "text"> } {
  for (const lang of [mode, "en", module.languages[0]!]) {
    const s = module.strings[lang]?.[key];
    if (typeof s === "string") return { template: s, base: { lang: tagOf(lang), fallback: lang !== mode } };
  }
  return { template: key, base: { lang: MODES.en.tag, fallback: true } };
}

/**
 * The text for `key` in `mode`, with `{name}` filled with the text for `name`. A key starting with
 * @ is the runtime's, from the interface copy. Any other is the level's own.
 */
export function textOf(module: LevelModule, mode: ModeId, key: TextKey, name: TextKey | null = null): Words {
  const named: Record<string, Words> = name === null ? {} : { name: textOf(module, mode, name) };
  if (key.startsWith("@")) return uiText(mode, key, named);
  const { template, base } = levelText(module, mode, key);
  return fill(template, base, named);
}
