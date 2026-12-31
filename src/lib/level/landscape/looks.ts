// How the place the camera shows looks: which painted plate stands behind it, blended through a turn
// as the camera is, and how much mist and fog there is. Pure, so it can be tested.

import type { Adjustment } from "../../atmosphere";
import type { TimeOfDay } from "../../timeOfDay";
import type { Id, LevelModule } from "../contract";
import type { Shot } from "../turns";
import type { Air } from "./contract";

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

/** What `air` is at `time`. */
const airAt = (air: Air | undefined, time: TimeOfDay, by: number): number => (typeof air === "number" ? air : (air?.[time] ?? by));
/** What pale mist and fog are tinted towards, and how much less of it the fog takes, since it covers all that is far off. */
const PALE = { of: "#9aa6bf", fog: 0.3 } as const;

/** How far off the moon is given to stand, in metres: only its direction counts. */
const MOON_OFF = 46;

/**
 * The change of light `light` at `time`, with location `id`'s mist, fog and light in it: `light` itself where
 * the location says nothing of them. `presetFor` (../../atmosphere.ts) keeps its floors, so no sky clears.
 */
export function airOf(module: LevelModule, id: Id, light: Adjustment | null, time: TimeOfDay): Adjustment | null {
  const look = module.landscape?.places?.[id];
  const [mist, fog, pale, lit] = [airAt(look?.mist, time, 1), airAt(look?.fog, time, 1), airAt(look?.pale, time, 0), look?.light ?? 1];
  const moon = time === "night" ? module.landscape?.moon : undefined;
  if (mist === 1 && fog === 1 && pale === 0 && lit === 1 && !moon) return light;
  const stands = moon ? { keyPosition: [moon.side * MOON_OFF, moon.up * MOON_OFF, -MOON_OFF] as const } : {};
  const scale = light?.scale ?? {};
  const tint = pale > 0 ? { tint: { ...light?.tint, mistColor: [PALE.of, pale], fogColor: [PALE.of, pale * PALE.fog] } as const } : {};
  return { ...light, ...tint, ...stands, scale: { ...scale, mistOpacity: (scale.mistOpacity ?? 1) * mist, fogDensity: (scale.fogDensity ?? 1) * fog, backdropHaze: (scale.backdropHaze ?? 1) * Math.sqrt(fog), hemiIntensity: (scale.hemiIntensity ?? 1) * lit, keyIntensity: (scale.keyIntensity ?? 1) * lit } };
}
