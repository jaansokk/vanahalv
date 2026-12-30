// How a book's text stands on the screen, as rules: which words turn together, in which lines, and how
// large, so that a whole book is there at once. The passages here are invented, but for those of the
// levels themselves, which are only measured.
import { describe, expect, it } from "vitest";
import { MODES, type ModeId } from "../language/modes";
import { QUOTES } from "../language/quotes";
import { PAGE_SHARE, TYPE, bookRoom, layoutBook, linesIn, roughly, unitsOf, wordsIn, type BookLayout, type Measure, type PassageText, type Unit } from "./bookLayout";
import type { LevelModule } from "./contract";
import { pagePhrases, quoteView } from "./passages";
import { pairPhrases, type Phrase } from "./reading";
import { levelSources, loadLevel } from "./registry";

/** Each letter as wide as the line's hundredth, so that lengths can be counted. */
const COUNTED: Measure = (text) => text.length;
const words = (letters: number, end = "") => `${"aaaa ".repeat(Math.ceil(letters / 5))}`.slice(0, letters - end.length).replace(/ $/, "a") + end;
const phrases = (...pairs: [string, string | null][]): Phrase[] => pairs.map(([original, reading]) => ({ original, reading }));
const text = (units: readonly Unit[], side: "original" | "reading") => units.map((u) => u[side]!.join("")).join("");
/** How many units each sentence is in, and of how many lines. */
const shape = (units: readonly Unit[]) => units.map((u) => u.original.length);

const DESK = bookRoom(1280, 800);
const PHONE = bookRoom(667, 375);

const passage = (id: string, original: string, reading: string | null): PassageText => ({ passage: id, phrases: pairPhrases(original, reading) });
const SENTENCE = "Üks tüdruk läks üle lumise välja ja leidis hangest vana raamatu, ja selles oli kirjas, kes seda enne teda oli lugenud.";
const READING = "A girl went over a snowy field and found an old book in a drift, and in it was written who had read it before her.";
const long = (n: number) => Array.from({ length: n }, (_, i) => passage(`p${i}`, SENTENCE, READING));

/** How much of the screen's height the fullest page takes, in pixels. */
const high = (l: BookLayout) => Math.max(...l.leaves.map(({ units }) => (units.flat().reduce((n, u) => n + u.original.length, 0) * l.lead + (units.length - 1) * l.gap) * l.size));

describe("what turns together", () => {
  it("is a phrase by itself where it fills its line", () => {
    const units = unitsOf(phrases([`${words(80, ",")} `, `${words(60, ",")} `], [words(70, "."), words(90, ".")]), 100, COUNTED);
    expect(shape(units)).toEqual([1, 1]);
  });

  it("is a phrase too short for a line with its neighbour, up to the whole sentence, and never past it", () => {
    const short: [string, string] = [`${words(12, ",")} `, `${words(9, ",")} `];
    expect(shape(unitsOf(phrases(short, [words(70, "."), words(70, ".")]), 100, COUNTED))).toEqual([1]);
    // Where a short phrase would share a line with the end of the sentence before it, it doesn't.
    const two = unitsOf(phrases([`${words(20, ".")} `, `${words(20, ".")} `], [words(20, "."), words(20, ".")]), 100, COUNTED);
    expect(shape(two)).toEqual([1, 1]);
    // Short in one language only is short.
    expect(shape(unitsOf(phrases([`${words(60, ",")} `, `${words(10, ",")} `], [words(30, "."), words(70, ".")]), 100, COUNTED))).toEqual([1]);
  });

  it("has as many lines in both languages, none longer than there is room for", () => {
    const units = unitsOf(phrases([words(90, "."), words(230, ".")]), 100, COUNTED);
    expect(units).toHaveLength(1);
    expect(units[0]!.original).toHaveLength(3);
    expect(units[0]!.reading).toHaveLength(3);
    for (const line of [...units[0]!.original, ...units[0]!.reading!]) expect(line.trim().length).toBeLessThanOrEqual(100);
    expect(linesIn(units)).toBe(3);
  });

  it("loses nothing of either text, every space and line break in it", () => {
    const original = " Üks lause. Teine, mis jätkub: siin,  ja lõpeb!\n„Kes seda loeb,“ seisis seal, „ärgu rutaku.“ Lõpp";
    const reading = "One sentence. Another, that goes on: here,  and ends!\n“Whoever reads this,” it said, “should not hurry.” The end";
    for (const line of [12, 20, 36]) {
      const units = unitsOf(pairPhrases(original, reading), line);
      expect(text(units, "original")).toBe(original);
      expect(text(units, "reading")).toBe(reading);
      for (const u of units) expect(u.original).toHaveLength(u.reading!.length);
    }
  });

  it("keeps a verse's lines, and breaks a line where a clause ends rather than within one", () => {
    expect(unitsOf(pairPhrases("Üks rida,\nteine rida,\nkolmas.", null), 36).map((u) => u.original)).toEqual([["Üks rida,\n"], ["teine rida,\n"], ["kolmas."]]);
    const [unit] = unitsOf([{ original: `${words(48, ",")} ${words(60, ".")}`, reading: null }], 100, COUNTED);
    expect(unit!.original[0]!.trim()).toBe(words(48, ","));
  });

  it("sets a word wider than the line by itself", () => {
    const units = unitsOf([{ original: `aa ${"b".repeat(150)} cc.`, reading: null }], 100, COUNTED);
    expect(text(units, "original")).toBe(`aa ${"b".repeat(150)} cc.`);
  });
});

