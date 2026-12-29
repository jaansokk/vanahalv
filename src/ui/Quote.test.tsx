// The passage shown at the foot of the screen after something has happened, as React renders it. Every
// passage here is invented.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SETO_TAG, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import type { PassageDef } from "../lib/level/contract";
import { quoteView } from "../lib/level/passages";
import { Quote } from "./Quote";

// Esc is the browser's, and there is none here.
vi.mock("./overlay", () => ({ useOverlay: () => {} }));

const PASSAGE: PassageDef = {
  id: "a-passage",
  original: "Välja mõeldud  algtekst,\nkahel real.",
  readings: { en: { text: "Invented words, on two lines.", by: "model", review: { status: "unreviewed" } } },
  ref: "INVENTED 1, no archive",
  credit: "Invented for tests",
  permission: "text",
};
const quote = (passage: PassageDef | null, mode: ModeId = "en", quotes: QuotesId = "both") => renderToStaticMarkup(<Quote view={passage && quoteView(passage, mode, quotes)} mode={mode} onClose={() => {}} />);
const unescape = (html: string) => html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const written = (html: string) => unescape(html.replace(/<[^>]+>/g, "|")).split("|").filter((x) => x.trim() !== "");

describe("a quote", () => {
  it("is the original as written with its reading under it, and nothing to press", () => {
    const html = quote(PASSAGE);
    expect(written(html)).toEqual([PASSAGE.original, "Invented words, on two lines."]);
    expect(html).toContain(`lang="${SETO_TAG}"`);
    expect(html).not.toContain("<button");
    expect(html).toContain('data-leaving="false"');
  });

  it("is the original alone, or the reading alone and as large, as the player chose", () => {
    const seto = quote(PASSAGE, "en", "seto");
    expect(written(seto)).toEqual([PASSAGE.original]);
    const reading = quote(PASSAGE, "en", "reading");
    expect(written(reading)).toEqual(["Invented words, on two lines."]);
    expect(reading).toContain('class="level-quote-original"');
    expect(reading).not.toContain(SETO_TAG);
    // Alone too, it is marked where it isn't in the player's language.
    expect(written(quote(PASSAGE, "et", "reading"))).toEqual(expect.arrayContaining(["Invented words, on two lines.", "EN"]));
  });

  it("marks a reading that isn't in the player's language", () => {
    expect(quote(PASSAGE, "et")).toMatch(/lang="en"/);
    expect(written(quote(PASSAGE, "et")).join(" ")).toContain("EN");
  });

  it("gives the source and the credit where the text may not be shown", () => {
    const { original: _, readings: __, ...rest } = PASSAGE;
    const said = written(quote({ ...rest, permission: "reference" })).join("");
    expect(said).toContain("INVENTED 1, no archive");
    expect(said).toContain("Invented for tests");
  });

  it("says so where there is no reading, and where the passage is a placeholder", () => {
    const { readings: _, ...bare } = PASSAGE;
    expect(written(quote(bare)).length).toBe(2);
    expect(written(quote(bare, "en", "reading"))).toEqual([PASSAGE.original, "No reading in this language yet."]);
    expect(written(quote(bare, "en", "seto"))).toEqual([PASSAGE.original]);
    expect(written(quote({ ...PASSAGE, invented: true })).length).toBe(3);
  });

  it("is nothing where there is none", () => {
    expect(quote(null)).toBe("");
  });
});
