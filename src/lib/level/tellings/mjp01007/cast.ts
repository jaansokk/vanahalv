// Those who go with Elli, and those she meets.

import { placePerson, type CompanionChange, type CompanionDef, type Line, type Spot } from "@vanahalv/level";
import { IN_BED } from "./houses";
import { beforeIt, byTheFire, FIELD, FIRE, POOR_DOOR, RICH_DOOR, seatAt, SEAM } from "./way";

export const MADE = { poor: "man-poor", rich: "man-rich", kinsman: "man-young", kinswoman: "woman-plain", tall: "traveller-tall", bent: "traveller-bent" } as const;
export type Who = keyof typeof MADE;

/** The poor house's door is 1.7 m high, and nobody bends their head yet. */
const UNDER_THE_LINTEL = 1.68;
/** Each brother has the coals in the front of his own shirt, as something of the level's: `lane.ts` says where they come from. */
const inHisShirt = (object: string) => ({ object, held: { empty: "bear-shirt", full: "bear-shirt", rolled: "bear-shirt" } }) as const;
const cast = (id: Who): CompanionDef => {
  const { asset, height } = placePerson(MADE[id]);
  return { id, name: id, asset: asset!, height: id === "tall" ? height : Math.min(height, UNDER_THE_LINTEL), walks: true, starts: "away" };
};

/** By the fire, seen from above: the tall one across from whoever asks, as far from him and from the fire as his shovel reaches, and the bent one behind it. */
export const BY_THE_FIRE = {
  tall: byTheFire(0.74, 0.6),
  bent: byTheFire(0.22, -0.73),
  /** Where each brother in turn stands to ask, with his own way home, or his windows, behind him. */
  asks: byTheFire(-0.6, 0.65),
} as const;

const towardsIt = ({ x, z }: Spot) => Math.round((Math.atan2(FIRE.x - x, FIRE.z - z) * 180) / Math.PI + 360) % 360;
/** What each of them does there by himself, turned to the fire: he rests on his shovel, and the other warms his hands. */
export const KEEPS_THE_FIRE = {
  tall: { does: "shovel-rest", yaw: towardsIt(BY_THE_FIRE.tall) },
  bent: { does: "warm-hands", yaw: towardsIt(BY_THE_FIRE.bent) },
} as const;

/** The same for a beat of a staged moment. */
export const THE_FIRE = { x: FIRE.x, z: FIRE.z, y: 0.3 } as const;
export const KEEPING = { does: { tall: KEEPS_THE_FIRE.tall.does, bent: KEEPS_THE_FIRE.bent.does }, face: { tall: THE_FIRE, bent: THE_FIRE } } as const;

export const COMPANIONS: readonly CompanionDef[] = [
  { ...cast("poor"), starts: "waiting", waits: { location: "poor-room", ...beforeIt(IN_BED) }, stays: { sit: seatAt(IN_BED), does: "sleep-cold" }, bears: [inHisShirt("shirt"), { object: "bowl", held: { held: "carry" } }] },
  { ...cast("rich"), bears: [inHisShirt("his-shirt"), { object: "at-guest", held: { brought: "carry" } }] },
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

/** Which location a spot is in, for whoever is told to wait there. */
export const whereabouts = ({ x, z }: Spot): string => {
  if (z < POOR_DOOR.z && x > -5) return "poor-room";
  if (z < RICH_DOOR.z && x < SEAM.richYard) return "rich-hall";
  if (z < FIELD.front && x > FIELD.west && x < FIELD.east) return FIELD.id;
  return x > SEAM.poorYard ? "poor-yard" : x > SEAM.richYard ? "lane" : "rich-yard";
};
export const waitsAt = (at: Spot, stays?: CompanionChange["stays"]): CompanionChange => ({ doing: "waiting", place: { location: whereabouts(at), ...at }, ...(stays ? { stays } : {}) });
/** Somebody who was away is there at once, as by a fire far off. */
export const comesTo = (at: Spot, stays?: CompanionChange["stays"]): CompanionChange => ({ ...waitsAt(at, stays), from: { location: whereabouts(at), ...at } });
export const AWAY: CompanionChange = { doing: "away" };
export const FOLLOWS: CompanionChange = { doing: "following" };
