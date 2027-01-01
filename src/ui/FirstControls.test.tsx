// The controls over a player's first level and in its menu, as React renders them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ModeId } from "../lib/language/modes";
import { ControlsCard, FirstControls } from "./FirstControls";

// The keys are the browser's, and there is none here.
vi.mock("../world/input", () => ({ elliTakes: () => false }));

type Props = Parameters<typeof FirstControls>[0];
const over = (input: "keys" | "touch", mode: ModeId = "en", active = true, more: Partial<Props> = {}) =>
  renderToStaticMarkup(<FirstControls active={active} known={new Set()} page="none" books acted={false} translated={false} passed={false} offered={false} input={input} mode={mode} onLearnt={() => {}} {...more} />);
/** The parts in sight. */
const seen = (html: string) => [...html.matchAll(/data-part="(\w+)" data-done="false"/g)].map((m) => m[1]);
const card = (input: "keys" | "touch", mode: ModeId = "en", turns = true) => renderToStaticMarkup(<ControlsCard input={input} mode={mode} turns={turns} />);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the first controls", () => {
  it("name moving, running, jumping, acting and turning a line with their keys", () => {
    expect(words(over("keys"))).toBe("W A S D or ↑ ← ↓ → Move hold Shift Run Space Jump E Act Hover to translate");
    expect(words(over("keys", "et"))).toMatch(/Liigu.*Jookse.*Hüppa.*Tegutse.*tõlkida/);
    expect(words(over("keys", "en", true, { books: false }))).toBe("W A S D or ↑ ← ↓ → Move hold Shift Run Space Jump E Act");
  });

  it("say over a page how to turn its lines, and nothing else", () => {
    for (const input of ["keys", "touch"] as const) expect(seen(over(input, "en", true, { page: "turns" }))).toEqual(["translate"]);
    expect(words(over("touch", "en", true, { page: "turns" }))).toMatch(/Tap a line to translate it/);
  });

  it("glow at Act once she has gone past a book", () => {
    expect(over("keys")).not.toContain('data-glows="true"');
    const html = over("keys", "en", true, { passed: true, known: new Set(["move", "run", "jump", "act"] as const) });
    expect(seen(html)).toEqual(["act"]);
    expect(html).toMatch(/data-part="act"[^>]*data-glows="true"/);
  });

  it("send her back to the book by touch, where a tap on the glowing button does nothing yet", () => {
    const passed = { passed: true, known: new Set(["move", "run", "jump", "act"] as const) };
    expect(words(over("touch", "en", true, passed))).toMatch(/Go back to read the book/);
    expect(words(over("touch", "et", true, passed))).toMatch(/Mine tagasi ja loe raamatut/);
    // Back beside it, or by anything else, the button does what it says.
    const by = words(over("touch", "en", true, { ...passed, offered: true }));
    expect(by).toMatch(/When it lights up/);
    expect(by).not.toMatch(/Go back/);
    expect(words(over("keys", "en", true, passed))).not.toMatch(/Go back/);
  });

  it("say by touch what the stick and the buttons do, and name no key", () => {
    const html = over("touch");
    expect(html).not.toContain("<kbd");
    expect(seen(html)).toEqual(["move", "run", "jump", "act"]);
    for (const mode of ["en", "et"] as const) expect(over("touch", mode)).not.toMatch(/>EN</);
  });

  it("wait out of sight while she can't move", () => {
    expect(over("keys")).toContain('data-on="true"');
    expect(over("keys", "en", false)).toContain('data-on="false"');
  });

  it("don't say in the menu how to turn a line where none turns", () => {
    for (const input of ["keys", "touch"] as const) {
      const [all, fewer] = [card(input).match(/<dt>/g)!, card(input, "en", false).match(/<dt>/g)!];
      expect(fewer).toHaveLength(all.length - 1);
      expect(words(card(input, "en", false))).not.toMatch(/translat/i);
    }
  });

  it("are all in the menu, for the keys and for touch, in each language", () => {
    for (const mode of ["en", "et"] as const) {
      expect(card("keys", mode).match(/<dt>/g)).toHaveLength(6);
      expect(card("touch", mode).match(/<dt>/g)).toHaveLength(5);
      for (const input of ["keys", "touch"] as const) expect(card(input, mode)).not.toMatch(/@|guide\.|key\.|touch\.|>EN</);
    }
  });
});
