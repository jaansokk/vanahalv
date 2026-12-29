// Those who are with Elli, and those she meets. The old woman and the witch are one person in two
// figures: one goes as the other comes.

import { placePerson, type CompanionDef, type Line } from "@vanahalv/level";
import { STOPS } from "./wood";

const person = (id: string, made: string): CompanionDef => {
  const { asset, height } = placePerson(made);
  return { id, name: id, asset: asset!, height, walks: true, starts: "away" };
};

export const BOY_STARTS = { location: "wood", ...STOPS[0] } as const;

export const COMPANIONS: readonly CompanionDef[] = [
  // His hat lies on the table while they eat (./room.ts).
  { ...person("boy", "boy"), starts: "waiting", waits: BOY_STARTS, hat: { object: "hat", worn: ["worn"] } },
  person("old-woman", "woman-old"),
  person("witch", "witch"),
  person("mother", "woman-plain"),
  person("father", "man-plain"),
];

export const NAMES: Readonly<Record<string, Line>> = {
  boy: ["the boy", "poiss"],
  "old-woman": ["the old woman", "vanaeit"],
  witch: ["the witch", "nõid"],
  mother: ["their mother", "ema"],
  father: ["their father", "isa"],
};
