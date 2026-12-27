// The `?level` page, as React renders it: the levels made from tellings first, under a heading of
// their own, and with none, the one list there was.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LevelSource } from "../lib/level/registry";
import { LevelIndex } from "./LevelHud";

// The player and the keys are the browser's, and there is none here.
vi.mock("./Hud", () => ({}));

const source = (id: string, origin: LevelSource["origin"]): LevelSource => ({ id, origin, file: `${id}.level.ts`, load: () => Promise.resolve({}) });

describe("the list of levels", () => {
  it("puts those made from tellings before the rest, under a heading of their own", () => {
    const html = renderToStaticMarkup(<LevelIndex sources={[source("some-yard", "fixture"), source("some-telling", "telling"), source("own", "private")]} />);
    const order = ["<h2>Made from tellings</h2>", "?level=some-telling", "<h2>To try things out</h2>", "?level=some-yard", "?level=own"].map((s) => html.indexOf(s));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("is one list without a heading when there are none", () => {
    const html = renderToStaticMarkup(<LevelIndex sources={[source("some-yard", "fixture")]} />);
    expect(html).not.toContain("<h2>");
    expect(html).toContain("invented fixture");
    expect(renderToStaticMarkup(<LevelIndex sources={[]} />)).toContain("There are no levels.");
  });
});
