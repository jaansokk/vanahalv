// The scene spec, v1, as prototype/schemas/scene-spec.v1.schema.json defines it, and the service's scene view.

export type FacetName = "action" | "role" | "item_function" | "setting" | "mechanic";

export interface Facet {
  facet: FacetName;
  value: string;
}

export interface ExitFacet extends Facet {
  from_episode: number;
}

export interface Quote {
  text: string;
  char_start: number;
  char_end: number;
}

export interface Episode {
  record_id: string;
  archive_ref: string;
  record_url: string | null;
  episode: number;
  page: number | null;
  char_start: number;
  char_end: number;
  seto: string;
  translation: { text: string; by: "model" | "reviewed"; source: string };
  setting: string;
  place_en: string | null;
  mechanic: string;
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

export type Subject = { character: string } | { item: string };

export interface Signal {
  kind: "choice" | "item" | "character";
  about: Subject | null;
  facets: Facet[];
}

export interface Option {
  id: string;
  label_en: string;
  outcome_en: string;
  as_recorded: boolean;
  quote: Quote | null;
  signals: Signal[];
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
  facets: ExitFacet[];
  opened_by: string[];
}

export interface Why {
  query: { facet: Facet; weight: number; from: string }[];
  matches: { facet: Facet; field: string; quote: Quote | null }[];
  telemetry: unknown[];
  score: number;
  seed: number;
  text_en: string;
}

export interface SceneSpec {
  version: "v1";
  id: string;
  episode: Episode;
  template: "exchange" | "hide" | "decoy";
  player: string;
  slots: Record<string, string | null>;
  cast: Character[];
  items: Item[];
  interactions: Interaction[];
  exits: Exit[];
  why: Why | null;
  provenance: {
    composer: { model: string; prompt_version: string } | null;
    seed: number | null;
    created: string;
    annotation_run: string;
    record_schema: string;
  };
}

interface SessionView {
  session: string;
  seed: number;
  over: string | null;
  walk?: { jumps: number; cap: number };
  survey?: "pending" | "submitted";
  /** Quests only: who the Control check counts this player as. */
  cohort?: Cohort;
}

export interface Goal {
  facets: Facet[];
  label: string;
  card: string | null;
}

interface DreamTurn {
  text: string;
  reply: string;
}

export interface DreamView extends SessionView {
  phase: "dream";
  dream: {
    cards: Goal[];
    /** The dream's first line, which the player's first answer replies to. */
    opening: string;
    turns: DreamTurn[];
    proposal: Goal | null;
    reply: string;
    free_text: boolean;
  };
}

interface Meter {
  distance: number | null;
  /** The best chance, over the scene's options and exits, of reaching the goal on the next jump. */
  chance: number | null;
  trend: "closer" | "further" | "same" | null;
  matches: { facet: Facet; field: string; quote: Quote | null }[];
}

/** What the service returns for the current scene of a session. */
export interface SceneView extends SessionView {
  phase: "scene";
  index: number;
  played: string[];
  spec: SceneSpec;
  thread_card: string | null;
  made: { outcome: string; repairs: string[]; error: string | null };
  picks: string[];
  open_exits: string[];
  goal: Goal | null;
  meter: Meter | null;
  arrival: { question: string } | null;
}

export type GameView = DreamView | SceneView;
export type Cohort = "newcomer" | "team";
export type ArrivalRating = "yes" | "partly" | "no";
export interface SurveyRatings {
  control: number;
  understanding: number;
  trust: number;
}
