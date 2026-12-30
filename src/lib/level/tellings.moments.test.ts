// Every staged moment of every level made from a telling, played from several places (./momentsTesting.ts):
// nobody is in anything solid, in another or in a door's way, everybody sits on their seat, and everybody
// gets to where they are sent. A new level needs nothing here.
import { describe, expect, it } from "vitest";
import type { Id, LevelModule } from "./contract";
import { playMoments } from "./momentsTesting";
import type { Passed } from "./playTesting";
import { levelSources, loadLevel } from "./registry";

/** What is known to go wrong, by level, as the check names it. Take a line out once it is put right: the check says so. */
const KNOWN: Readonly<Record<Id, readonly string[]>> = {
  mjp01006: [
    // Elli stands by the fire where one of the brothers was to stand, and he and she are in this one's way.
    "camp-reached-fire: elders-wife doesn't get to where it waits",
    // She stops in the doorway for as long as Elli stays in the smithy.
    "it-falls-to-dust: youngests-wife doesn't get to where it waits",
    // The five are in Elli's way, and she sits down from where they hold her.
    "round-the-bench: Elli sits down away from her seat",
  ],
  mjp01100: [
    // Elli stands in the recess of the shut door as she gives it, isn't asked to step out of there, and is in the way of whoever comes in.
    "he-is-lost-twig: witch isn't there yet to beckon",
    "he-is-lost-bone: witch isn't there yet to beckon",
    // From beside the oven the way to the peel is past him. The stand-in goes through him, since the two who take hold don't count for each other, and in play he would hold her back.
    "in-she-goes: boy is in Elli",
  ],
};

const WAYS = import.meta.glob<{ through: (level: LevelModule) => Passed[] }>("./tellings/*/through.ts");
const TELLINGS = levelSources().filter((s) => s.origin === "telling");

describe("the staged moments of the levels made from tellings", () => {
  it.each(TELLINGS.map(({ id }) => id))("%s", async (id) => {
    const loaded = await loadLevel(id);
    if (!loaded.ok) throw new Error(loaded.message);
    const { through } = await WAYS[`./tellings/${id}/through.ts`]!();
    const { faults, unplayed } = playMoments(loaded.module as LevelModule, through);
    const known = KNOWN[id] ?? [];
    expect(faults.filter((f) => !known.includes(f.key)).map((f) => `${f.key} (${f.worst})`)).toEqual([]);
    expect(unplayed, "moments that nothing was found to bring on").toEqual([]);
    expect(known.filter((key) => !faults.some((f) => f.key === key)), "put right: take it out of KNOWN").toEqual([]);
  }, 600_000);
});
