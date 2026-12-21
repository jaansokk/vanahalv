// A level's passages of the tale: which ones a playthrough has experienced, and what each shows in a
// language mode. A passage is experienced once the state records the action that enacts it, so the
// state, and any save of it, holds them without a field of its own. The original passes through
// untouched: no trimming, change of case or Unicode normalisation. Pure, so it can be tested.

import { MODES, SETO_TAG, type ModeId } from "../language/modes";
import type { LevelModule, LevelState, PassageDef, Permission, ReadingDef, Review } from "./contract";

/** Whether the action that enacts `p` is in `state`: its work solved, its ending reached, or its failure kept. */
export function enacted(p: PassageDef, state: LevelState): boolean {
  const a = p.after;
  if ("solved" in a) return state.world.solved.includes(a.solved);
  if ("ending" in a) return state.world.ending === a.ending;
  return (state.kept.attempts[a.failed] ?? 0) > 0;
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
 * step enacted, in the level's order, take the place of any shown before. Otherwise the ones shown
 * stay, but only while the playthrough still has them, since a failure that restores an earlier
 * checkpoint can take a passage away.
 */
export function showing(module: LevelModule, shown: readonly string[], state: LevelState, enacted: readonly PassageDef[]): string[] {
  if (enacted.length > 0) return enacted.map((p) => p.id);
  const kept = new Set(experienced(module, state).map((p) => p.id));
  return shown.filter((id) => kept.has(id));
}

/** A reading as shown: its text and language, whether it stands in for the player's language, who made it and its review. */
export interface ShownReading {
  text: string;
  lang: string;
  fallback: boolean;
  by: ReadingDef["by"];
  review: Review;
}

/** What a passage shows in a mode. */
export interface PassageView {
  id: string;
  /** The original exactly as written, with its language's tag, or null when its permission covers the reference only. */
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
    reading: pick && { text: pick.r.text, lang: MODES[pick.lang as ModeId].tag, fallback: pick.fallback, by: pick.r.by, review: pick.r.review },
    noReading: want !== null && pick === null,
  };
}
