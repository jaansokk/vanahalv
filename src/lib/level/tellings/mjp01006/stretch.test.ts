import { describe, expect, it } from "vitest";
import { stretches } from "./stretch";

/** How many of its ground's boxes are under `x`, `z`. */
const under = (s: ReturnType<typeof stretches>, x: number, z: number) =>
  s.shapes.filter((b) => s.ground.includes(b.id) && Math.abs(x - b.at[0]) <= b.size[0] / 2 && Math.abs(z - b.at[2]) <= b.size[2] / 2).length;

describe("ground whose edges wander", () => {
  const list = [[0, 2, -3, 3], [2, 5, -4, 2], [5, 7, -3, 4]] as const;

  it("lies under all of each stretch, and nowhere past its edges", () => {
    const s = stretches("a", list);
    for (const [x0, x1, z0, z1] of list) {
      for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.05, 0, z1 - 0.05]) expect(under(s, x, z)).toBe(1);
      for (const z of [z0 - 0.05, z1 + 0.05]) expect(under(s, (x0 + x1) / 2, z)).toBe(0);
    }
    expect(new Set(s.shapes.map((b) => b.id)).size).toBe(s.shapes.length);
  });

  it("leaves out only the hole, though its edge is a hair past a stretch's", () => {
    const s = stretches("a", list, { x: [2, 5 + 1e-14], z: [-1, 1] });
    expect(under(s, 3, 0)).toBe(0);
    expect(under(s, 3, -2)).toBe(1);
    expect(under(s, 3, 1.5)).toBe(1);
    for (const x of [1.9, 5.1]) expect(under(s, x, 0)).toBe(1);
  });
});
