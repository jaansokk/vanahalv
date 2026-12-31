// What Interact would do, as React renders it over a level.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Words } from "../lib/language/text";
import { LevelHud } from "./LevelHud";

// The menu's button belongs to the browser, and there is none here.
vi.mock("./Hud", () => ({ MenuButton: () => null }));

type Props = Parameters<typeof LevelHud>[0];
const nothing = () => {};
const says = (text: string): Words => [{ text, lang: "en", fallback: false }];
const over = (more: Partial<Props>) =>
  renderToStaticMarkup(
    <LevelHud language="en" prompt={says("Strike")} input="keys" hint={null} line={null} ending={null} passage={null} onClosePassage={nothing} onAgain={nothing} onMenu={nothing} {...more} />,
  );
const prompt = (html: string) => html.match(/<p class="level-prompt"[^>]*>.*?<\/p>/)?.[0] ?? null;

describe("the prompt over a level", () => {
  it("says what a press does, with its key on the keys alone", () => {
    expect(prompt(over({}))).toMatch(/<kbd>E<\/kbd>.*Strike/);
    expect(prompt(over({ input: "touch" }))).not.toMatch(/<kbd>/);
    expect(prompt(over({ prompt: null }))).toBeNull();
  });

  it("tells one that waits for its moment from one whose moment it is, and from any other", () => {
    expect(prompt(over({ moment: "waits" }))).toMatch(/data-moment="waits".*Strike/);
    expect(prompt(over({ moment: "now" }))).toMatch(/data-moment="now".*Strike/);
    expect(prompt(over({}))).not.toMatch(/data-moment/);
  });
});

describe("a level's ending", () => {
  it("offers to play again, or in a dream the way back to the camp instead", () => {
    const alone = over({ ending: says("Home again.") });
    expect(alone).toMatch(/Home again\..*Play again/);
    const dreamt = over({ ending: says("Home again."), onCamp: nothing });
    expect(dreamt).toMatch(/Home again\..*Back to the camp/);
    expect(dreamt).not.toContain("Play again");
  });
});
