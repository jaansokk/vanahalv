// Every staged moment of every level made from a telling, played from several places (./momentsTesting.ts):
// nobody is in anything solid, in another or in a door's way, everybody sits on their seat, and everybody
// gets to where they are sent, and what waits for them there comes with Elli on that very spot too. A new
// level needs nothing here.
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
  mjp01007: [
    // Two centimetres, as they part with her between them.
    "confidence: afterwards poor is in rich",
    // To be put right. She stands on the very spot, he stops short of it, in the first as far off as the step outside, and nothing tells her that she is in his way. It goes on only once she has gone about a metre from there.
    "he-comes-to-the-table: waits for as long as Elli stands where rich is to",
    "he-lets-it-down: waits for as long as Elli stands where poor is to",
    "home-with-the-fire: waits for as long as Elli stands where poor is to",
    "kinsman-sits: waits for as long as Elli stands where kinsman is to",
    "kinswoman-sits: waits for as long as Elli stands where kinswoman is to",
    "out-through-the-rail: waits for as long as Elli stands where rich is to",
  ],
  mjp01100: [
    // To be put right, as those of mjp01007.
    "the-boy-eats-the-house: waits for as long as Elli stands where boy is to",
    "he-comes-with-the-gold: waits for as long as Elli stands where boy is to",
    // From between the boy and the oven, where only the stand-in gets to: in play he keeps her from it, and where he stops her nothing is offered.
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
