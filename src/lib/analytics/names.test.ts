// The list of names the service has is the levels' own. After a change to a level, write it anew with
// `npx vitest run src/lib/analytics/names.test.ts -u`.
import { describe, expect, it } from "vitest";
import { PATHS, TELLINGS } from "../journey/paths";
import type { LevelModule } from "../level/contract";
import { doneOn } from "../level/playTesting";
import { FELL } from "../level/state";
import { namesOf } from "./namesTesting";

const levels = import.meta.glob<{ default: LevelModule }>("../level/tellings/*.level.ts", { eager: true });
const ways = import.meta.glob<{ through: (level: LevelModule) => unknown }>("../level/tellings/*/through.ts", { eager: true });

const names = Object.values(levels)
  .map((file) => file.default)
  .sort((a, b) => (a.id < b.id ? -1 : 1))
  .map((level) => [level.id, namesOf(level, ways[`../level/tellings/${level.id}/through.ts`]!.through)] as const);

const required = (level: string) => names.find(([id]) => id === level)![1].required;

describe("the names the analytics service knows", () => {
  it("are those the levels, the paths and the tellings have now", async () => {
    const all = { paths: PATHS.map((p) => p.id), tellings: TELLINGS.map((t) => t.id), levels: Object.fromEntries(names) };
    await expect(`${JSON.stringify(all, null, 1)}\n`).toMatchFileSnapshot("../../../backend/analytics/levels.json");
  });

  it("count as required what the shortest way does, and nothing that only comes of it", () => {
    // The level's own act takes the bowls and the axe, so picking them up any other way is optional.
    expect(required("mjp01007").acts).toEqual(expect.arrayContaining(["take-the-top-one", "take-them-all"]));
    expect(required("mjp01007").acts).not.toContain("take:top-bowl");
    expect(required("mjp01007").acts).not.toContain("take:nest");
    expect(required("mjp01006").acts).toContain("take-the-axe");
    expect(required("mjp01006").acts).not.toContain("take:axe");
    // The end of a book stages it.
    expect(required("mjp01007").moments).toContain("he-wakes");
  });

  it.each(names)("has something required and something optional in %s", (_, own) => {
    expect(own.required.acts.length).toBeGreaterThan(0);
    expect(own.acts.length).toBeGreaterThan(own.required.acts.length);
    for (const act of own.required.acts) expect(own.acts).toContain(act);
    // Off the edge.
    expect(own.others).toContain(FELL);
  });

  it.each(names)("know whatever sets a moment off on the way through %s", (id, own) => {
    const level = Object.values(levels).find((file) => file.default.id === id)!.default;
    const causes = doneOn(level, ways[`../level/tellings/${id}/through.ts`]!.through).flatMap((d) => (d.kind === "moment" ? [d.by] : []));
    const known = new Set([...own.acts, ...Object.keys(own.arrivals), ...own.others, ...own.encounters, ...own.objects]);
    expect(causes.length).toBeGreaterThan(0);
    expect(causes.filter((by) => by === undefined || !known.has(by))).toEqual([]);
  });
});
