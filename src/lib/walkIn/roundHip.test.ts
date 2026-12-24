// The roof with a rounded end: it is closed all round, and lies where the walls under it are told it does.

import { describe, expect, it } from "vitest";
import { polygonNormal } from "../buildings";
import { smithyFieldstone } from "./smithyFieldstone";
import { ridgeEnds, roundHipFaces, roundHipRoof, underRoundHip, type RoundHip } from "./roundHip";

const ROOF: RoundHip = { back: -5.1, front: 5, half: 3.5, eave: 2, ridge: 5.32, radius: 1.6, fan: 6 };

describe("a hipped roof with a rounded end", () => {
  it("has faces that all look up and out, and share every edge but the eaves and the ridge's", () => {
    const edges = new Map<string, number>();
    const key = (p: readonly number[]) => p.map((n) => (Math.round(n * 1e4) || 0)).join();
    for (const f of roundHipFaces(ROOF)) {
      expect(polygonNormal(f)[1]).toBeGreaterThan(0);
      f.forEach((p, i) => {
        const q = f[(i + 1) % f.length]!;
        if (p[1] === ROOF.eave && q[1] === ROOF.eave) return;
        const k = [key(p), key(q)].sort().join("|");
        edges.set(k, (edges.get(k) ?? 0) + 1);
      });
    }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });

  it("knows its height over a place", () => {
    const [b, a] = ridgeEnds(ROOF);
    expect(underRoundHip(ROOF, (a[0] + b[0]) / 2, 0)).toBeCloseTo(ROOF.ridge);
    expect(underRoundHip(ROOF, ROOF.front, 0)).toBeCloseTo(ROOF.eave);
    // The corner that a plain hip would have is cut off by the round.
    expect(underRoundHip(ROOF, ROOF.front - 0.1, ROOF.half - 0.1)).toBeNull();
    expect(underRoundHip(ROOF, ROOF.back + 0.1, ROOF.half - 0.1)).not.toBeNull();
  });

  it("can't be thatched yet", () => {
    expect(() => roundHipRoof(ROOF, "thatch")).toThrow();
  });
});

describe("the fieldstone smithy", () => {
  // One normal of no length blackens the whole picture, once the light's glow spreads it.
  it("has no point without a direction it faces", () => {
    for (const covering of smithyFieldstone.coverings!)
      for (const p of smithyFieldstone.parts)
        for (const { surface, geometry } of p.draw!(covering)) {
          const n = geometry.getAttribute("normal");
          let least = 1;
          for (let i = 0; i < n.count; i++) least = Math.min(least, Math.hypot(n.getX(i), n.getY(i), n.getZ(i)));
          expect(least, `${p.name}, ${surface}, ${covering}`).toBeGreaterThan(0.5);
        }
  });

  it("keeps its walls under its roof", () => {
    for (const p of smithyFieldstone.parts.filter((x) => /^(wall|sauna)-/.test(x.name)))
      for (const { surface, geometry } of p.draw!("shingle")) {
        const at = geometry.getAttribute("position");
        let most = -Infinity;
        for (let i = 0; i < at.count; i++) {
          const top = underRoundHip(ROOF, at.getX(i), at.getZ(i));
          if (top !== null) most = Math.max(most, at.getY(i) - top);
        }
        expect(most, `${p.name}, ${surface}`).toBeLessThan(0.05);
      }
  });
});
