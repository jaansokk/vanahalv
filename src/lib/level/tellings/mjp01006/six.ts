// The five who go with Elli. She is the youngest brother; the last of the three women is his wife,
// and she is one of the group and nothing more to a six-year-old.

import { placePerson, type CompanionDef } from "@vanahalv/level";
import type { Line } from "./scene";

export const BROTHERS = ["elder", "middle"] as const;
export const WIVES = ["elders-wife", "middles-wife"] as const;
export const LAST = "youngests-wife";
export const FIVE = [...BROTHERS, ...WIVES, LAST] as const;

const one = (id: string, person: string): CompanionDef => {
  const { asset, height } = placePerson(person);
  // Grown people going home: they never run, not even after a brother who does.
  return { id, name: id, asset: asset!, height, walks: true, starts: "away" };
};

export const COMPANIONS: readonly CompanionDef[] = [one("elder", "man-stout"), one("middle", "man-plain"), one("elders-wife", "woman-tall"), one("middles-wife", "woman-plain"), one(LAST, "woman-young")];

export const NAMES: Readonly<Record<string, Line>> = {
  elder: ["the eldest brother", "vanem vend"],
  middle: ["the middle brother", "keskmine vend"],
  "elders-wife": ["the eldest brother's wife", "vanema venna naine"],
  "middles-wife": ["the middle brother's wife", "keskmise venna naine"],
  [LAST]: ["the youngest brother's wife", "noorema venna naine"],
};
