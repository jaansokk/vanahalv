// The controls over a player's first level and in its menu, as React renders them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ModeId } from "../lib/language/modes";
import { ControlsCard, FirstControls } from "./FirstControls";

// The keys are the browser's, and there is none here.
vi.mock("../world/input", () => ({ elliTakes: () => false }));

const over = (input: "keys" | "touch", mode: ModeId = "en", active = true) => renderToStaticMarkup(<FirstControls active={active} acted={false} input={input} mode={mode} onDone={() => {}} />);
const card = (input: "keys" | "touch", mode: ModeId = "en") => renderToStaticMarkup(<ControlsCard input={input} mode={mode} />);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the first controls", () => {
  it("name moving, running, jumping and acting with their keys", () => {
    expect(words(over("keys"))).toBe("W A S D or ↑ ← ↓ → Move hold Shift Run Space Jump E Act");
    expect(words(over("keys", "et"))).toMatch(/Liigu.*Jookse.*Hüppa.*Tee/);
  });

  it("say by touch what the stick and the buttons do, and name no key", () => {
    const html = over("touch");
    expect(html).not.toContain("<kbd");
    expect([...html.matchAll(/data-part="(\w+)"/g)].map((m) => m[1])).toEqual(["move", "run", "jump", "act"]);
    for (const mode of ["en", "et"] as const) expect(over("touch", mode)).not.toMatch(/>EN</);
  });

  it("wait out of sight while she can't move", () => {
    expect(over("keys")).toContain('data-on="true"');
    expect(over("keys", "en", false)).toContain('data-on="false"');
  });

  it("are all in the menu, for the keys and for touch, in each language", () => {
    for (const mode of ["en", "et"] as const) {
      expect(card("keys", mode).match(/<dt>/g)).toHaveLength(5);
      expect(card("touch", mode).match(/<dt>/g)).toHaveLength(4);
      for (const input of ["keys", "touch"] as const) expect(card(input, mode)).not.toMatch(/@|guide\.|>EN</);
    }
  });
});
