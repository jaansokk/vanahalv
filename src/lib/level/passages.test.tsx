// A level's passages: which a playthrough has experienced, which the save already holds, and what
// each shows in each language mode, with the original passed through byte for byte.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SETO_TAG } from "../language/modes";
import { Passage } from "../../ui/Passage";
import type { LevelModule, LevelState, PassageDef, Place } from "./contract";
import yard from "./fixtures/practice-yard.level";
import readingYard from "./fixtures/reading-yard.level";
import { booksTurn, experienced, newlyExperienced, pageHeard, pagePhrases, passageView, quoteView, showing, staysFor, STAYS, type PassageView } from "./passages";
import { failAttempt, interact, reach, restoreSave, snapshot, startLevel } from "./state";
import { validateLevel } from "./validate";

function start(module: LevelModule = yard): LevelState {
  const started = startLevel(module, {});
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const DOG: Place = { location: "yard", x: -1.5, z: 4.4 };
const ids = (ps: PassageDef[]) => ps.map((p) => p.id);
const passage = (id: string) => yard.passages!.find((p) => p.id === id)!;

/** The text React renders, with the five entities it writes turned back into characters. */
const unescape = (html: string) => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
/** The card's text as a reader meets it, without the markup. */
const textOf = (html: string) => unescape(html.replace(/<[^>]+>/g, ""));

describe("experienced passages", () => {
  it("follow from what the state records: work solved, a failure kept, an ending", () => {
    let s = start();
    expect(experienced(yard, s)).toEqual([]);
    const greeted = interact(yard, s, "greet-dog", DOG).state;
    expect(ids(newlyExperienced(yard, s, greeted))).toEqual(["greeting"]);
    // Saved at a checkpoint, as a level saves after a step that matters.
    s = reach(yard, greeted, "lane-start").state;
    const failed = failAttempt(s, "ditch", "ditch-fail").state;
    expect(ids(newlyExperienced(yard, s, failed))).toEqual(["ditch-slip"]);
    // A second failure in the same place adds nothing new.
    expect(newlyExperienced(yard, failed, failAttempt(failed, "ditch", "ditch-fail").state)).toEqual([]);
    expect(ids(experienced(yard, failed))).toEqual(["greeting", "ditch-slip"]);
    const ending: LevelModule = { ...yard, passages: [{ id: "at-the-end", after: { ending: "bell-hung" }, ref: "INVENTED", credit: "Invented for tests", permission: "reference", invented: true }] };
    expect(experienced(ending, { ...s, world: { ...s.world, ending: "bell-hung" } }).map((p) => p.id)).toEqual(["at-the-end"]);
  });

  it("stay listed when a failure restores a checkpoint from before the action, and don't come again when it is redone", () => {
    const greeted = interact(yard, start(), "greet-dog", DOG).state;
    expect(greeted.kept.passages).toEqual(["greeting"]);
    const failed = failAttempt(greeted, "ditch", "ditch-fail").state;
    // The world goes back, and what the player has seen stays.
    expect(failed.world.solved).toEqual([]);
    expect(ids(experienced(yard, failed))).toEqual(["greeting", "ditch-slip"]);
    const again = interact(yard, failed, "greet-dog", DOG).state;
    expect(newlyExperienced(yard, failed, again)).toEqual([]);
    expect(again.kept.passages).toEqual(["greeting", "ditch-slip"]);
  });

  it("keep one a failure enacts, so a later revision that moves its trigger still lists it", () => {
    const failed = failAttempt(start(), "ditch", "ditch-fail", { module: yard }).state;
    expect(failed.kept.passages).toEqual(["ditch-slip"]);
    // Revision 2 restores revision 1's saves, and the passage now follows other work.
    const moved: LevelModule = { ...yard, revision: 2, restores: [{ from: 1 }], passages: yard.passages!.map((p) => (p.id === "ditch-slip" ? { ...p, after: { solved: "vanes" } } : p)) };
    const restored = restoreSave(moved, JSON.parse(JSON.stringify(snapshot(failed))));
    if (!restored.ok) throw new Error(restored.message);
    expect(ids(experienced(moved, restored.state))).toEqual(["ditch-slip"]);
  });

  it("start again with a new playthrough", () => {
    const greeted = interact(yard, start(), "greet-dog", DOG).state;
    expect(ids(experienced(yard, greeted))).toEqual(["greeting"]);
    expect(experienced(yard, start())).toEqual([]);
  });

  it("come back with a save, seen ones in its kept part", () => {
    let s = reach(yard, interact(yard, start(), "greet-dog", DOG).state, "lane-start").state;
    s = failAttempt(s, "ditch", "ditch-fail").state;
    const save = snapshot(s);
    // The passages seen are kept with the failed attempts, and the save holds no language.
    expect(Object.keys(save).sort()).toEqual(["checkpoint", "format", "kept", "level", "revision", "variation", "world"]);
    expect(save.kept.passages).toEqual(["greeting"]);
    expect(JSON.stringify(save)).not.toMatch(/"(en|et|seto|language|lang)"/);
    const restored = restoreSave(yard, JSON.parse(JSON.stringify(save)));
    if (!restored.ok) throw new Error(restored.message);
    expect(ids(experienced(yard, restored.state))).toEqual(["greeting", "ditch-slip"]);
  });
});

describe("passageView", () => {
  it("shows the original exactly, with the reading in the player's language", () => {
    const p = passage("greeting");
    const en = passageView(p, "en");
    expect(en.original).toEqual({ text: p.original, lang: SETO_TAG });
    expect(en.reading).toMatchObject({ text: p.readings!.en!.text, lang: "en", fallback: false, by: "model", review: { status: "unreviewed" } });
    const et = passageView(p, "et");
    expect(et.original!.text).toBe(p.original);
    expect(et.reading).toMatchObject({ text: p.readings!.et!.text, lang: "et", fallback: false });
    expect(et.invented).toBe(true);
  });

  it("shows the English reading, marked, where the player's language has none", () => {
    expect(passageView(passage("vanes-turned"), "et")).toMatchObject({ reading: { lang: "en", fallback: true }, noReading: false });
    const bare: PassageDef = { ...passage("vanes-turned"), readings: {} };
    expect(passageView(bare, "et")).toMatchObject({ reading: null, noReading: true });
  });

  it("shows the original alone in entirely Seto", () => {
    expect(passageView(passage("greeting"), "seto")).toMatchObject({ original: { text: passage("greeting").original }, reading: null, noReading: false });
  });

  it("shows only what can be said of a passage whose permission covers the reference", () => {
    for (const mode of ["en", "et", "seto"] as const) {
      expect(passageView(passage("ditch-slip"), mode)).toEqual({
        id: "ditch-slip",
        original: null,
        reading: null,
        noReading: false,
        ref: "INVENTED 3, no archive",
        credit: "Invented for tests",
        permission: "reference",
        invented: true,
      });
    }
  });
});

describe("quoteView", () => {
  const greeting = passage("greeting");

  it("shows both languages as the menu does, the original alone or the reading alone", () => {
    for (const mode of ["en", "et"] as const) {
      const whole = passageView(greeting, mode);
      expect(quoteView(greeting, mode, "both")).toEqual(whole);
      expect(quoteView(greeting, mode, "seto")).toEqual({ ...whole, reading: null });
      expect(quoteView(greeting, mode, "reading")).toEqual({ ...whole, original: null });
    }
  });

  it("has an English reading, marked, stand in for a missing one, and the original for no reading at all", () => {
    expect(quoteView(passage("vanes-turned"), "et", "reading")).toMatchObject({ original: null, reading: { lang: "en", fallback: true } });
    const bare: PassageDef = { ...greeting, readings: {} };
    expect(quoteView(bare, "et", "reading")).toMatchObject({ original: { text: greeting.original }, reading: null, noReading: true });
    // Whoever wants the original alone misses no reading.
    expect(quoteView(bare, "et", "seto")).toMatchObject({ original: { text: greeting.original }, reading: null, noReading: false });
  });

  it("shows no more of a passage that may not show its text, and the original in entirely Seto", () => {
    for (const quotes of ["both", "seto", "reading"] as const) {
      expect(quoteView(passage("ditch-slip"), "en", quotes)).toEqual(passageView(passage("ditch-slip"), "en"));
      expect(quoteView(greeting, "seto", quotes)).toMatchObject({ original: { text: greeting.original }, reading: null, noReading: false });
    }
  });

  it("gives a book the phrases of what it shows, which turn only with both languages there", () => {
    const cut: PassageDef = { ...greeting, original: "Üks, teine.", readings: { en: { ...greeting.readings!.en!, text: "One and another, or so. The end.", phrases: ["One ", "and another, or so. The end."] } } };
    expect(pagePhrases(quoteView(cut, "en", "both"))).toEqual([
      { original: "Üks, ", reading: "One " },
      { original: "teine.", reading: "and another, or so. The end." },
    ]);
    expect(pagePhrases(quoteView(cut, "en", "seto"))).toEqual([
      { original: "Üks, ", reading: null },
      { original: "teine.", reading: null },
    ]);
    // At its own commas and ends, not where the level cuts it to match the original.
    expect(pagePhrases(quoteView(cut, "en", "reading"))).toEqual([
      { original: "One and another, ", reading: null },
      { original: "or so. ", reading: null },
      { original: "The end.", reading: null },
    ]);
    expect(pagePhrases(quoteView(passage("ditch-slip"), "en", "reading"))).toEqual([]);
  });

  it("has lines that turn only in a level whose books show both languages", () => {
    expect((["en", "et"] as const).map((mode) => booksTurn(readingYard, mode, "both"))).toEqual([true, true]);
    for (const quotes of ["seto", "reading"] as const) expect(booksTurn(readingYard, "en", quotes)).toBe(false);
    // Entirely Seto shows no reading, whatever the player chose before.
    for (const quotes of ["both", "seto", "reading"] as const) expect(booksTurn(readingYard, "seto", quotes)).toBe(false);
    // Passages with readings, but no book.
    expect(yard.books ?? []).toEqual([]);
    expect(booksTurn(yard, "en", "both")).toBe(false);
    const bare = { ...readingYard, passages: readingYard.passages!.map((p) => ({ ...p, readings: {} })) };
    expect(booksTurn(bare, "en", "both")).toBe(false);
  });

  it("has a screen reader hear what is on the page", () => {
    expect(pageHeard(quoteView(greeting, "en", "seto"))).toEqual({ text: greeting.original, lang: SETO_TAG, fallback: false });
    expect(pageHeard(quoteView(greeting, "en", "reading"))).toMatchObject({ text: greeting.readings!.en!.text, lang: "en" });
  });
});

describe("the passages on screen", () => {
  it("are the ones a step enacted, every one of them, in the level's order", () => {
    // Two passages on one action, as a last step might both solve work and reach an ending.
    const both: LevelModule = { ...yard, passages: [passage("greeting"), { ...passage("vanes-turned"), id: "greeting-too", after: { solved: "greet-dog" } }] };
    const s = start(both);
    const greeted = interact(both, s, "greet-dog", DOG).state;
    expect(showing(both, [], greeted, newlyExperienced(both, s, greeted))).toEqual(["greeting", "greeting-too"]);
  });

  it("stay through the next steps, with what those enact after them", () => {
    const s = start();
    const greeted = interact(yard, s, "greet-dog", DOG).state;
    const shown = showing(yard, [], greeted, newlyExperienced(yard, s, greeted));
    const saved = reach(yard, greeted, "lane-start").state;
    expect(showing(yard, shown, saved, newlyExperienced(yard, greeted, saved))).toEqual(["greeting"]);
    const failed = failAttempt(saved, "ditch", "ditch-fail").state;
    expect(showing(yard, shown, failed, newlyExperienced(yard, saved, failed))).toEqual(["greeting", "ditch-slip"]);
  });

  it("stay where a moment has spoken them before its outcome has enacted them", () => {
    const s = start();
    expect(showing(yard, ["greeting"], s, [])).toEqual([]);
    expect(showing(yard, ["greeting"], s, [], ["greeting"])).toEqual(["greeting"]);
  });

  it("stay on the screen when a failure restores a checkpoint from before them", () => {
    // A failure with no passage of its own, so nothing new takes the passage's place.
    const quiet: LevelModule = { ...yard, passages: [passage("greeting")] };
    const s = start(quiet);
    const greeted = interact(quiet, s, "greet-dog", DOG).state;
    const shown = showing(quiet, [], greeted, newlyExperienced(quiet, s, greeted));
    expect(shown).toEqual(["greeting"]);
    const failed = failAttempt(greeted, "ditch", "ditch-fail").state;
    expect(showing(quiet, shown, failed, newlyExperienced(quiet, greeted, failed))).toEqual(["greeting"]);
    // A new playthrough has seen none, so the screen lets them go.
    expect(showing(quiet, shown, start(quiet), [])).toEqual([]);
  });
});

describe("how long a passage stays by itself", () => {
  const view = (letters: number) => ({ original: { text: "a".repeat(letters), lang: "vro" }, reading: null }) as unknown as PassageView;
  it("is about as long as its words take to read, and never too short to notice or long enough to be in the way", () => {
    expect(staysFor(view(10))).toBe(STAYS.least);
    expect(staysFor(view(160))).toBeCloseTo(3000 + 160 * 48);
    expect(staysFor(view(900))).toBe(STAYS.most);
  });

  it("is longer by what the level gives it, whatever its length", () => {
    for (const letters of [10, 160, 900]) expect(staysFor(view(letters), 2)).toBeCloseTo(staysFor(view(letters)) + 2000);
  });
});

describe("the original's spelling", () => {
  // Decomposed marks that NFC would compose, spaces and line endings that trimming or collapsing
  // would lose, and marks a typographic tidy-up would replace.
  const ARCHIVAL = " INVENTED: õ ä t́ ń ’ ' ´ ʼ q y  Õ Š Ž\r\nsecond line\t end \n";
  const module: LevelModule = {
    ...yard,
    passages: [
      {
        id: "spelling",
        after: { solved: "greet-dog" },
        original: ARCHIVAL,
        readings: { en: { text: " a reading , as written ", by: "person", review: { status: "reviewed", by: "Invented Reviewer", on: "2026-12-21" } } },
        ref: "INVENTED",
        credit: "Invented for tests",
        permission: "text",
        invented: true,
      },
    ],
  };

  it("survives validation, the view and the rendered card byte for byte", () => {
    expect(validateLevel(module, { file: "practice-yard" }).ok).toBe(true);
    expect(ARCHIVAL.normalize("NFC")).not.toBe(ARCHIVAL);
    const view = passageView(module.passages![0]!, "en");
    expect(view.original!.text).toBe(ARCHIVAL);
    expect(view.reading!.text).toBe(" a reading , as written ");
    const html = renderToStaticMarkup(<Passage view={view} mode="en" />);
    const original = /<p class="passage-original" lang="et-x-seto">([\s\S]*?)<\/p>/.exec(html);
    expect(Buffer.from(unescape(original![1]!), "utf8").equals(Buffer.from(ARCHIVAL, "utf8"))).toBe(true);
    expect(textOf(html)).toContain("A translator's reading. Reviewed by Invented Reviewer, 2026-12-21.");
  });

  it("holds a word together where a browser could break the line before its acute, and changes nothing in it", () => {
    const text = "ol´l´ üts, ma´ panõ ´";
    const html = renderToStaticMarkup(<Passage view={passageView({ ...module.passages![0]!, original: text }, "en")} mode="en" />);
    expect([...html.matchAll(/<span class="whole-word">([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(["ol´l´", "ma´"]);
    expect(textOf(html)).toContain(text);
  });

  it("is the same in every mode that shows it", () => {
    for (const mode of ["en", "et", "seto"] as const) {
      const html = renderToStaticMarkup(<Passage view={passageView(module.passages![0]!, mode)} mode={mode} />);
      expect(unescape(html)).toContain(ARCHIVAL);
    }
  });
});

describe("the passage card", () => {
  it("labels an invented placeholder, says who made the reading, and gives the source and credit", () => {
    const html = unescape(renderToStaticMarkup(<Passage view={passageView(passage("greeting"), "et")} mode="et" />));
    expect(html).toContain("Välja mõeldud asendustekst, mitte ühestki muinasjutust.");
    expect(textOf(html)).toContain("Tõlkis tehisaru. Keegi pole seda veel üle vaadanud.");
    expect(html).toContain("INVENTED 1, no archive");
    expect(html).toContain("Invented for tests");
  });

  it("still says a reading is a model's once a person has reviewed it", () => {
    const greeting = passage("greeting");
    const reviewed: PassageDef = { ...greeting, readings: { en: { ...greeting.readings!.en!, review: { status: "reviewed", by: "Invented Reviewer", on: "2026-12-21" } } } };
    const html = renderToStaticMarkup(<Passage view={passageView(reviewed, "en")} mode="en" />);
    expect(textOf(html)).toContain("Translated by an AI model. Reviewed by Invented Reviewer, 2026-12-21.");
    expect(textOf(renderToStaticMarkup(<Passage view={passageView(greeting, "en")} mode="en" />))).toContain("Translated by an AI model. Nobody has checked it yet.");
  });

  it("marks an English reading shown for a missing Estonian one", () => {
    const html = renderToStaticMarkup(<Passage view={passageView(passage("vanes-turned"), "et")} mode="et" />);
    expect(html).toMatch(/<span class="fallback" lang="en" title="Veel tõlkimata">Invented placeholder reading, in English only[^<]*<span class="fallback-mark" aria-hidden="true">EN<\/span>/);
  });

  it("gives a usable account of a passage it can't show: why, its source and its credit", () => {
    const html = unescape(renderToStaticMarkup(<Passage view={passageView(passage("ditch-slip"), "en")} mode="en" />));
    expect(html).not.toContain("passage-original");
    expect(html).toContain("The text of this passage isn't shown here: its permission covers the reference only.");
    expect(html).toContain("INVENTED 3, no archive");
    expect(html).toContain("Invented for tests");
  });
});
