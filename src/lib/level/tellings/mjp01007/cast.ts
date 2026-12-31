// Those who go with Elli, and those she meets.

import { placePerson, type CompanionChange, type CompanionDef, type Line, type Spot } from "@vanahalv/level";
import { move, person, stateOf } from "./standin";
import { FIRE, SEAM } from "./way";

export const MADE = { poor: person("man-poor", "man-bareheaded"), rich: person("man-rich", "man-stout"), kinsman: "man-young", kinswoman: "woman-plain", tall: "traveller-tall", bent: "traveller-bent" } as const;
export type Who = keyof typeof MADE;

/** The poor house's door is 1.7 m high, and nobody bends their head yet. */
const UNDER_THE_LINTEL = 1.68;
const cast = (id: Who): CompanionDef => {
  const { asset, height } = placePerson(MADE[id]);
  return { id, name: id, asset: asset!, height: id === "tall" ? height : Math.min(height, UNDER_THE_LINTEL), walks: true, starts: "away" };
};

/** By the fire under the ash, seen from the side: the tall one across the fire from whoever asks, the bent one behind it. */
export const BY_THE_FIRE = {
  tall: { x: FIRE.x + 1.05, z: FIRE.z + 0.25 },
  bent: { x: FIRE.x + 0.1, z: FIRE.z - 0.65 },
  /** Where each brother in turn stands to ask, with his own way home, or his windows, behind him. */
  asks: { x: FIRE.x - 0.95, z: FIRE.z + 0.45 },
} as const;

export const COMPANIONS: readonly CompanionDef[] = [
  { ...cast("poor"), starts: "waiting", waits: { location: "poor-room", x: -3.1, z: -5.4, y: 0.45 } },
  cast("rich"),
  cast("kinsman"),
  cast("kinswoman"),
  cast("tall"),
  cast("bent"),
];

export const NAMES: Readonly<Record<string, Line>> = {
  poor: ["the poor brother", "vaene vend"],
  rich: ["the rich brother", "rikas vend"],
  kinsman: ["his kinsman", "sugulane"],
  kinswoman: ["his kinswoman", "sugulane"],
  tall: ["the tall traveller", "pikk rändaja"],
  bent: ["the bent traveller", "küürus rändaja"],
};

/** The coals gathered to the brink of the shirt, and falling off the shovel. */
export const ROLLED = stateOf("shirt-of-coals", "rolled", "full");
export const TIPPING = stateOf("fire-shovel", "tipping", "coals");

/** A person's movement by name, or a plainer one until it is built. */
export const his = (who: Who, name: string, instead?: string): string => move(MADE[who], name, instead);

/** Which location a spot is in, for whoever is told to wait there. */
export const whereabouts = ({ x, z }: Spot): string => {
  if (z < -3.6 && x > -5) return "poor-room";
  return x > SEAM.poorYard ? "poor-yard" : x > SEAM.richYard ? (z > -3 ? "lane" : "before-the-house") : "rich-yard";
};
export const waitsAt = (at: Spot, stays?: CompanionChange["stays"]): CompanionChange => ({ doing: "waiting", place: { location: whereabouts(at), ...at }, ...(stays ? { stays } : {}) });
/** Somebody who was away is there at once, as by a fire far off. */
export const comesTo = (at: Spot, stays?: CompanionChange["stays"]): CompanionChange => ({ ...waitsAt(at, stays), from: { location: whereabouts(at), ...at } });
export const AWAY: CompanionChange = { doing: "away" };
export const FOLLOWS: CompanionChange = { doing: "following" };
