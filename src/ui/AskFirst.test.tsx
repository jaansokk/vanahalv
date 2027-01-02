// What a first-time player is asked, as React renders it: the line about the language in the other
// one, what is kept, and two answers.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ModeId } from "../lib/language/modes";
import { AskFirst } from "./AskFirst";

vi.stubGlobal("document", { activeElement: null });

const none = () => {};
const asked = (language: ModeId, whole = false, answer: "yes" | "no" | null = null) =>
  renderToStaticMarkup(<AskFirst language={language} onLanguage={none} onSettings={none} onAnswer={none} onClose={none} whole={whole} answer={answer} />);
/** What it says, without the marks of a language that falls back. */
const words = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => words(m[1]!));

describe("the question before anything is recorded", () => {
  it("asks in Estonian, with the way to English in English", () => {
    const html = asked("et");
    expect(html).toMatch(/<h2[^>]*>.*Esmalt paar küsimust\.\.\..*<\/h2>/);
    expect(html).toMatch(/<p class="ask-language" lang="en">/);
    expect(words(html)).toContain("Switch to English now or set your language settings if needed.");
    expect(buttons(html)).toEqual(["Switch to English now", "language settings", "Loe lähemalt", "Sobib", "Ära salvesta minu andmeid"]);
  });

  it("asks in English, with the way to Estonian in Estonian", () => {
    const html = asked("en");
    expect(html).toMatch(/<p class="ask-language" lang="et">/);
    expect(words(html)).toContain("Vaheta eesti keelele või ava vajadusel keeleseaded.");
    expect(buttons(html).slice(-3)).toEqual(["Read more", "OK", "Do not store my data"]);
    expect(html.match(/<li>/g)).toHaveLength(4);
  });

  it("is the whole notice from the menu, with the same two answers", () => {
    const html = asked("en", true);
    expect(html.match(/<dt>/g)).toHaveLength(7);
    expect(words(html)).toContain("anything you type, apart from the notes you send us.");
    expect(html).toContain('href="mailto:jaan.sokk@kirmus.ee"');
    expect(html).not.toContain("<code>");
    expect(renderToStaticMarkup(<AskFirst language="en" onLanguage={none} onSettings={none} onAnswer={none} onClose={none} whole answer="yes" session="a-dream" />)).toContain("<code>a-dream</code>");
    expect(buttons(html)).toEqual(["OK", "Do not store my data"]);
    expect(words(html)).not.toContain("You have");
    expect(words(asked("en", true, "yes"))).toContain("You have agreed to this.");
    expect(words(asked("en", true, "no"))).toContain("nothing is stored");
  });
});
