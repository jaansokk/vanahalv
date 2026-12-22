// A box that glows with a light source glows as that source shines now; any other glow is always full.

import { describe, expect, it } from "vitest";
import type { Box } from "../lib/level/contract";
import { glowFor } from "./sourceGlow";

describe("a box's glow", () => {
  const pane: Box = { at: [0, 0, 0], size: [1, 1, 1], colour: "#7a6e57", glow: "#ffd38a", glowsWith: "lamp-light" };
  const shares = new Map([["lamp-light", 0.2]]);

  it("follows its source: full while it shines fully, dim while it is dimmed, none while it is out or unknown", () => {
    expect(glowFor(pane, 2.4, new Map([["lamp-light", 1]]))).toBeCloseTo(2.4);
    expect(glowFor(pane, 2.4, shares)).toBeCloseTo(0.48);
    expect(glowFor(pane, 2.4, new Map([["lamp-light", 0]]))).toBe(0);
    expect(glowFor(pane, 2.4, new Map())).toBe(0);
    expect(glowFor(pane, 2.4, new Map([["lamp-light", 3]]))).toBeCloseTo(2.4);
  });

  it("is always full without a source, and none without a glow", () => {
    expect(glowFor({ ...pane, glowsWith: undefined }, 2.4, shares)).toBe(2.4);
    expect(glowFor({ at: [0, 0, 0], size: [1, 1, 1], colour: "#7a6e57" }, 2.4, shares)).toBe(0);
  });
});
