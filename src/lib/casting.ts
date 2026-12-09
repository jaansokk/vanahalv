// Casting: which figure of the asset library (assets/library/, #37) stands for a scene's character.
// Jaan chose on 1 December 2026 to replace the capsules with the library's figures as they are:
// the animals play their own clips, and the humans stand in their rest pose until clips are
// retargeted onto them.

import manifest from "../../assets/library/manifest.v1.json";

export interface Figure {
  id: string;
  /** Under assets/library/. */
  path: string;
  tags: string[];
  character_kinds: string[];
  suitable_roles: string[];
  stand_in: boolean;
}

export interface CastMember {
  type_en: string;
  gloss_en: string;
  kind: string;
  role: string;
}

/** The kinds of cast member that have a muted material of their own. */
export type MutedTone = "human" | "animal" | "supernatural";

export const FIGURES: Figure[] = (manifest.assets as (Figure & { category: string })[]).filter((a) => a.category === "character");

/** The fallback when no figure fits even by kind: a plain man. */
export const DEFAULT_FIGURE = "human_farmer";

const words = (text: string) => text.toLowerCase().match(/[a-zõäöü]+/g) ?? [];

/** Whether `tag`, one word or several, appears in `text` as whole words. */
function mentions(text: string, tag: string): boolean {
  const t = words(text).join(" ");
  const g = words(tag).join(" ");
  return g.length > 0 && ` ${t} `.includes(` ${g} `);
}

/**
 * How well a figure's tags name the character. The type is the casting noun, so it counts most,
 * and a longer tag ("old man") beats a shorter one ("man").
 */
function nameScore(figure: Figure, member: CastMember): number {
  let best = 0;
  for (const tag of figure.tags) {
    const length = words(tag).length;
    if (mentions(member.type_en, tag)) best = Math.max(best, 10 + length);
    else if (mentions(member.gloss_en, tag)) best = Math.max(best, 5 + length);
  }
  return best;
}

/**
 * The figure for a cast member: the best tag match of the right kind, then a stand-in of the
 * right kind and role, then any stand-in of the right kind. Ties go to the manifest's order, so
 * a scene always casts the same way.
 */
export function castFigure(member: CastMember, figures: readonly Figure[] = FIGURES): string {
  const ofKind = figures.filter((f) => f.character_kinds.includes(member.kind));
  let best: { id: string; score: number } | null = null;
  for (const f of ofKind) {
    const name = nameScore(f, member);
    if (name === 0) continue;
    const score = name + (f.suitable_roles.includes(member.role) ? 0.5 : 0);
    if (!best || score > best.score) best = { id: f.id, score };
  }
  if (best) return best.id;
  const standIns = ofKind.filter((f) => f.stand_in);
  return (standIns.find((f) => f.suitable_roles.includes(member.role)) ?? standIns[0])?.id ?? DEFAULT_FIGURE;
}

/**
 * The height a figure is scaled to, in metres, since the packs differ in units. Small animals are
 * kept large enough to read at isometric distance.
 */
const HEIGHTS: Record<string, number> = {
  human_knight: 1.9,
  animal_horse: 1.7,
  animal_horse_white: 1.7,
  animal_cow: 1.4,
  animal_bull: 1.5,
  animal_deer: 1.4,
  animal_wolf: 0.95,
  animal_dog: 0.7,
  animal_fox: 0.55,
  animal_rat: 0.35,
  animal_frog: 0.35,
  animal_snake: 0.35,
  animal_bee: 0.4,
};

export function figureHeight(id: string): number {
  return HEIGHTS[id] ?? 1.72;
}

/** Giants and the like read taller than the figure's own height. */
export function heightFor(id: string, member: CastMember): number {
  const tall = ["giant", "strongman", "devil", "ogre"].some((t) => mentions(member.type_en, t) || mentions(member.gloss_en, t));
  return figureHeight(id) * (tall ? 1.35 : 1);
}
