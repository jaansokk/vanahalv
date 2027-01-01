// The question to turn a phone held upright, as React renders it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ModeId } from "../lib/language/modes";
import { TurnPhone } from "./TurnPhone";

const shown = (mode: ModeId) => renderToStaticMarkup(<TurnPhone mode={mode} />);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace("&#x27;", "'").trim();

describe("a phone held upright", () => {
  it("is asked to be turned, and told of the rotation lock, in the language of the interface", () => {
    expect(words(shown("en"))).toMatch(/^Turn your phone sideways\. If the picture doesn.+t turn, switch off/);
    expect(words(shown("et"))).toMatch(/^Pööra telefoni\. Kui pilt ei pöördu, /);
    expect(shown("et")).toContain('lang="et"');
  });

  it("is asked in the part of the page in sight, while the page is still laid out sideways", () => {
    expect(renderToStaticMarkup(<TurnPhone mode="en" across={393} />)).toMatch(/^<div class="turn-phone"[^>]*style="width:393px"/);
    expect(shown("en")).not.toContain("width:");
  });

  it("shows a drawing that screen readers pass over, and has nothing to press", () => {
    expect(shown("en")).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(shown("en")).toContain('role="alert"');
    expect(shown("en")).not.toContain("<button");
  });
});
