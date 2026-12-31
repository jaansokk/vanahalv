// The painted backdrop plates in assets/backdrops/ and the settings they were painted for. Which
// plates a scene can show is its stage's (./stages), and each has a variant for each time of day.

import { backdropTimeUrl, backdropUrl } from "./assets";
import type { TimeOfDay } from "./timeOfDay";

/** The scene spec's `setting` values. */
export const SETTINGS = [
  "house",
  "yard",
  "sauna",
  "village",
  "road",
  "field",
  "forest",
  "water",
  "sea",
  "castle",
  "underworld",
  "sky",
  "other",
] as const;

export type Setting = (typeof SETTINGS)[number];

export interface Plate {
  /** File name in assets/backdrops/, without the extension. */
  id: string;
  /** Shown in the HUD. */
  label: string;
  setting: Setting;
}

/**
 * The plates a scene can stand in front of. The misty forest is the look slice's clearing.
 * The dream's night sky is not a scene plate.
 */
export const PLATES: readonly Plate[] = [
  { id: "misty-forest", label: "Misty forest", setting: "forest" },
  { id: "mossy-forest", label: "Mossy forest", setting: "forest" },
  { id: "dark-misty-forest", label: "Dark misty forest", setting: "forest" },
  { id: "forest-road", label: "Forest road", setting: "road" },
  { id: "lake", label: "Lake", setting: "water" },
  { id: "bog-at-dawn", label: "Bog at dawn", setting: "field" },
  { id: "village-edge", label: "Village edge", setting: "house" },
  { id: "far-castle", label: "Far castle", setting: "castle" },
];

/** Plates that only levels stand in front of, by name: the search game's stages never pick them. */
export const LEVEL_PLATES: readonly Plate[] = [
  { id: "river-valley", label: "River valley", setting: "forest" },
  { id: "reed-shore", label: "Reed shore", setting: "water" },
  { id: "snowy-fields", label: "Snowy fields", setting: "field" },
];

export const DREAM_PLATE = "night-sky";

export const DEFAULT_PLATE = "misty-forest";

export function isPlate(id: string | null): id is string {
  return PLATES.some((p) => p.id === id) || LEVEL_PLATES.some((p) => p.id === id);
}

/** The first plate painted for a setting, or null where none is. */
export function plateFor(setting: Setting): Plate | null {
  return PLATES.find((p) => p.setting === setting) ?? null;
}

/** The plate after `id` in the list, wrapping round, for the HUD's key. */
export function nextPlate(id: string, step = 1): string {
  const i = PLATES.findIndex((p) => p.id === id);
  const n = PLATES.length;
  return PLATES[(((i < 0 ? 0 : i + step) % n) + n) % n]!.id;
}

/**
 * The image a plate shows at a time of day: its variant painted for that time, or, where none was,
 * the plate itself, which the engine grades for the time of day more strongly.
 */
export function plateImage(plate: string, time: TimeOfDay): { url: string; painted: boolean } {
  const painted = backdropTimeUrl(plate, time);
  return painted ? { url: painted, painted: true } : { url: backdropUrl(plate), painted: false };
}
