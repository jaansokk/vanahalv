// A door's leaf under an arch: boards cut to its height, both leaves alike, and no arch by default.
import { describe, expect, it } from "vitest";
import { archDrop, leafBoxes, type DoorLook } from "./door";

const top = (b: { at: readonly number[]; size: readonly number[] }) => b.at[1]! + b.size[1]! / 2;
/** Its boards: the boxes as thick as the leaf. */
const boards = (look: DoorLook | undefined, hinge: 1 | -1) => leafBoxes(look, 1, 2, 1, hinge, 1).filter((b) => b.size[2] === 0.05);

describe("a door's leaf", () => {
  it("is square without an arch", () => {
    for (const b of boards(undefined, 1)) expect(top(b)).toBeCloseTo(2);
  });

  it("falls from the doorway's middle to its hinge under an arch, over the arch at every board", () => {
    const look: DoorLook = { leaves: 2, arch: 0.4 };
    for (const hinge of [1, -1] as const) {
      const list = boards(look, hinge).sort((a, b) => hinge * (a.at[0] - b.at[0]));
      expect(top(list[0]!)).toBeCloseTo(2);
      expect(top(list[list.length - 1]!)).toBeLessThan(1.8);
      list.forEach((b, i) => {
        if (i) expect(top(b)).toBeLessThan(top(list[i - 1]!));
        for (const x of [b.at[0] - b.size[0] / 2, b.at[0] + b.size[0] / 2]) expect(top(b)).toBeGreaterThanOrEqual(2 - archDrop(1, 0.4, Math.abs(x + hinge / 2)) - 1e-3);
      });
    }
  });

  it("arches over its own middle when it hangs alone", () => {
    const heights = boards({ arch: 0.3 }, 1).map(top);
    expect(heights[0]).toBeCloseTo(heights[heights.length - 1]!);
    expect(Math.max(...heights)).toBeGreaterThan(heights[0]!);
  });

  it("puts nothing over the boards", () => {
    const look: DoorLook = { leaves: 2, arch: 0.4, battens: [0.1, 0.7], straps: [0.1, 0.7] };
    const all = leafBoxes(look, 1, 2, 1, 1, 1);
    const at = (x: number) => Math.max(...boards(look, 1).filter((b) => Math.abs(b.at[0] - x) <= b.size[0] / 2 + 0.01).map(top));
    for (const b of all) for (const s of [-1, 1]) expect(top(b)).toBeLessThanOrEqual(at(b.at[0] + (s * b.size[0]) / 2) + 1e-6);
  });
});
