// Three invented, linked scene specs for developing the scene screen before the live service.
// Everything here is invented. No text comes from the tale corpus, and the "Seto" passage and
// archive references are placeholders, labelled as such so nobody mistakes them for a record.

import type { FacetValue, SceneSpec } from "./sceneSpec";

const PLACEHOLDER_SETO = "[Invented placeholder. A real scene shows the recorded Seto passage here.]";

const reading = (text: string) => ({ text, by: "model" as const, source: "invented-fixture" });
const choice = (action: string) => [{ kind: "choice", facets: [{ facet: "action", value: action }], about: null }];
const character = (id: string) => ({ character: id });

export const FIXTURE_SCENES: Record<string, SceneSpec> = {
  "fx-forest": {
    version: "v1",
    id: "fx-forest",
    template: "exchange",
    player: "girl",
    episode: {
      archive_ref: "INVENTED 1/1 (1)",
      record_url: null,
      seto: PLACEHOLDER_SETO,
      translation: reading("A girl gathering wood meets a hungry fox at the edge of the forest. The fox asks for her bread."),
      setting: "forest",
      place_en: "The edge of the forest",
      mechanic: "exchange",
    },
    slots: {},
    items: [{ id: "bread", seto_name: "[invented]", gloss_en: "a rye loaf", function: "food", magic: false }],
    cast: [
      { id: "girl", seto_name: "tütrik", gloss_en: "girl", type_en: "girl", kind: "human", role: "hero" },
      { id: "fox", seto_name: "rebäne", gloss_en: "fox", type_en: "fox", kind: "animal", role: "helper" },
    ],
    interactions: [
      {
        id: "share",
        with: character("fox"),
        prompt_en: "The fox asks for your bread.",
        options: [
          { id: "share-yes", label_en: "Share the bread", outcome_en: "The fox eats and says it will remember you.", as_recorded: true, signals: choice("kindness") },
          { id: "share-no", label_en: "Keep it", outcome_en: "The fox slinks off into the trees.", as_recorded: false, signals: choice("refusal") },
        ],
      },
    ],
    exits: [
      { id: "follow-fox", label_en: "Follow the fox down the road", follows: character("fox"), facets: [{ facet: "role", value: "helper" }], opened_by: ["share-yes"] },
      { id: "to-lake", label_en: "Go down to the lake alone", follows: character("fox"), facets: [{ facet: "setting", value: "water" }], opened_by: ["share-no"] },
    ],
    why: null,
  },
  "fx-road": {
    version: "v1",
    id: "fx-road",
    template: "hide",
    player: "girl",
    episode: {
      archive_ref: "INVENTED 2/1 (2)",
      record_url: null,
      seto: PLACEHOLDER_SETO,
      translation: reading("On the road a giant comes looking for the girl. A fox shows her where to hide."),
      setting: "road",
      place_en: "A road through the forest",
      mechanic: "chase",
    },
    slots: { hider: "girl", seeker: "giant", hiding_place_en: "the ditch by the road", threat_en: "The giant is searching." },
    items: [],
    cast: [
      { id: "girl", seto_name: "tütrik", gloss_en: "girl", type_en: "girl", kind: "human", role: "hero" },
      { id: "giant", seto_name: "vägimiis", gloss_en: "giant", type_en: "giant", kind: "human", role: "villain" },
    ],
    interactions: [
      {
        id: "hide",
        with: character("giant"),
        prompt_en: "Heavy steps come up the road behind you.",
        options: [
          { id: "hide-ditch", label_en: "Hide in the ditch", outcome_en: "The giant walks past without seeing you.", as_recorded: true, signals: choice("hiding") },
          { id: "hide-run", label_en: "Run ahead", outcome_en: "You reach the castle gate out of breath.", as_recorded: false, signals: choice("escape") },
        ],
      },
    ],
    exits: [
      { id: "to-castle", label_en: "Walk on to the castle", follows: character("giant"), facets: [{ facet: "setting", value: "castle" }], opened_by: ["hide-ditch", "hide-run"] },
    ],
    why: { text_en: "You followed a helper, and here a helper shows the way to hide. (Invented.)" },
  },
  "fx-lake": {
    version: "v1",
    id: "fx-lake",
    template: "exchange",
    player: "girl",
    episode: {
      archive_ref: "INVENTED 3/1 (1)",
      record_url: null,
      seto: PLACEHOLDER_SETO,
      translation: reading("At the lake an old woman asks the girl to carry her across."),
      setting: "water",
      place_en: "A lake shore",
      mechanic: "exchange",
    },
    slots: {},
    items: [],
    cast: [
      { id: "girl", seto_name: "tütrik", gloss_en: "girl", type_en: "girl", kind: "human", role: "hero" },
      { id: "old", seto_name: "vanaimä", gloss_en: "old woman", type_en: "old woman", kind: "human", role: "donor" },
    ],
    interactions: [
      {
        id: "carry",
        with: character("old"),
        prompt_en: "An old woman asks you to carry her across.",
        options: [
          { id: "carry-yes", label_en: "Carry her", outcome_en: "On the far shore she gives you a ring.", as_recorded: true, signals: choice("kindness") },
          { id: "carry-no", label_en: "Refuse", outcome_en: "She shrugs and wades in herself.", as_recorded: false, signals: choice("refusal") },
        ],
      },
    ],
    exits: [{ id: "to-castle", label_en: "Take the path to the castle", follows: character("old"), facets: [{ facet: "setting", value: "castle" }], opened_by: [] }],
    why: { text_en: "You went to the water, and this episode is set by a lake. (Invented.)" },
  },
  "fx-castle": {
    version: "v1",
    id: "fx-castle",
    template: "exchange",
    player: "girl",
    episode: {
      archive_ref: "INVENTED 4/1 (3)",
      record_url: null,
      seto: PLACEHOLDER_SETO,
      translation: reading("At the castle gate a guard asks what the girl brings."),
      setting: "castle",
      place_en: "Before a far castle",
      mechanic: "parley",
    },
    slots: {},
    items: [],
    cast: [
      { id: "girl", seto_name: "tütrik", gloss_en: "girl", type_en: "girl", kind: "human", role: "hero" },
      { id: "guard", seto_name: "vahimiis", gloss_en: "guard", type_en: "guard", kind: "human", role: "obstacle" },
    ],
    interactions: [
      {
        id: "gate",
        with: character("guard"),
        prompt_en: "The guard asks what you bring.",
        options: [
          { id: "gate-tell", label_en: "Tell the truth", outcome_en: "The guard lets you in.", as_recorded: true, signals: choice("exposure") },
          { id: "gate-trick", label_en: "Trick him", outcome_en: "The guard laughs and lets you in anyway.", as_recorded: false, signals: choice("deception") },
        ],
      },
    ],
    exits: [{ id: "wake", label_en: "Wake up", follows: character("guard"), facets: [{ facet: "mechanic", value: "narrated" }], opened_by: ["gate-tell", "gate-trick"] }],
    why: { text_en: "You headed for the castle, and this episode is set at one. (Invented.)" },
  },
};

