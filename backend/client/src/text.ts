import type { Facet } from "./types";

const FACET_NAMES: Record<string, string> = {
  action: "action",
  role: "role",
  item_function: "item",
  setting: "setting",
  mechanic: "mechanic",
};

/** A facet as the thread card writes it, such as "kindness (action)". */
export function facetText(facet: Facet): string {
  return `${facet.value.replaceAll("_", " ")} (${FACET_NAMES[facet.facet] ?? facet.facet})`;
}
