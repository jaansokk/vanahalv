// The scene contract (scene-spec v1) as the client reads it, and the pure rules for playing one.
// Only the fields the client uses are typed here; the service owns the full schema.

import { plateFor, DEFAULT_PLATE, type Setting } from "./backdrops";
import type { View } from "./controls";

export type Mechanic = "exchange" | "hide" | "chase" | "task" | "parley" | "narrated";

export interface Reading {
  text: string;
  by: "model" | "reviewed";
  source: string;
}

export interface Episode {
  archive_ref: string;
  record_url: string | null;
  seto: string;
  translation: Reading;
  setting: Setting;
  place_en: string;
  mechanic: Mechanic;
}

export interface Character {
  id: string;
  seto_name: string;
  gloss_en: string;
  type_en: string;
  kind: string;
  role: string;
}

export interface Item {
  id: string;
  seto_name: string;
  gloss_en: string;
  function: string;
  magic: boolean;
}

/** The character or item an interaction, an exit or a signal is about. */
export type Subject = { character: string } | { item: string };

export interface FacetValue {
  facet: string;
  value: string;
}

export interface DeclaredSignal {
  kind: string;
  facets: FacetValue[];
  about?: Subject | null;
}

export interface Option {
  id: string;
  label_en: string;
  outcome_en: string;
  as_recorded: boolean;
  signals: DeclaredSignal[];
}

export interface Interaction {
  id: string;
  with: Subject | null;
  prompt_en: string;
  options: Option[];
}

export interface Exit {
  id: string;
  label_en: string;
  follows: Subject;
  facets: FacetValue[];
  opened_by: string[];
}

export interface SceneSpec {
  version: "v1";
  id: string;
  episode: Episode;
  template: "exchange" | "hide" | "decoy";
  player: string;
  slots: Record<string, unknown>;
  cast: Character[];
  items: Item[];
  interactions: Interaction[];
  exits: Exit[];
  why: { text_en: string } | null;
}

/**
 * The exits the player can take after choosing `chosen` options. An exit with no `opened_by`
 * is open from the start; the rest open once one of their options is chosen.
 */
export function openExits(spec: SceneSpec, chosen: readonly string[]): Exit[] {
  return spec.exits.filter((e) => e.opened_by.length === 0 || e.opened_by.some((id) => chosen.includes(id)));
}

/** The first interaction the player has not answered yet, or null once all are answered. */
export function nextInteraction(spec: SceneSpec, chosen: readonly string[]): Interaction | null {
  return spec.interactions.find((i) => !i.options.some((o) => chosen.includes(o.id))) ?? null;
}

/**
 * The setting picks the view, as Jaan decided on 1 December: a live scene is never a chase, so the
 * mechanic can't. Which settings take the side view is Claude's assumption, to revisit: the places
 * one travels through.
 */
const SIDE_SETTINGS: ReadonlySet<Setting> = new Set(["road", "field", "water", "sea", "underworld", "sky"]);

export function viewFor(setting: Setting): View {
  return SIDE_SETTINGS.has(setting) ? "side" : "iso";
}

/** The key of a subject, such as `character:c8`, for looking up where it stands. */
export function subjectKey(subject: Subject): string {
  return "character" in subject ? `character:${subject.character}` : `item:${subject.item}`;
}

/** The English name of a subject, from the cast or the items. */
export function subjectName(spec: SceneSpec, subject: Subject): string {
  if ("character" in subject) return spec.cast.find((c) => c.id === subject.character)?.gloss_en ?? subject.character;
  return spec.items.find((i) => i.id === subject.item)?.gloss_en ?? subject.item;
}

/** The backdrop plate for the scene's setting, falling back to the clearing's forest. */
export function plateForScene(spec: SceneSpec): string {
  return plateFor(spec.episode.setting)?.id ?? DEFAULT_PLATE;
}
