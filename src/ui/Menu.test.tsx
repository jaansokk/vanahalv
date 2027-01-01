// The menu, as React renders it: the list under a level's title, and the card of languages: the game's own and, in a level, how quotes from
// the tale appear, each a group with a name of its own and one option chosen.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import { Menu } from "./Menu";

// The menu remembers what had the focus, and here nothing has.
vi.stubGlobal("document", { activeElement: null });

const none = () => {};
const card = (language: ModeId, quotes?: QuotesId) =>
  renderToStaticMarkup(
    <Menu view="language" dev={false} leave="level" fullscreen={null} language={language} onLanguage={none} quotes={quotes} onQuotes={quotes && none} onView={none} onResume={none} onFullscreen={none} onLeave={none} restoreFocus={false} />,
  );
const list = (title?: string) =>
  renderToStaticMarkup(
    <Menu title={title === undefined ? undefined : [{ text: title, lang: "en", fallback: false }]} view="list" dev={false} leave="level" fullscreen={null} language="en" onLanguage={none} onView={none} onResume={none} onFullscreen={none} onLeave={none} restoreFocus={false} />,
  );
const words = (html: string) => html.replace(/<[^>]+>/g, "|").split("|").filter((x) => x.trim() !== "");
/** The options chosen, in order. */
const chosen = (html: string) => [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*data-choice="(\w+)"/g)].map((m) => m[1]);
/** What names each group for a screen reader. */
const groups = (html: string) => [...html.matchAll(/role="group" aria-labelledby="([^"]+)"/g)].map((m) => new RegExp(`<h[23] id="${m[1]}">(.*?)</h[23]>`).exec(html)![1]!.replace(/<[^>]+>/g, ""));

describe("the list", () => {
  it("has the level's title over it, and none in the walk", () => {
    expect(words(list("A level")).slice(0, 3)).toEqual(["A level", "Paused", "Resume"]);
    expect(list("A level")).toMatch(/<h1>.*A level.*<\/h1><h2/);
    expect(words(list())[0]).toBe("Paused");
    expect(list()).not.toContain("<h1");
  });
});

describe("the language settings", () => {
  it("offer the game's language and, in a level, how quotes appear", () => {
    expect(words(card("en", "both"))).toEqual(["Language settings", "The game", "English", "Eesti", "Draft translation, not yet reviewed", "Quotes from the tale", "Seto with translation", "Seto only", "English only", "Back"]);
    expect(words(card("et", "both"))).toContain("Ainult eesti keeles");
    expect(groups(card("en", "both"))).toEqual(["The game", "Quotes from the tale"]);
  });

  it("offer the game's language alone in the walk, which has no quotes, and in entirely Seto, which has no translation", () => {
    expect(words(card("en"))).toEqual(["Language settings", "English", "Eesti", "Draft translation, not yet reviewed", "Back"]);
    expect(groups(card("en"))).toEqual(["Language settings"]);
    expect(groups(card("seto", "both"))).toHaveLength(1);
    expect(words(card("seto", "both"))).not.toContain("Seto only");
  });

  it("hold the room for each name in bold, as it turns under the pointer", () => {
    const held = [...card("en", "both").matchAll(/class="menu-name" data-text="([^"]*)"/g)].map((m) => m[1]);
    expect(held).toEqual(["English", "Eesti", "Seto with translation", "Seto only", "English only"]);
  });

  it("show what is chosen of each, and open on the game's language", () => {
    expect(chosen(card("et", "reading"))).toEqual(["et", "reading"]);
    expect(card("et", "reading").match(/data-first="true"[^>]*data-choice="(\w+)"/g)).toHaveLength(1);
    expect(card("et", "reading")).toMatch(/data-first="true"[^>]*data-choice="et"/);
  });
});