export const FIXTURE_START = "fx-forest";

/** Where each fixture exit leads, standing in for the service's selection. Null returns to the dream. */
export const FIXTURE_LINKS: Record<string, string | null> = {
  "follow-fox": "fx-road",
  "to-lake": "fx-lake",
  "to-castle": "fx-castle",
  wake: null,
};

/**
 * The invented quest's cap. Every path reaches the castle on the second jump, so the walk ends
 * there: at the goal for the cards whose goal it is, and out of jumps for the rest.
 */
export const FIXTURE_CAP = 2;

/** The scene that fits each goal card's goal, standing in for the service's goal match. */
export const FIXTURE_GOALS: Record<string, string> = {
  wit: "fx-castle",
};

/**
 * Invented readings of the goal meter at each scene: the expected jumps to the goal and the best
 * chance of reaching it on the next jump, standing in for the service's. The goal's own scene reads
 * zero instead, and the first scene's reading isn't shown, as the service sends none for it.
 */
export const FIXTURE_READINGS: Record<string, { distance: number; chance: number }> = {
  "fx-forest": { distance: 2.6, chance: 0.18 },
  "fx-road": { distance: 1.4, chance: 0.46 },
  "fx-lake": { distance: 3.2, chance: 0.08 },
  "fx-castle": { distance: 1.8, chance: 0.3 },
};

/** The facets each scene's invented tale carries, which the meter lists where they are the goal's. */
export const FIXTURE_CARRIES: Record<string, FacetValue[]> = {
  "fx-road": [{ facet: "role", value: "hero" }],
  "fx-lake": [{ facet: "action", value: "kindness" }],
  "fx-castle": [
    { facet: "action", value: "deception" },
    { facet: "role", value: "hero" },
  ],
};
