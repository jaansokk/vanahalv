// What a level's traversal keeps and lets go of when Elli's body is built anew, as for a figure of
// another size.
import { describe, expect, it, vi } from "vitest";
import type { Catch } from "../lib/traversal/catch";
import { START, type Mode } from "../lib/traversal/step";
import { terrainOf } from "../lib/traversal/terrain";
import { levelWith } from "../lib/traversal/testing";

// The keyboard's listeners need a window; these tests press no keys.
vi.hoisted(() => {
  (globalThis as { window?: unknown }).window ??= { addEventListener: () => {}, removeEventListener: () => {}, location: { search: "" } };
});
const { createTraversal, rebuilt } = await import("./traverse");

const HOLD: Catch = { shape: "block", kind: "ledge", hang: { x: 1.7, y: 0.6, z: 0 }, grip: 2.6, top: { x: 2.5, y: 2.6, z: 0 }, facing: { x: 1, z: 0 } };

/** A traversal as it stands in `mode`, after her body was built anew. */
function after(mode: Mode) {
  const tr = createTraversal(terrainOf(levelWith([{ id: "floor", at: [0, -0.5, 0], size: [40, 1, 40] }])), () => null, () => true, () => {}, () => {});
  tr.state = { ...START, mode, jumped: true };
  rebuilt(tr);
  return tr.state;
}

describe("a body built anew", () => {
  it("lets go of the edge she hung from or was pulling up over, which the reach she had caught", () => {
    expect(after({ kind: "hang", hold: HOLD, time: 1 }).mode).toEqual({ kind: "air" });
    expect(after({ kind: "climb", hold: HOLD, time: 0.3 }).mode).toEqual({ kind: "air" });
    // Nothing is counted as dropped, so she catches it again if it is in the reach she has now.
    expect(after({ kind: "hang", hold: HOLD, time: 1 }).dropped).toBeNull();
  });

  it("goes on walking, falling, swimming, diving and sliding as she was", () => {
    for (const mode of [{ kind: "ground" }, { kind: "air" }, { kind: "swim" }, { kind: "dive" }, { kind: "slide", slope: "chute", speed: 3 }] as Mode[]) {
      expect(after(mode)).toEqual({ ...START, mode, jumped: true });
    }
  });
});
