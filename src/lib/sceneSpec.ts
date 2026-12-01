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
  role: string;
}

export interface Option {
  id: string;
  label_en: string;
  outcome_en: string;
  as_recorded: boolean;
}

export interface Interaction {
  id: string;
  prompt_en: string;
  options: Option[];
}

export interface Exit {
  id: string;
  label_en: string;
  facets: { facet: string; value: string }[];
  opened_by: string[];
}

export interface SceneSpec {
  version: "v1";
  id: string;
  episode: Episode;
  template: "exchange" | "hide" | "decoy";
  player: string;
  cast: Character[];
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

/** The mechanic picks the view, so the schema doesn't change: side view for a chase, isometric for the rest. */
export function viewFor(mechanic: Mechanic): View {
  return mechanic === "chase" ? "side" : "iso";
}

/** The backdrop plate for the scene's setting, falling back to the clearing's forest. */
export function plateForScene(spec: SceneSpec): string {
  return plateFor(spec.episode.setting)?.id ?? DEFAULT_PLATE;
}
