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
  // His hat lies on the table while they eat, and he brings it home full of gold (./room.ts).
  { ...person("boy", "boy"), starts: "waiting", waits: BOY_STARTS, wades: 0.05, hat: { object: "hat", worn: ["worn"], brings: { "with-berries": "bring-light", "in-his-hands": "bring" }, full: { "with-berries": "berries", "in-his-hands": "gold" } } },
  person("old-woman", "woman-old"),
  // She leans her stick on the wall before she lies down.
  { ...person("witch", "witch"), stick: { object: "stick", held: ["with-her"] } },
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
