// The page of a book Elli reads, as React renders it: the original's words in their places from the
// start, those not yet up waiting, each phrase with its reading out of sight in the same place, nothing
// else written there, and the page whole for a screen reader. Every passage here is invented.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PassageDef } from "../lib/level/contract";
import { passageView } from "../lib/level/passages";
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
  return renderToStaticMarkup(<BookPage shown={shown && { ...SHOWN, ...shown }} words={words} view={view} plan={planPage(passage.original ?? "")} mode={mode} paused={false} onClose={() => {}} />);
}
const unescape = (html: string) => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
/** The text inside the first element with `cls`, up to `end`. */
const inside = (html: string, cls: string, end: string) => unescape(new RegExp(`class="[^"]*\\b${cls}\\b[^"]*"[^>]*>(.*?)${end}`, "s").exec(html)![1]!.replace(/<[^>]+>/g, ""));
const states = (html: string) => [...html.matchAll(/data-up="(\w+)"/g)].map((m) => m[1]);

/** The text of each phrase in one of its languages. */
const sides = (html: string, side: "original" | "reading") => [...html.matchAll(new RegExp(`class="book-side"[^>]*data-side="${side}"[^>]*>(.*?)(?=<span class="book-side"|<span class="book-place"|</p>)`, "gs"))].map((m) => unescape(m[1]!.replace(/<[^>]+>/g, "")));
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

  it("holds each phrase's reading in the same place, out of sight", () => {
    const html = page({ up: 99, shown: { full: true } });
    expect(sides(html, "original").map((x) => x.trim())).toEqual(["Välja mõeldud  algtekst,", "t́ ja „jutumärgid“."]);
    expect(sides(html, "reading").map((x) => x.trim())).toEqual(["Invented words,", "with two  spaces and an end."]);
    expect(html).toMatch(/lang="en" data-side="reading" data-shown="false"/);
    expect(html).not.toContain('data-shown="true" aria-hidden="true"><span class="book-chunk" data-up="no"');
    // A keyboard comes to each phrase, which says its reading.
    expect([...html.matchAll(/role="note" tabindex="0" aria-label="([^"]*)" lang="en"/g)].map((m) => m[1])).toEqual(["Invented words,", "with two  spaces and an end."]);
  });

  it("writes nothing on the page but the passage", () => {
    for (const mode of ["en", "et"] as const) expect(written(page({ mode, up: 99, shown: { full: true } })).replace(/\s+/g, "")).toBe("Väljamõeldudalgtekst,Inventedwords,t́ja„jutumärgid“.withtwospacesandanend.");
  });

  it("brings the rest up without smoke once the player asks", () => {
    const html = states(page({ up: 1, shown: { hurried: true, full: true } }));
    expect(html[0]).toBe("smoke");
    expect(html.filter((s) => s === "once").length).toBeGreaterThan(1);
  });

  it("comes up as the original alone, with nothing to turn, where there is no reading", () => {
    const { readings: _, ...bare } = PASSAGE;
    const html = page({ passage: bare });
    expect(written(html)).toBe(PASSAGE.original);
    expect(html).not.toMatch(/tabindex|data-side/);
  });

  it("keeps a verse's lines", () => {
    const { readings: _, ...bare } = PASSAGE;
    expect(page({ passage: { ...bare, original: "Üks rida,\nteine rida,\nkolmas." } }).match(/<br\/>/g)).toHaveLength(2);
  });

  it("is heard whole by a screen reader as it is turned to, in the player's language or marked, and not word by word", () => {
    const html = page({ up: 1 });
    expect(html).toMatch(/<p class="unseen book-heard" role="status" aria-live="polite"><span lang="en">/);
    expect(inside(html, "book-heard", "</p>")).toBe(PASSAGE.readings!.en!.text);
    expect(inside(page({ mode: "et" }), "book-heard", "</p>")).toBe(`${PASSAGE.readings!.en!.text} (Veel tõlkimata)`);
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
