// How the place the camera shows looks: which painted plate stands behind it, blended through a turn
// as the camera is, and how much mist and fog there is. Pure, so it can be tested.

import type { Adjustment } from "../../atmosphere";
import type { Id, LevelModule } from "../contract";
import type { Shot } from "../turns";

/** What the camera's place looks like now. */
export interface Look {
  /** How much of each plate shows, by its name, summing to 1 or less. None from above. */
  plates: Readonly<Record<string, number>>;
  /** How much each side view's own dark fringe shows, by its location. */
  fringes: Readonly<Record<Id, number>>;
}

/** How far the camera looks down on `shot`, from 0 in a side view to 1 from above, so that the fog thins as it turns. */
export function aboveOf(module: LevelModule, shot: Shot): number {
  const above = (id: Id) => (module.locations.find((l) => l.id === id)?.view === "iso" ? 1 : 0);
  return above(shot.places.from) * (1 - shot.blend) + above(shot.places.to) * shot.blend;
}

/** The look of `shot`: through a turn, the one's giving way to the other's with the camera. */
export function lookOf(module: LevelModule, shot: Shot): Look {
  const plates: Record<string, number> = {};
  const fringes: Record<Id, number> = {};
  for (const [id, share] of [
    [shot.places.from, 1 - shot.blend],
    [shot.places.to, shot.blend],
  ] as const) {
    if (share <= 0 || module.locations.find((l) => l.id === id)?.view !== "side") continue;
    const look = module.landscape?.places?.[id];
    if (look?.backdrop) plates[look.backdrop] = (plates[look.backdrop] ?? 0) + share;
    if (look?.foreground) fringes[id] = (fringes[id] ?? 0) + share;
  }
  return { plates, fringes };
}

/** The plates any of the level's side views stands before, each once. */
export function platesOf(module: LevelModule): string[] {
  const looks = module.landscape?.places ?? {};
  return [...new Set(module.locations.flatMap((l) => (l.view === "side" && looks[l.id]?.backdrop ? [looks[l.id]!.backdrop!] : [])))];
}

/** Whether the plate `plate` shows down to its foot: where a place that stands before it is open. */
export const opensOnto = (module: LevelModule, plate: string): boolean => Object.values(module.landscape?.places ?? {}).some((p) => p.backdrop === plate && p.open === true);

/**
 * The change of light `light`, with location `id`'s mist, fog and light in it: `light` itself where
 * the location says nothing of them. `presetFor` (../../atmosphere.ts) keeps its floors, so no sky clears.
 */
export function airOf(module: LevelModule, id: Id, light: Adjustment | null): Adjustment | null {
  const { mist = 1, fog = 1, light: lit = 1 } = module.landscape?.places?.[id] ?? {};
  if (mist === 1 && fog === 1 && lit === 1) return light;
  const scale = light?.scale ?? {};
  return { ...light, scale: { ...scale, mistOpacity: (scale.mistOpacity ?? 1) * mist, fogDensity: (scale.fogDensity ?? 1) * fog, backdropHaze: (scale.backdropHaze ?? 1) * Math.sqrt(fog), hemiIntensity: (scale.hemiIntensity ?? 1) * lit, keyIntensity: (scale.keyIntensity ?? 1) * lit } };
}
