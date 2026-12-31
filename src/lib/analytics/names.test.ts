// The list of names the service has is the levels' own. After a change to a level, write it anew with
// `npx vitest run src/lib/analytics/names.test.ts -u`.
import { describe, expect, it } from "vitest";
import { PATHS, TELLINGS } from "../journey/paths";
import type { LevelModule } from "../level/contract";
import { FELL } from "../level/state";
import { namesOf } from "./namesTesting";

const levels = import.meta.glob<{ default: LevelModule }>("../level/tellings/*.level.ts", { eager: true });
const ways = import.meta.glob<{ through: (level: LevelModule) => unknown }>("../level/tellings/*/through.ts", { eager: true });

const names = Object.values(levels)
  .map((file) => file.default)
  .sort((a, b) => (a.id < b.id ? -1 : 1))
  .map((level) => [level.id, namesOf(level, ways[`../level/tellings/${level.id}/through.ts`]!.through)] as const);

describe("the names the analytics service knows", () => {
  it("are those the levels, the paths and the tellings have now", async () => {
    const all = { paths: PATHS.map((p) => p.id), tellings: TELLINGS.map((t) => t.id), levels: Object.fromEntries(names) };
    await expect(`${JSON.stringify(all, null, 1)}\n`).toMatchFileSnapshot("../../../backend/analytics/levels.json");
  });

  it.each(names)("has something required and something optional in %s", (_, own) => {
    expect(own.required.acts.length).toBeGreaterThan(0);
    expect(own.acts.length).toBeGreaterThan(own.required.acts.length);
    for (const act of own.required.acts) expect(own.acts).toContain(act);
    // Off the edge.
    expect(own.others).toContain(FELL);
  });
});
