// What a phone's browser shows before the camp, as React renders it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Way } from "../lib/app/install";
import type { ModeId } from "../lib/language/modes";
import { GetApp } from "./GetApp";

const none = () => {};
const shown = (way: Way, over: { state?: "unasked" | "ready" | "installed"; language?: ModeId; onCopy?: () => void; copied?: boolean } = {}) =>
  renderToStaticMarkup(<GetApp way={way} state="unasked" language="en" onLanguage={none} onInstall={none} onBrowser={none} address="https://example.org/p/?install&lang=en" {...over} />);
const words = (html: string) => html.replace(/<[^>]+>/g, "|").split("|").filter((x) => x.trim() !== "");

describe("the question to install the game", () => {
  it("shows an iPhone's steps, and the browser as a line among the small print", () => {
    const html = shown("ios");
    expect(words(html)).toEqual(["Eesti", "Get the app", "Tap Share", "Don’t see it? Look behind\u00a0⋯", "Choose “Add to Home Screen”", "Tap “Add”", "Full screen. No app store needed.", "Or play in the browser.", "Already have it? Open it from your home screen."]);
    expect(html).not.toContain("get-app-button");
  });

  it("speaks Estonian, and offers English", () => {
    const html = shown("ios", { language: "et" });
    expect(html).toMatch(/^<main[^>]*lang="et"/);
    expect(words(html).slice(0, 2)).toEqual(["English", "Lisa mäng telefoni"]);
    expect(words(html)).toContain("Või mängi brauseris.");
  });

  it("has a button on Android once the browser can ask, and its menu's steps until then", () => {
    expect(shown("android").match(/<li>/g)).toHaveLength(2);
    const ready = shown("android", { state: "ready" });
    expect(ready).toMatch(/class="get-app-button"[^>]*>.*Install/);
    expect(ready).not.toContain("<li>");
  });

  it("says where the game is once it is installed", () => {
    const html = shown("android", { state: "installed" });
    expect(words(html)).toEqual(["Eesti", "Vanahalv", "Vanahalv is on your phone. Open it from the home screen.", "Or play in the browser."]);
  });

  it("gives the address inside another app, which can't install it", () => {
    const html = shown("inside", { onCopy: none });
    expect(words(html)).toContain("https://example.org/p/?install&amp;lang=en");
    expect(words(html)).toContain("Copy the address");
    expect(words(shown("inside", { onCopy: none, copied: true }))).toContain("Copied");
    expect(shown("inside")).not.toContain("get-app-button");
    expect(html).not.toContain("<li>");
  });
});
