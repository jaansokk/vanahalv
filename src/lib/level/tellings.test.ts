// What a level made from a telling must carry (see ./README.md, Levels made from tellings): passages
// the archive can find again, credited and permitted, with every reading saying who made it and whether
// a person has checked it. There may be no such level yet, so the rule is tried on invented ones first.
// And each is played through by its rules, with the names its functions use checked on the way.
import { describe, expect, it } from "vitest";
import type { LevelModule, PassageDef } from "./contract";
import { slipsIn } from "./namesTesting";
import type { Passed } from "./playTesting";
import { levelSources, loadLevel } from "./registry";
import { validateLevel } from "./validate";

/** What keeps a telling's `passages` from being shown to everyone, one line for each. */
function tellingProblems(passages: readonly PassageDef[] = []): string[] {
  const problems: string[] = [];
  for (const p of passages) {
    const wrong = (what: string) => problems.push(`${p.id}: ${what}`);
    if (p.invented) wrong("is marked as invented");
    if (typeof p.ref !== "string" || !/\d/.test(p.ref) || /invented|no archive|unknown|todo/i.test(p.ref)) wrong("names no place in an archive");
    if (typeof p.credit !== "string" || p.credit.trim() === "") wrong("credits no one");
    if (p.permission !== "text") wrong("may not show its text");
    if (!p.original) wrong("lacks its original");
    for (const [lang, r] of Object.entries(p.readings ?? {})) {
      if (r.by !== "person" && r.by !== "model") wrong(`doesn't say who made its reading in ${lang}`);
      if (r.review?.status !== "unreviewed" && r.review?.status !== "reviewed") wrong(`doesn't say whether its reading in ${lang} is reviewed`);
    }
  }
  return problems;
}

const PASSAGE: PassageDef = {
  id: "first",
  original: "Välja mõeldud algtekst.",
  readings: {
    en: { text: "An invented reading.", by: "model", review: { status: "unreviewed" } },
    et: { text: "Välja mõeldud tõlge.", by: "person", review: { status: "reviewed", by: "Somebody", on: "2026-12-01" } },
  },
  ref: "XYZ 1, 2/3 (4)",
  credit: "An invented archive",
  permission: "text",
};

describe("what a telling's passages carry", () => {
  it("is a place in an archive, a credit, the permission, the original, and who made each reading", () => {
    expect(tellingProblems()).toEqual([]);
    expect(tellingProblems([PASSAGE])).toEqual([]);
    const { en } = PASSAGE.readings!;
    const broken: [Partial<PassageDef>, string][] = [
      [{ invented: true }, "first: is marked as invented"],
      [{ ref: "" }, "first: names no place in an archive"],
      [{ ref: "INVENTED 1, no archive" }, "first: names no place in an archive"],
      [{ credit: " " }, "first: credits no one"],
      [{ permission: "reference" }, "first: may not show its text"],
      [{ original: "" }, "first: lacks its original"],
      [{ readings: { en: { ...en!, by: undefined as never } } }, "first: doesn't say who made its reading in en"],
      [{ readings: { en: { ...en!, review: undefined as never } } }, "first: doesn't say whether its reading in en is reviewed"],
    ];
    for (const [change, problem] of broken) expect(tellingProblems([{ ...PASSAGE, ...change }])).toEqual([problem]);
  });
});

/** Each level's way through, from its folder. */
const WAYS = import.meta.glob<{ through: (level: LevelModule) => Passed[] }>("./tellings/*/through.ts");

describe("the levels made from tellings", () => {
  // One test for all of them, so that it stands with none.
  it("validate, and carry what they must", async () => {
    for (const { id } of levelSources().filter((s) => s.origin === "telling")) {
      const loaded = await loadLevel(id);
      if (!loaded.ok) throw new Error(loaded.message);
      expect(validateLevel(loaded.module, { file: id }).problems, id).toEqual([]);
      expect(tellingProblems((loaded.module as { passages?: PassageDef[] }).passages), id).toEqual([]);
    }
  }, 60_000);

  it("can be played through, using no name that they don't have", async () => {
    for (const { id } of levelSources().filter((s) => s.origin === "telling")) {
      const loaded = await loadLevel(id);
      if (!loaded.ok) throw new Error(loaded.message);
      const way = WAYS[`./tellings/${id}/through.ts`];
      if (!way) throw new Error(`"${id}" has no way through: write tellings/${id}/through.ts`);
      const { through } = await way();
      expect(slipsIn(loaded.module as LevelModule, through), id).toEqual([]);
    }
  }, 60_000);
});
