// What stands in the game's place once its picture is gone, as React renders it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ModeId } from "../lib/language/modes";
import { LostPicture } from "./LostPicture";

const shown = (mode: ModeId) => renderToStaticMarkup(<LostPicture mode={mode} onAgain={() => {}} />);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("a picture that is gone", () => {
  it("is told of in the language of the interface, with a button to try again", () => {
    expect(words(shown("en"))).toMatch(/^The picture is gone\. .+ Try again$/);
    expect(words(shown("et"))).toMatch(/^Pilt kadus ära\. .+ Proovi uuesti$/);
    expect(shown("et")).toContain('lang="et"');
    expect(shown("en")).toContain('role="alert"');
    expect(shown("en").match(/<button/g)).toHaveLength(1);
  });
});
