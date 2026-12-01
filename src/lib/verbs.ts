// How an interaction's options become things Elli does, as Jaan decided on 1 December (#36).
// Each option maps to a verb through the action of its choice signal. When the options don't
// map to different verbs, two short verbs appear above the figure for the player to pick.

import type { Interaction, Option } from "./sceneSpec";

/**
 * - approach: go up to the character or item and press E, such as handing something over
 * - leave: walk away from them
 * - hide: step into the hiding place
 */
export type Verb = "approach" | "leave" | "hide";

const LEAVE_ACTIONS = new Set(["refusal", "escape", "departure"]);
const HIDE_ACTIONS = new Set(["hiding"]);

/** The action values of an option's choice signal. */
export function choiceActions(option: Option): string[] {
  return option.signals
    .filter((s) => s.kind === "choice")
    .flatMap((s) => s.facets.filter((f) => f.facet === "action").map((f) => f.value));
}

export function verbOf(option: Option): Verb {
  const actions = choiceActions(option);
  if (actions.some((a) => HIDE_ACTIONS.has(a))) return "hide";
  if (actions.some((a) => LEAVE_ACTIONS.has(a))) return "leave";
  return "approach";
}

export type InteractionPlan =
  /** Each option has its own verb. */
  | { kind: "verbs"; byVerb: Partial<Record<Verb, Option>> }
  /** The options share a verb, so approaching opens a picker of two short verbs. */
  | { kind: "pick"; options: Option[] };

export function planInteraction(interaction: Interaction): InteractionPlan {
  const byVerb: Partial<Record<Verb, Option>> = {};
  for (const option of interaction.options) {
    const verb = verbOf(option);
    if (byVerb[verb]) return { kind: "pick", options: interaction.options };
    byVerb[verb] = option;
  }
  return { kind: "verbs", byVerb };
}

/** A short verb for the picker, from the option's label: its first few words. */
export function shortVerb(option: Option, words = 4): string {
  const parts = option.label_en.split(/\s+/);
  return parts.length <= words ? option.label_en : `${parts.slice(0, words).join(" ")}…`;
}
