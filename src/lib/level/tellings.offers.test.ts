// Prints, for every level made from a telling, where one step changes what the button does (./offersTesting.ts),
// for a person to read: many are meant, and some lose a player a thing they came for. It fails only for
// a choice that costs an attempt, which has to have a place of its own.
import { describe, expect, it } from "vitest";
import type { Id, LevelModule } from "./contract";
import { changesIn, described } from "./offersTesting";
import type { Passed } from "./playTesting";
import { levelSources, loadLevel } from "./registry";

/** Choices that cost an attempt and are known to be within one step of something else. Take a line out once it is put right: the check says so. */
const KNOWN: Readonly<Record<Id, readonly string[]>> = {
  mjp01006: ["ask-in-the-clearing or sit-on-the-bench"],
  mjp01100: ["eat-the-wall or give-the-finger", "give-the-finger or give-the-twig", "give-the-bone or give-the-finger"],
};

const WAYS = import.meta.glob<{ through: (level: LevelModule) => Passed[] }>("./tellings/*/through.ts");
const TELLINGS = levelSources().filter((s) => s.origin === "telling");

describe("where one step changes the offer in the levels made from tellings", () => {
  it.each(TELLINGS.map(({ id }) => id))("%s", async (id) => {
    const loaded = await loadLevel(id);
    if (!loaded.ok) throw new Error(loaded.message);
    const { through } = await WAYS[`./tellings/${id}/through.ts`]!();
    const changes = changesIn(loaded.module as LevelModule, through);
    // Past Vitest, which shows a passing test's console to no agent.
    process.stdout.write(`\n${id}: within one step the button changes between\n${changes.map((c) => `  ${described(c)}\n`).join("") || "  nothing\n"}`);
    const costly = changes.filter((c) => c.costs.length > 0).map((c) => c.between.join(" or "));
    const known = KNOWN[id] ?? [];
    expect(costly.filter((c) => !known.includes(c)), "a choice that costs an attempt has a place of its own").toEqual([]);
    expect(known.filter((c) => !costly.includes(c)), "put right: take it out of KNOWN").toEqual([]);
  });
});
