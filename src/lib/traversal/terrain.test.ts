import { describe, expect, it } from "vitest";
import { levelWith } from "./testing";
import { groundBelow, roomFor, segmentBlocked, slopeAt, slopeRotation, terrainOf, topAt, waterAt } from "./terrain";

describe("traversal terrain", () => {
  it("reads blocks, water, slopes and grips from the shapes", () => {
    const t = terrainOf(
      levelWith([
        { id: "floor", at: [0, -0.5, 0], size: [10, 1, 10] },
        { id: "pool", at: [3, -0.5, 0], size: [2, 1, 2], water: true },
        { id: "ramp", at: [-3, 0.5, 0], size: [4, 0.4, 2], slope: { down: "+x", degrees: 20 } },
        { id: "block", at: [0, 1, -3], size: [2, 2, 2], grip: "ledge" },
        { id: "bough", at: [0, 2.5, 3], size: [3, 0.2, 0.3], grip: "branch" },
        { id: "mist", at: [0, 3, 0], size: [1, 1, 1], solid: false },
      ]),
    );
    expect(t.solids.map((s) => s.id)).toEqual(["floor", "ramp", "block", "bough"]);
    expect(t.water.map((w) => w.id)).toEqual(["pool"]);
    expect(t.slopes.map((s) => [s.id, s.slippery])).toEqual([["ramp", false]]);
    // A ledge has four edges, a branch one axis along its longer side.
    expect(t.grips.filter((g) => g.shape === "block")).toHaveLength(4);
    const bough = t.grips.find((g) => g.shape === "bough")!;
    expect(bough).toMatchObject({ kind: "branch", y: 2.5, a: { x: -1.5, z: 3 }, b: { x: 1.5, z: 3 } });
  });

  it("tilts a slope so its top falls the way it names", () => {
    expect(slopeRotation({ down: "+x", degrees: 30 }).rz).toBeCloseTo(-Math.PI / 6);
    expect(slopeRotation({ down: "-z", degrees: 30 }).rx).toBeCloseTo(-Math.PI / 6);
    for (const down of ["+x", "-x", "+z", "-z"] as const) {
      const t = terrainOf(levelWith([{ id: "ramp", at: [0, 1, 0], size: [4, 0.4, 4], slope: { down, degrees: 25 } }]));
      const s = t.solids[0]!;
      const d = { "+x": [1, 0], "-x": [-1, 0], "+z": [0, 1], "-z": [0, -1] }[down];
      const high = topAt(s, -d[0]!, -d[1]!)!;
      const low = topAt(s, d[0]!, d[1]!)!;
      // Two metres apart along the fall, the top drops by 2 tan 25°.
      expect(high - low).toBeCloseTo(2 * Math.tan((25 * Math.PI) / 180));
      // At the centre, the top is half the box's thickness above its centre, along the tilt.
      expect(topAt(s, 0, 0)).toBeCloseTo(1 + 0.2 / Math.cos((25 * Math.PI) / 180));
    }
  });

  it("finds the ground under a spot, water's depth there, and a slope underfoot", () => {
    const t = terrainOf(
      levelWith([
        { id: "floor", at: [0, -0.5, 0], size: [10, 1, 10] },
        { id: "ramp", at: [-3, 0.5, 0], size: [4, 0.4, 2], slope: { down: "+x", degrees: 20 }, slippery: true },
      ]),
    );
    expect(groundBelow(t, 0, 0, 5)).toBeCloseTo(0);
    expect(groundBelow(t, 0, 0, -1)).toBe(-Infinity);
    expect(waterAt(t, { x: 0, y: 0.5, z: 0 })).toBeNull();
    const ramp = slopeAt(t, { x: -3, y: topAt(t.solids[1]!, -3, 0)!, z: 0 });
    expect(ramp?.id).toBe("ramp");
    expect(ramp?.slippery).toBe(true);
    expect(slopeAt(t, { x: -3, y: 3, z: 0 })).toBeNull();
  });

  it("finds the same ground by squares as by going through every solid", () => {
    const shapes = Array.from({ length: 40 }, (_, i) => ({
      id: `s${i}`,
      // Some end just at a square's edge, some are longer than one, and every third is a slope.
      at: [((i * 7) % 12) - 6 + (i % 2) / 2, (i % 5) / 2, ((i * 5) % 12) - 6] as [number, number, number],
      size: [1 + (i % 4), 0.4, 1 + (i % 3) / 2] as [number, number, number],
      ...(i % 3 === 0 ? { slope: { down: (["+x", "-x", "+z", "-z"] as const)[i % 4]!, degrees: 10 + i } } : {}),
    }));
    const t = terrainOf(levelWith(shapes));
    // Turned ones too, as an object's boxes are.
    const turned = { ...t, solids: t.solids.map((s, i) => (i % 3 === 1 ? { ...s, ry: i / 5 } : s)) };
    for (const { solids, ...rest } of [t, turned]) {
      for (let x = -9; x <= 9; x += 0.25) {
        for (let z = -9; z <= 9; z += 0.25) {
          for (const from of [0.3, 1.1, 9]) {
            const tops = solids.map((s) => topAt(s, x, z)).filter((y) => y !== null && y <= from + 0.05) as number[];
            if (groundBelow({ ...rest, solids }, x, z, from) !== Math.max(-Infinity, ...tops)) throw new Error(`Another ground at ${x}, ${z} from ${from}`);
          }
        }
      }
    }
  });

  it("measures water from its surface down to the ground under it", () => {
    const t = terrainOf(
      levelWith([
        { id: "bank", at: [-3, -0.5, 0], size: [4, 1, 4] },
        { id: "bed", at: [2, -3, 0], size: [6, 1, 4] },
        { id: "shelf", at: [0, -1, 0], size: [2, 1, 4] },
        { id: "pond", at: [2, -1.25, 0], size: [6, 2.5, 4], water: true },
      ]),
    );
    expect(waterAt(t, { x: 0, y: -0.5, z: 0 })?.depth).toBeCloseTo(0.5);
    expect(waterAt(t, { x: 3, y: -1, z: 0 })?.depth).toBeCloseTo(2.5);
    // Above the surface is out of the water.
    expect(waterAt(t, { x: 3, y: 0.1, z: 0 })).toBeNull();
  });

  it("says whether a segment passes through a solid, tilted or not, and whether a box has room", () => {
    const t = terrainOf(
      levelWith([
        { id: "wall", at: [0, 1, 0], size: [0.2, 2, 4] },
        { id: "ramp", at: [5, 0, 0], size: [4, 0.2, 2], slope: { down: "+x", degrees: 30 } },
      ]),
    );
    expect(segmentBlocked(t, { x: -1, y: 1, z: 0 }, { x: 1, y: 1, z: 0 })).toBe(true);
    expect(segmentBlocked(t, { x: -1, y: 2.5, z: 0 }, { x: 1, y: 2.5, z: 0 })).toBe(false);
    expect(segmentBlocked(t, { x: -1, y: 1, z: 0 }, { x: 1, y: 1, z: 0 }, new Set(["wall"]))).toBe(false);
    // Through the tilted ramp, and just above its high end.
    expect(segmentBlocked(t, { x: 4, y: -1, z: 0 }, { x: 4, y: 2, z: 0 })).toBe(true);
    expect(segmentBlocked(t, { x: 3.5, y: 1.4, z: 0 }, { x: 3.5, y: 2, z: 0 })).toBe(false);
    expect(roomFor(t, { x: -0.3, y: 0, z: -0.3 }, { x: 0.3, y: 1.7, z: 0.3 })).toBe(false);
    expect(roomFor(t, { x: 1, y: 0, z: -0.3 }, { x: 1.6, y: 1.7, z: 0.3 })).toBe(true);
  });
});
