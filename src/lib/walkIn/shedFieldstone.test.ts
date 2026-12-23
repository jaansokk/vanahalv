// The fieldstone shed's own checks: its walls and log gables meet the roof's underside from below.
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { shedFieldstone, underRoof } from "./shedFieldstone";

/** The room between a wall's highest points and the roof's underside, for each half metre along it. */
function gaps(name: string, along: 0 | 2): number[] {
  const part = shedFieldstone.parts.find((p) => p.name === name)!;
  const least = new Map<number, number>();
  for (const g of Object.values(partGeometry(shedFieldstone, part, "thatch"))) {
    if (!g) continue;
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)] as const;
      const under = underRoof(at[0], at[2]);
      if (under === null) continue;
      const cell = Math.round(at[along] / 0.5);
      least.set(cell, Math.min(least.get(cell) ?? Infinity, under - at[1]));
    }
  }
  return [...least.values()];
}

describe("the fieldstone shed", () => {
  it.each(["wall-street", "wall-far"])("has the logs of %s up to its roof and not through it", (name) => {
    const list = gaps(name, 2);
    expect(list.length).toBeGreaterThan(10);
    expect(Math.min(...list)).toBeGreaterThan(-0.03);
    expect(Math.max(...list)).toBeLessThan(0.35);
  });

  it.each(["wall-front", "wall-back"])("has a board over the logs of %s that closes its eaves", (name) => {
    // It is one straight board, so only its ends have corners to measure.
    const list = gaps(name, 0);
    expect(Math.min(...list)).toBeGreaterThan(-0.03);
    expect(Math.min(...list)).toBeLessThan(0.05);
  });
});
