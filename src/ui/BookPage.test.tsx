// The page of a book Elli reads, as React renders it: the original's words in their places from the
// start, those not yet up waiting, each unit with its reading out of sight in the same lines, nothing
// else written there, and the page whole for a screen reader. Every passage here is invented.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PassageDef } from "../lib/level/contract";
import { bookRoom, layoutBook } from "../lib/level/bookLayout";
import { pagePhrases, quoteView } from "../lib/level/passages";
import { planPage, type ReadingShown } from "../lib/level/reading";
import { SETO_TAG, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import { BookPage, createWordsUp } from "./BookPage";
import { thickness } from "./smoke";

// Esc is the browser's, and there is none here.
vi.mock("./overlay", () => ({ useOverlay: () => {} }));

const PASSAGE: PassageDef = {
  id: "a-page",
  original: "Välja mõeldud  algtekst, rea pikkune, t́ ja „jutumärgid“, mille järel on lõpp.",
  readings: { en: { text: "Invented words of an original,  long enough for a line, and an end that goes on for a while.", by: "model", review: { status: "unreviewed" } } },
  ref: "INVENTED 1, no archive",
  credit: "Invented for tests",
  permission: "text",
  invented: true,
};
const SECOND: PassageDef = { ...PASSAGE, id: "another", original: "Veel üks. Ja viimane.", readings: { en: { ...PASSAGE.readings!.en!, text: "One more. And a last one." } } };
const SHOWN: ReadingShown = { book: "a-book", passages: ["a-page"], page: 1, pages: 1, phase: "reading", inHands: true, hurried: false, full: false };

const ROOM = bookRoom(1280, 800);
function page({ shown = {}, up = 0, mode = "en", quotes = "both", passages = [PASSAGE] }: { shown?: Partial<ReadingShown> | null; up?: number; mode?: ModeId; quotes?: QuotesId; passages?: PassageDef[] } = {}): string {
  const views = passages.map((p) => quoteView(p, mode, quotes));
  const layout = layoutBook(views.map((v) => ({ passage: v.id, phrases: pagePhrases(v) })), ROOM);
  const words = createWordsUp();
  words.set(up);
  const plan = planPage(layout.leaves[0]!.units.flat().flatMap((u) => u.original));
  return renderToStaticMarkup(<BookPage shown={shown && { ...SHOWN, passages: passages.map((p) => p.id), ...shown }} words={words} views={views} layout={layout} room={ROOM} plan={plan} mode={mode} paused={false} onClose={() => {}} />);
}
const unescape = (html: string) => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
/** The text inside the first element with `cls`, up to `end`. */
const inside = (html: string, cls: string, end: string) => unescape(new RegExp(`class="[^"]*\\b${cls}\\b[^"]*"[^>]*>(.*?)${end}`, "s").exec(html)![1]!.replace(/<[^>]+>/g, ""));
const states = (html: string) => [...html.matchAll(/data-up="(\w+)"/g)].map((m) => m[1]);

/** The text of each unit in one of its languages. */
const sides = (html: string, side: "original" | "reading") => [...html.matchAll(new RegExp(`class="book-side"[^>]*data-side="${side}"[^>]*>(.*?)(?=<span class="book-side"|</div>)`, "gs"))].map((m) => unescape(m[1]!.replace(/<[^>]+>/g, "")));
/** Each line of the first unit in one of its languages, as it stands on the page. */
const linesOn = (html: string, side: "original" | "reading") => new RegExp(`data-side="${side}"[^>]*>(.*?)(?=<span class="book-side"|</div>)`, "s").exec(html)![1]!.split('<span class="book-line">').slice(1).map((line) => unescape(line.replace(/<[^>]+>/g, "")).trim());
/** What is written on the page itself. */
const written = (html: string) => unescape(html.slice(html.indexOf("<section")).replace(/<[^>]+>/g, ""));

describe("a book's page", () => {
  it("lays the original's words out from the start, as written, and shows those that have come up", () => {
    const html = page({ up: 2 });
    expect(sides(html, "original").join("")).toBe(PASSAGE.original);
    const [first, before] = [states(html), states(page())];
    expect(first.slice(0, 2)).toEqual(["smoke", "smoke"]);
    expect(first.slice(2)).toEqual(before.slice(2));
    expect(before.every((s) => s === "no")).toBe(true);
    expect(html).toContain(`lang="${SETO_TAG}" data-side="original" data-shown="true"`);
  });

  it("holds each unit's reading in the same place, out of sight, in as many lines", () => {
    const html = page({ up: 99, shown: { full: true } });
    expect(sides(html, "original")).toEqual([PASSAGE.original]);
    expect(sides(html, "reading")).toEqual([PASSAGE.readings!.en!.text]);
    expect(linesOn(html, "original")).toEqual(["Välja mõeldud  algtekst, rea pikkune,", "t́ ja „jutumärgid“, mille järel on lõpp."]);
    expect(linesOn(html, "reading")).toHaveLength(2);
    expect(html).toMatch(/lang="en" data-side="reading" data-shown="false"/);
    expect(html).not.toContain('data-shown="true" aria-hidden="true"><span class="book-line"><span class="book-chunk" data-up="no"');
  });

  it("has a keyboard come to each unit, which says its reading", () => {
    const html = page({ up: 99, shown: { full: true }, passages: [PASSAGE, SECOND] });
    expect([...html.matchAll(/role="note" tabindex="0" aria-label="([^"]*)" lang="en"/g)].map((m) => m[1])).toEqual([PASSAGE.readings!.en!.text.replace("  ", " "), "One more.", "And a last one."]);
  });

  it("holds all the book's passages, each a little apart from the one before it", () => {
    const html = page({ passages: [PASSAGE, SECOND] });
    expect(sides(html, "original").join("")).toBe(PASSAGE.original! + SECOND.original!);
    expect([...html.matchAll(/data-apart="(\w+)"/g)].map((m) => m[1])).toEqual(["false", "true", "false"]);
  });

  it("writes nothing on the page but the passage", () => {
    for (const mode of ["en", "et"] as const) expect(written(page({ mode, up: 99, shown: { full: true } }))).toBe(PASSAGE.original! + PASSAGE.readings!.en!.text);
  });

  it("brings the rest up without smoke once the player asks", () => {
    const html = states(page({ up: 1, shown: { hurried: true, full: true } }));
    expect(html[0]).toBe("smoke");
    expect(html.filter((s) => s === "once").length).toBeGreaterThan(1);
  });

  it("comes up as the original alone, with nothing to turn, where there is no reading", () => {
    const { readings: _, ...bare } = PASSAGE;
    const html = page({ passages: [bare] });
    expect(written(html)).toBe(PASSAGE.original);
    expect(html).not.toMatch(/tabindex|data-side/);
  });

  it("comes up in one language, with nothing to turn, where the player reads it alone", () => {
    const up = { up: 99, shown: { full: true }, passages: [PASSAGE, SECOND] };
    const [seto, reading] = [page({ ...up, quotes: "seto" }), page({ ...up, quotes: "reading" })];
    expect(written(seto)).toBe(PASSAGE.original! + SECOND.original!);
    expect(written(reading)).toBe(PASSAGE.readings!.en!.text + SECOND.readings!.en!.text);
    for (const html of [seto, reading]) expect(html).not.toMatch(/tabindex|data-side|role="note"/);
    expect(seto).toContain(`<span class="book-side" lang="${SETO_TAG}">`);
    expect(reading).toContain('<span class="book-side" lang="en">');
    expect(reading).not.toContain(SETO_TAG);
    // A screen reader hears the language on the page.
    expect(inside(seto, "book-heard", "</p>")).toBe(`${PASSAGE.original} ${SECOND.original}`);
    expect(inside(reading, "book-heard", "</p>")).toBe(`${PASSAGE.readings!.en!.text} ${SECOND.readings!.en!.text}`);
  });

  it("keeps a verse's lines", () => {
    const { readings: _, ...bare } = PASSAGE;
    expect(page({ passages: [{ ...bare, original: "Üks rida,\nteine rida,\nkolmas." }] }).match(/class="book-line"/g)).toHaveLength(3);
  });

  it("is heard whole by a screen reader as it is turned to, in the player's language or marked, and not word by word", () => {
    const html = page({ up: 1 });
    expect(html).toMatch(/<p class="unseen book-heard" role="status" aria-live="polite"><span><span lang="en">/);
    expect(inside(html, "book-heard", "</p>")).toBe(PASSAGE.readings!.en!.text);
    expect(inside(page({ mode: "et" }), "book-heard", "</p>")).toBe(`${PASSAGE.readings!.en!.text} (Veel tõlkimata)`);
    expect(inside(page({ passages: [PASSAGE, SECOND] }), "book-heard", "</p>")).toBe(`${PASSAGE.readings!.en!.text} One more. And a last one.`);
    // The live region is there before and after, so its change is heard, and is silent until she reads.
    expect(inside(page({ shown: null }), "book-heard", "</p>")).toBe("");
    expect(inside(page({ shown: { phase: "opening" } }), "book-heard", "</p>")).toBe("");
    expect(page({ shown: null })).not.toContain("book-page");
  });

  it("darkens from her reaching for the book until she shuts it", () => {
    const dark = (shown: Partial<ReadingShown> | null) => /class="book-shade" data-on="(\w+)"/.exec(page({ shown }))![1];
    expect([dark(null), dark({ phase: "taking" }), dark({ phase: "opening" }), dark({}), dark({ phase: "closing" }), dark({ phase: "putting" })]).toEqual(["false", "true", "true", "true", "false", "false"]);
  });
});

describe("the words' count", () => {
  it("is heard as it changes, and not otherwise", () => {
    const words = createWordsUp();
    let heard = 0;
    const stop = words.subscribe(() => heard++);
    words.set(1);
    words.set(1);
    words.set(2);
    stop();
    words.set(3);
    expect([heard, words.get()]).toEqual([2, 3]);
  });
});

describe("the smoke", () => {
  it("is the same each time, thins to nothing at its edges, and is there in the middle", () => {
    let most = 0;
    for (const seed of [3, 11, 27]) {
      for (let a = 0; a < 6.3; a += 0.3) expect(thickness(Math.cos(a), Math.sin(a), seed)).toBeCloseTo(0, 6);
      for (let x = -1; x <= 1; x += 0.1) {
        const t = thickness(x, 0.2, seed);
        expect(t).toBe(thickness(x, 0.2, seed));
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(1);
        most = Math.max(most, t);
      }
    }
    expect(most).toBeGreaterThan(0.4);
  });
});
