// What the page's address asks of the level runtime. Pure, so it can be tested.

import type { LevelModule } from "./contract";
import type { LevelSource } from "./registry";

export interface LevelOptions {
  /** `?level=ID` plays a level, and `?level` alone lists them. Null without it: the regular game. */
  level: string | null;
  /** `?dream` plays it as part of the dream the device keeps (../journey/dream.ts), whose end leads back to the camp. */
  dream: boolean;
  /** `?lang=et` shows the level in a language its strings cover. */
  lang: string | null;
  /** `?quotes=both`, `seto` or `reading` shows quotes and books so, over the player's own choice. */
  quotes: string | null;
  /** `?vary=time:evening,wind:west` chooses variations for the playthrough. */
  vary: Record<string, string>;
  /** `?fog=off` starts a test level that has a fog switch with its fog cleared. */
  fog: boolean;
  /** `?detail` draws the level's characters in their own colours and faces, and `?detail=off` in the cast's one dark tone, whatever the level says. Null without it. */
  detail: boolean | null;
}

/**
 * Whether a level shows a switch that clears its fog: only the invented test levels with buildings,
 * so a building can be looked at both ways. A level for players always keeps its fog.
 */
export function hasFogSwitch(origin: LevelSource["origin"], module: Pick<LevelModule, "buildings">): boolean {
  return origin === "fixture" && (module.buildings?.length ?? 0) > 0;
}

/** The page's address with the fog as it is now, so a reload keeps it. */
export function withFog(search: string, fog: boolean): string {
  const params = new URLSearchParams(search);
  if (fog) params.delete("fog");
  else params.set("fog", "off");
  // URLSearchParams would write a bare flag as `fresh=`, and escape the colon and comma of `vary`.
  const said = params.toString().replace(/=(?=&|$)/g, "").replace(/%3A/g, ":").replace(/%2C/g, ",");
  return said && `?${said}`;
}

export function readLevelOptions(search: string): LevelOptions {
  const params = new URLSearchParams(search);
  const vary: Record<string, string> = {};
  for (const pair of (params.get("vary") ?? "").split(",")) {
    const [id, option, ...rest] = pair.split(":");
    if (id && option && rest.length === 0) vary[id] = option;
  }
  return { level: params.get("level"), dream: params.has("dream"), lang: params.get("lang"), quotes: params.get("quotes"), vary, fog: params.get("fog") !== "off", detail: params.has("detail") ? params.get("detail") !== "off" : null };
}