describe("a book on the screen", () => {
  it("is whole on one page in the top two thirds, as large as fits, and no larger than is comfortable", () => {
    const short = layoutBook(long(1), DESK);
    expect(short.leaves).toHaveLength(1);
    expect(short.size).toBe(DESK.most);
    const more = layoutBook(long(8), DESK);
    expect(more.leaves).toHaveLength(1);
    expect(more.size).toBeLessThan(short.size);
    expect(DESK.top + high(more)).toBeLessThanOrEqual(800 * PAGE_SHARE);
  });

  it("goes on to a further page only where the letters would be too small, between two passages, evenly", () => {
    const all = long(9);
    const phone = layoutBook(all, PHONE);
    expect(phone.leaves.length).toBeGreaterThan(1);
    expect(phone.leaves.flatMap((l) => l.passages)).toEqual(all.map((p) => p.passage));
    expect(phone.size).toBeGreaterThanOrEqual(TYPE.least);
    const counts = phone.leaves.map((l) => l.passages.length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    expect(high(phone)).toBeLessThanOrEqual(PHONE.height);
  });

  it("stands its lines closer before it goes on to a further page", () => {
    // Eleven lines of a verse, which stand too high on a phone unless they are close.
    const verse = [passage("verse", Array.from({ length: 11 }, () => "Üks rida.").join("\n"), null), passage("after", "Lõpp.", null)];
    const tight = layoutBook(verse, PHONE);
    expect(tight.leaves).toHaveLength(1);
    expect(tight).toMatchObject({ size: TYPE.least, ...TYPE.close });
    expect(high(tight)).toBeLessThanOrEqual(PHONE.height);
  });

  it("has the same words on any screen and with or without lines that turn, and others in another language", () => {
    const alone = (words: string) => Array.from({ length: 8 }, (_, i) => passage(`p${i}`, words, null));
    const both = wordsIn(layoutBook(long(8), DESK));
    expect(both).toBe(SENTENCE.repeat(8));
    expect(wordsIn(layoutBook(long(8), bookRoom(320, 400)))).toBe(both);
    expect(wordsIn(layoutBook(alone(SENTENCE), PHONE))).toBe(both);
    expect(wordsIn(layoutBook(alone(READING), DESK))).toBe(READING.repeat(8));
  });

  it("has nothing of nothing", () => {
    expect(layoutBook([], DESK).leaves).toEqual([]);
    expect(wordsIn(layoutBook([], DESK))).toBe("");
  });
});

describe("the levels' books", () => {
  it("are each whole on one page, on a computer and on a phone held sideways, in every language, together and alone", async () => {
    for (const source of levelSources()) {
      const loaded = await loadLevel(source.id);
      const module = loaded.ok ? (loaded.module as LevelModule) : { books: [], passages: [] };
      for (const book of module.books ?? []) {
        for (const mode of Object.keys(MODES) as ModeId[]) {
          for (const quotes of QUOTES) {
            const passages = book.passages.map((id) => quoteView(module.passages!.find((p) => p.id === id)!, mode, quotes)).map((v) => ({ passage: v.id, phrases: pagePhrases(v) }));
            for (const room of [DESK, PHONE]) expect([source.id, book.object, mode, quotes, layoutBook(passages, room, roughly).leaves.length]).toEqual([source.id, book.object, mode, quotes, 1]);
          }
        }
      }
    }
  }, 30_000);
});
