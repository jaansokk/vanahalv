// Those who go with Elli.

import { placePerson, type CompanionDef, type Line } from "@vanahalv/level";

const { asset, height } = placePerson("boy");

/** He waits before the ditch until there is a way over it. Those who go with Elli walk, and fall behind when she runs. */
export const COMPANIONS: readonly CompanionDef[] = [
  { id: "boy", name: "boy", asset: asset!, height, walks: true, starts: "waiting", waits: { location: "field", x: 10.4, z: -1.7 } },
];

export const NAMES: Readonly<Record<string, Line>> = { boy: ["the boy", "poiss"] };
