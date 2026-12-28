import { describe, expect, it } from "vitest";
import { bound, flat, slope, stretches } from "./laying";

/** How many of its ground's boxes are under `x`, `z`. */
const under = (s: ReturnType<typeof stretches>, x: number, z: number) =>
  s.shapes.filter((b) => s.ground.includes(b.id) && Math.abs(x - b.at[0]) <= b.size[0] / 2 && Math.abs(z - b.at[2]) <= b.size[2] / 2).length;

describe("the ground a scene lays", () => {
  it("has its top where it is said to be, and goes as deep as it is said to", () => {
    expect(flat("a", [2, 6], [-3, 1], -1)).toMatchObject({ id: "a", at: [4, -1.5, -1], size: [4, 1, 4] });
    expect(flat("a", [0, 2], [0, 2], 3, 4)).toMatchObject({ at: [1, 1, 1], size: [2, 4, 2] });
  });

  it("falls from its top to its foot, either way along x", () => {
    const [up, down] = [slope("a", [-1, 1], { at: 0, y: 0 }, { at: 4, y: 2 }), slope("a", [-1, 1], { at: 4, y: 0 }, { at: 0, y: 2 })];
    expect([up.slope!.down, down.slope!.down]).toEqual(["-x", "+x"]);
    expect(up.slope!.degrees).toBeCloseTo(26.565, 2);
  });

  it("is held in by walls from 0 up, or from lower ground", () => {
    expect(bound("a", [0, 1], [0, 1])).toMatchObject({ at: [0.5, 2, 0.5], size: [1, 4, 1] });
    expect(bound("a", [0, 1], [0, 1], [-2, 4])).toMatchObject({ at: [0.5, 1, 0.5], size: [1, 6, 1] });
  });
});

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
