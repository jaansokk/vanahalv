// The plank roof on a hipped roof: its boards end at the hips and run whole from eave to ridge.
import { describe, expect, it } from "vitest";
import { roofHeightAt, type Roof } from "../../buildings";
import { plank } from "./plank";

const roof = (gablet: number): Roof => ({ cx: 0.4, cz: 0, length: 8.3, depth: 5.4, eave: 2.1, ridge: 4.3, gablet, thatch: 0.2 });

describe("plank on a hipped roof", () => {
  it.each([0, 0.2, 0.5])("lets no board stand up past a hip, with a gablet of %s", (gablet) => {
    const r = roof(gablet);
    const pitch = Math.hypot(1, (r.ridge - r.eave) / (r.depth / 2));
    for (const { geometry } of plank.roof(r)) {
      const p = geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const under = roofHeightAt(r, x, z);
        // The ridge, where one side's boards run past the other's, and a gablet's open end are apart.
        if (under === null || Math.abs(z) < Math.max(0.35, gablet * (r.depth / 2) + 0.15)) continue;
        expect(y - under, `at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeLessThan(0.18 * pitch);
      }
    }
  });

  it("draws no hip boards on a gabled roof", () => {
    expect(plank.roof(roof(1)).map((d) => d.surface)).not.toContain("dryWood");
    expect(plank.roof(roof(0.2)).map((d) => d.surface)).toContain("dryWood");
  });
});
