// The fallback mark: a string the player's language lacks shows in English with a small "EN" after
// it, which says on hover and to a screen reader that it isn't translated yet.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Ui, Words } from "./Words";

describe("Words", () => {
  it("shows text in the player's language as it is, unmarked", () => {
    expect(renderToStaticMarkup(<Ui k="menu.resume" mode="et" />)).toBe("<span>Jätka</span>");
    expect(renderToStaticMarkup(<Ui k="menu.resume" mode="en" />)).toBe("<span>Resume</span>");
  });

  it("marks a fallback to English, in its own language, with a note in the player's", () => {
    const html = renderToStaticMarkup(<Words words={[{ text: "Resume", lang: "en", fallback: true }]} mode="et" />);
    expect(html).toBe(
      '<span class="fallback" lang="en" title="Veel tõlkimata">Resume<span class="fallback-mark" aria-hidden="true">EN</span><span class="unseen" lang="et"> (Veel tõlkimata)</span></span>',
    );
  });

  it("marks every string in entirely Seto, which has no interface strings yet", () => {
    expect(renderToStaticMarkup(<Ui k="menu.resume" mode="seto" />)).toContain('<span class="fallback" lang="en" title="Not yet translated">Resume');
  });

  it("tags text in another language than the player's, as a fallback inside a sentence", () => {
    const html = renderToStaticMarkup(
      <Words
        words={[
          { text: "Võta ", lang: "et", fallback: false },
          { text: "the bell", lang: "en", fallback: true },
        ]}
        mode="et"
      />,
    );
    expect(html.startsWith('<span>Võta </span><span class="fallback" lang="en"')).toBe(true);
  });
});
