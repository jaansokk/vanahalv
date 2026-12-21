// What the page's address asks of the level runtime. Pure, so it can be tested.

export interface LevelOptions {
  /** `?level=ID` plays a level, and `?level` alone lists them. Null without it: the regular game. */
  level: string | null;
  /** `?lang=et` shows the level in a language its strings cover. */
  lang: string | null;
  /** `?vary=time:evening,wind:west` chooses variations for the playthrough. */
  vary: Record<string, string>;
}

export function readLevelOptions(search: string): LevelOptions {
  const params = new URLSearchParams(search);
  const vary: Record<string, string> = {};
  for (const pair of (params.get("vary") ?? "").split(",")) {
    const [id, option, ...rest] = pair.split(":");
    if (id && option && rest.length === 0) vary[id] = option;
  }
  return { level: params.get("level"), lang: params.get("lang"), vary };
}
