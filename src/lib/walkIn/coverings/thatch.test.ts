// Thatch over any roof: gabled, hipped and with gablets, and over one slope by itself.
import { describe, expect, it } from "vitest";
import { roofHeightAt, type Roof } from "../../buildings";
import type { Drawing, SlopeFace } from "./index";
import { thatch } from "./thatch";

const roof = (gablet: number, more: Partial<Roof> = {}): Roof => ({ cx: 1, cz: -2, length: 12, depth: 8, eave: 2.5, ridge: 6.3, gablet, thatch: 0.25, ...more });
const points = (list: Drawing[], ...surfaces: string[]) =>
  list
    .filter((d) => surfaces.includes(d.surface))
    .flatMap(({ geometry }) => {
      const p = geometry.getAttribute("position");
      return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
    });
const triangles = (list: Drawing[]) => list.reduce((n, d) => n + d.geometry.getAttribute("position").count / 3, 0);

describe("thatch", () => {
  it.each([0, 0.3, 0.7, 1])("covers a roof with a gablet of %s, keeps to its outline and leaves its underside free", (gablet) => {
    const r = roof(gablet);
    const drawn = thatch.roof(r);
    const straw = points(drawn, "thatch", "thatchEnd");
    expect(straw.flat().every(Number.isFinite)).toBe(true);
    // Its hang and its thickness go past the roof's outline, and no more.
    for (const [x, y, z] of straw) {
      expect(Math.abs(x - r.cx)).toBeLessThan(r.length / 2 + 0.45);
      expect(Math.abs(z - r.cz)).toBeLessThan(r.depth / 2 + 0.45);
      // The end's straw stops at a gablet's foot, where the roof's height jumps, so take the lower side of it.
      const out = x + Math.sign(x - r.cx) * 0.05;
      const [here, beside] = [roofHeightAt(r, x, z), roofHeightAt(r, out, z)];
      if (here !== null && beside !== null) expect(y).toBeGreaterThan(Math.min(here, beside) - 0.12);
    }
    // It reaches every eave.
    for (const s of [1, -1]) expect(Math.max(...straw.map((p) => s * (p[2] - r.cz)))).toBeGreaterThan(r.depth / 2);
    for (const s of [1, -1]) expect(Math.max(...straw.map((p) => s * (p[0] - r.cx)))).toBeGreaterThan(r.length / 2);
    expect(drawn.some((d) => d.surface === "turf")).toBe(true);
    expect(triangles(drawn)).toBeLessThan(16_000);
  });

  it("has only two faces and no end grain under full gables", () => {
    expect(thatch.roof(roof(1)).some((d) => d.surface === "thatchEnd")).toBe(false);
    expect(thatch.roof(roof(0.3)).some((d) => d.surface === "thatchEnd")).toBe(true);
  });

  it.each([
    ["to +z", [[0, 2, 1], [4, 2, 1], [4, 3, -1], [0, 3, -1]], "thatch"],
    ["to -z", [[4, 2, -1], [0, 2, -1], [0, 3, 1], [4, 3, 1]], "thatch"],
    ["to +x", [[1, 2, 4], [1, 2, 0], [-1, 3, 0], [-1, 3, 4]], "thatchEnd"],
  ] as [string, SlopeFace, string][])("lays one slope that falls %s, above it", (_, face, surface) => {
    const drawn = thatch.slope(face);
    const straw = points(drawn, surface);
    expect(straw.length).toBeGreaterThan(0);
    const [a, , , d] = face;
    for (const [x, y, z] of straw) {
      const [run, along] = surface === "thatch" ? [d[2] - a[2], z - a[2]] : [d[0] - a[0], x - a[0]];
      expect(y).toBeGreaterThan(a[1] + ((d[1] - a[1]) * along) / run - 0.12);
    }
  });
});
