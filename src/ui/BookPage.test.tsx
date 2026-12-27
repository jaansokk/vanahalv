// The page of a book Elli reads, as React renders it: every word in its place from the start, those
// not yet up waiting, the original as written beside them, who made the reading and where it comes
// from, and the page whole for a screen reader. Every passage here is invented.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PassageDef } from "../lib/level/contract";
import { pageText, passageView } from "../lib/level/passages";
import { planPage, type ReadingShown } from "../lib/level/reading";
import { SETO_TAG, type ModeId } from "../lib/language/modes";
import { BookPage, createWordsUp } from "./BookPage";
import { thickness } from "./smoke";

// Esc is the browser's, and there is none here.
vi.mock("./overlay", () => ({ useOverlay: () => {} }));

const PASSAGE: PassageDef = {
  id: "a-page",
  original: "Välja mõeldud  algtekst, t́ ja „jutumärgid“.",
  readings: { en: { text: "Invented words, with two  spaces and an end.", by: "model", review: { status: "unreviewed" } } },
  ref: "INVENTED 1, no archive",
  credit: "Invented for tests",
  permission: "text",
  invented: true,
};
const SHOWN: ReadingShown = { book: "a-book", passage: "a-page", page: 1, pages: 2, phase: "reading", inHands: true, hurried: false, full: false };

function page({ shown = {}, up = 0, mode = "en", passage = PASSAGE }: { shown?: Partial<ReadingShown> | null; up?: number; mode?: ModeId; passage?: PassageDef } = {}): string {
  const view = passageView(passage, mode);
  const words = createWordsUp();
  words.set(up);
  return renderToStaticMarkup(<BookPage shown={shown && { ...SHOWN, ...shown }} words={words} view={view} plan={planPage(pageText(view)?.text ?? "")} mode={mode} paused={false} onClose={() => {}} />);
}
const unescape = (html: string) => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
/** The text inside the first element with `cls`, up to `end`. */
const inside = (html: string, cls: string, end: string) => unescape(new RegExp(`class="[^"]*\\b${cls}\\b[^"]*"[^>]*>(.*?)${end}`, "s").exec(html)![1]!.replace(/<[^>]+>/g, ""));
const states = (html: string) => [...html.matchAll(/data-up="(\w+)"/g)].map((m) => m[1]);

describe("a book's page", () => {
  it("says in words, on the page and to a screen reader, that a reading isn't in the player's language yet", () => {
    const html = page({ mode: "et" });
    expect(inside(html, "book-foot", "</footer>")).toContain("Veel tõlkimata");
    expect(inside(html, "book-heard", "</p>")).toBe(`${PASSAGE.readings!.en!.text} (Veel tõlkimata)`);
    expect(html).toMatch(/class="unseen book-heard"[^>]*><span lang="en">/);
    expect(page()).not.toMatch(/Not yet translated/);
  });

  it("lays every word out from the start, and shows those that have come up", () => {
    const html = page({ up: 2 });
    expect(inside(html, "book-words", "</p>")).toBe(PASSAGE.readings!.en!.text);
    expect(states(html)).toEqual(["smoke", "smoke", ...states(page()).slice(2)]);
    expect(states(page()).every((s) => s === "no")).toBe(true);
  });

  it("brings the rest up without smoke once the player asks", () => {
    const html = states(page({ up: 1, shown: { hurried: true, full: true } }));
    expect(html[0]).toBe("smoke");
    expect(html.slice(1).every((s) => s === "once")).toBe(true);
  });

  it("shows the original beside the reading, byte for byte, with its language", () => {
    const html = page();
    expect(inside(html, "book-original", "</p>")).toBe(PASSAGE.original);
    expect(html).toContain(`class="book-original" lang="${SETO_TAG}"`);
    expect(html).toMatch(/class="book-words" lang="en"/);
  });

  it("says who made the reading and its review, the source, the credit, that it is invented, and the page", () => {
    const foot = inside(page(), "book-foot", "</footer>");
    for (const said of ["Invented placeholder", "A model's reading.", "Not yet reviewed.", "INVENTED 1, no archive", "Invented for tests", "Page 1 of 2"]) expect(foot).toContain(said);
    expect(inside(page({ shown: { pages: 1 } }), "book-foot", "</footer>")).not.toContain("Page 1");
    expect(inside(page({ mode: "et" }), "book-foot", "</footer>")).toContain("Leht 1/2");
  });

  it("comes up as the original alone where there is no reading", () => {
    const { readings: _, ...bare } = PASSAGE;
    const html = page({ passage: bare });
    expect(inside(html, "book-words", "</p>")).toBe(PASSAGE.original);
    expect(html).not.toContain("book-original");
  });

  it("is heard whole by a screen reader as it is turned to, and not word by word", () => {
    const html = page({ up: 1 });
    expect(html).toMatch(/<p class="unseen book-heard" role="status" aria-live="polite"><span lang="en">/);
    expect(inside(html, "book-heard", "</p>")).toBe(PASSAGE.readings!.en!.text);
    expect(html).toMatch(/class="book-words"[^>]*aria-hidden="true"/);
    // The live region is there before and after, so its change is heard, and is silent until she reads.
    expect(inside(page({ shown: null }), "book-heard", "</p>")).toBe("");
    expect(inside(page({ shown: { phase: "opening" } }), "book-heard", "</p>")).toBe("");
    expect(page({ shown: null })).not.toContain("book-page");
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
