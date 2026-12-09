import { describe, expect, it } from "vitest";
import {
  BUILDINGS,
  HERITAGE_YARD,
  TEXTILE_RAIL,
  buildingLogs,
  courseHeight,
  footprint,
  inRect,
  planarity,
  polygonNormal,
  roofHeightAt,
  roofOver,
  roofShape,
  solids,
  toYard,
  wallLogs,
  wallTop,
  yardClearings,
  type Box,
  type BuildingId,
  type LogStyle,
  type Point,
  type Rect,
  type Roof,
  type Wall,
} from "./buildings";

const LOG: LogStyle = { diameter: 0.2, rise: 0.2, overhang: 0.25 };
const ids = Object.keys(BUILDINGS) as BuildingId[];

describe("wallLogs", () => {
  const wall: Wall = { axis: "x", at: 2, from: -3, to: 3, base: 0.3, courses: 8, offset: 0 };

  it("lays one log per course, running past both corners", () => {
    const logs = wallLogs(wall, LOG);
    expect(logs).toHaveLength(8);
    for (const l of logs) {
      expect(l.from).toBeCloseTo(-3.25);
      expect(l.to).toBeCloseTo(3.25);
      expect(l.at).toBe(2);
    }
    expect(logs.map((l) => l.y)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((k) => 0.3 + k * 0.2 + 0.1));
    expect(wallTop(wall, LOG)).toBeCloseTo(0.3 + 7 * 0.2 + 0.2);
  });

  it("sets a crossing wall half a course higher, so the corners interlock", () => {
    const cross: Wall = { ...wall, axis: "z", at: 3, offset: 0.5 };
    expect(courseHeight(cross, LOG, 0) - courseHeight(wall, LOG, 0)).toBeCloseTo(LOG.rise / 2);
  });

  it("ends a log flush where the wall says, as at an open porch", () => {
    const [l] = wallLogs({ ...wall, ends: [true, false] }, LOG);
    expect(l!.from).toBeCloseTo(-3.25);
    expect(l!.to).toBeCloseTo(3);
  });

  it("cuts the courses an opening spans at its sides, and leaves those above and below whole", () => {
    const door = { from: -0.5, to: 0.4, bottom: 0.3, top: 1.4 };
    const logs = wallLogs({ ...wall, openings: [door] }, LOG);
    for (const l of logs) {
      const crosses = l.from < door.to && l.to > door.from;
      if (l.y >= door.bottom && l.y <= door.top) expect(crosses).toBe(false);
      else expect(l.to - l.from).toBeCloseTo(6.5);
    }
    const cut = logs.filter((l) => l.y <= door.top);
    expect(cut.length).toBe(2 * wallLogs(wall, LOG).filter((l) => l.y <= door.top).length);
  });

  it("leaves out a piece too short to be a log", () => {
    const logs = wallLogs({ ...wall, openings: [{ from: -3.2, to: 0, bottom: 0, top: 9 }] }, LOG);
    expect(logs.every((l) => l.from >= 0)).toBe(true);
  });

  it("builds a gable on up to the ridge, each course under the roof", () => {
    const roof: Roof = { cx: 0, cz: 0, length: 7, depth: 5, eave: 1.8, ridge: 4.8, gablet: 1, thatch: 0.1 };
    const gable: Wall = { axis: "z", at: 3, from: -2, to: 2, base: 0.3, courses: 7, offset: 0.5, gable: true };
    const logs = wallLogs(gable, LOG, roof);
    expect(logs.length).toBeGreaterThan(7);
    const above = logs.filter((l) => l.y > wallTop({ ...gable, gable: false }, LOG));
    for (const l of above) {
      for (const z of [l.from, l.to]) expect(l.y + LOG.diameter / 2).toBeLessThanOrEqual(roofHeightAt(roof, 3, z)! + 1e-9);
    }
    // Each course is shorter than the one below it.
    for (let i = 1; i < above.length; i++) expect(above[i]!.to - above[i]!.from).toBeLessThan(above[i - 1]!.to - above[i - 1]!.from);
  });
});

describe("roofShape", () => {
  const base = { cx: 0.5, cz: -0.2, length: 8, depth: 5, eave: 2, ridge: 4.5, thatch: 0.15 };

  for (const [name, gablet] of [
    ["hipped", 0],
    ["hipped with gablets", 0.3],
    ["gabled", 1],
  ] as const) {
    it(`gives a ${name} roof flat faces that face up, over its whole rectangle`, () => {
      const r: Roof = { ...base, gablet };
      const shape = roofShape(r);
      for (const face of shape.faces) {
        expect(face.length).toBeGreaterThanOrEqual(3);
        expect(planarity(face)).toBeLessThan(1e-9);
        expect(polygonNormal(face)[1]).toBeGreaterThan(0);
      }
      // The faces cover the rectangle: their area seen from above is its area.
      const area = shape.faces.reduce((sum, f) => sum + polygonNormal(f)[1] / 2, 0);
      expect(area).toBeCloseTo(r.length * r.depth);
      expect(shape.ridge[0][1]).toBe(r.ridge);
      expect(shape.eaves.every(([a, b]) => a[1] === r.eave && b[1] === r.eave)).toBe(true);
    });
  }

  it("has hips and no gables when hipped, gables and no hips when gabled", () => {
    const hip = roofShape({ ...base, gablet: 0 });
    expect(hip.hips).toHaveLength(4);
    expect(hip.gables).toHaveLength(0);
    expect(hip.eaves).toHaveLength(4);
    const gable = roofShape({ ...base, gablet: 1 });
    expect(gable.hips).toHaveLength(0);
    expect(gable.gables).toHaveLength(2);
    expect(gable.verges).toHaveLength(4);
    expect(gable.eaves).toHaveLength(2);
    const both = roofShape({ ...base, gablet: 0.3 });
    expect(both.hips).toHaveLength(4);
    expect(both.gables).toHaveLength(2);
    // A gablet's base stands up the hip, at the share of the rise its width leaves.
    const [, , apex] = both.gables[0]!;
    expect(apex![1]).toBe(base.ridge);
    expect(both.gables[0]![0]![1]).toBeCloseTo(base.eave + (base.ridge - base.eave) * 0.7);
  });

  it("knows how high its underside is over a point, and nothing outside it", () => {
    const r: Roof = { ...base, gablet: 0 };
    expect(roofHeightAt(r, r.cx, r.cz)).toBeCloseTo(r.ridge);
    expect(roofHeightAt(r, r.cx, r.cz + r.depth / 2)).toBeCloseTo(r.eave);
    expect(roofHeightAt(r, r.cx + r.length / 2, r.cz)).toBeCloseTo(r.eave);
    expect(roofHeightAt(r, r.cx + r.length, r.cz)).toBeNull();
  });
});

describe("roofOver", () => {
  it("sits as low as the logs let it, clearing every one of them", () => {
    const walls: Wall[] = [
      { axis: "x", at: -2, from: -3, to: 3, base: 0.3, courses: 9, offset: 0 },
      { axis: "x", at: 2, from: -3, to: 3, base: 0.3, courses: 9, offset: 0 },
      { axis: "z", at: -3, from: -2, to: 2, base: 0.3, courses: 8, offset: 0.5 },
      { axis: "z", at: 3, from: -2, to: 2, base: 0.3, courses: 8, offset: 0.5 },
    ];
    const roof = roofOver(walls, LOG, { overhang: 0.6, pitch: 1, gablet: 0, thatch: 0.1, clearance: 0.05 });
    expect(roof.length).toBeCloseTo(7.2);
    expect(roof.depth).toBeCloseTo(5.2);
    expect(roof.ridge - roof.eave).toBeCloseTo(2.6);
    let tightest = Infinity;
    for (const w of walls) {
      for (const l of wallLogs(w, LOG)) {
        for (const along of [l.from, l.to]) {
          for (const side of [-0.1, 0.1]) {
            const [x, z] = l.axis === "x" ? [along, l.at + side] : [l.at + side, along];
            tightest = Math.min(tightest, roofHeightAt(roof, x, z)! - (l.y + 0.1));
          }
        }
      }
    }
    expect(tightest).toBeCloseTo(0.05);
  });
});

describe("the buildings", () => {
  for (const id of ids) {
    const b = BUILDINGS[id];

    it(`${id}: keeps every log under its roof, log gables and corners included`, () => {
      for (const l of buildingLogs(b)) {
        for (const along of [l.from, l.to]) {
          const [x, z] = l.axis === "x" ? [along, l.at] : [l.at, along];
          const roof = roofHeightAt(b.roof, x, z);
          expect(roof, `log at ${l.axis}=${l.at}, ${along}, height ${l.y}`).not.toBeNull();
          expect(l.y + b.log.diameter / 2).toBeLessThanOrEqual(roof! + 1e-9);
        }
      }
    });

    it(`${id}: leaves its doors and windows open, and stands its doors on the ground or a floor`, () => {
      const logs = buildingLogs(b);
      for (const p of [...b.doors, ...b.windows]) {
        for (const l of logs.filter((l) => l.axis === p.axis && l.at === p.at)) {
          const inside = l.y > p.bottom && l.y < p.top;
          if (inside) expect(l.from >= p.to - 1e-9 || l.to <= p.from + 1e-9, `${id} ${l.y}`).toBe(true);
        }
      }
      for (const d of b.doors.filter((d) => d.bottom < 1)) {
        const wall = b.walls.find((w) => w.axis === d.axis && w.at === d.at)!;
        expect(d.bottom).toBeCloseTo(wall.base);
      }
      // A door fills its opening up to the log over it, leaving no slit to see through.
      for (const d of b.doors) {
        const over = logs.filter((l) => l.axis === d.axis && l.at === d.at && l.from < d.to && l.to > d.from && l.y > d.top);
        const lowest = Math.min(...over.map((l) => l.y - b.log.diameter / 2));
        expect(d.top, `${id} door at ${d.bottom}`).toBeGreaterThanOrEqual(lowest);
      }
    });

    it(`${id}: is solid where its walls are, and its roof reaches past them`, () => {
      const f = footprint(b);
      for (const s of solids(b)) {
        expect(s.min[0]).toBeGreaterThanOrEqual(f.minX);
        expect(s.max[0]).toBeLessThanOrEqual(f.maxX);
        expect(s.max[1]).toBeLessThan(b.roof.ridge);
      }
      expect(b.roof.eave).toBeGreaterThan(1.4);
    });

    it(`${id}: keeps its doors closed to colliders, and its floors and stones solid underfoot`, () => {
      const all = solids(b);
      const inside = (p: Point) => all.some((s) => s.min.every((m, i) => m <= p[i]!) && s.max.every((m, i) => m >= p[i]!));
      // The doors Elli could reach: those on the ground or a floor, not the granary's loft door.
      for (const d of b.doors.filter((d) => d.bottom < 1)) {
        const mid = (d.from + d.to) / 2;
        const y = (d.bottom + d.top) / 2;
        expect(inside(d.axis === "x" ? [mid, y, d.at] : [d.at, y, mid])).toBe(true);
      }
      for (const f of b.floors) expect(inside([(f.min[0] + f.max[0]) / 2, f.max[1], (f.min[2] + f.max[2]) / 2])).toBe(true);
      for (const s of b.stones) expect(inside(s.at)).toBe(true);
    });
  }

  it("leaves Elli room to walk into the farmhouse's gallery, between its post and the front wall", () => {
    const b = BUILDINGS.heritage_farmhouse;
    const long = b.walls.filter((w) => w.axis === "x");
    const front = long.find((w) => w.at === Math.max(...long.map((v) => v.at)))!;
    const gap = front.openings!.find((o) => o.bottom <= front.base && o.top > 10)!;
    const post = b.boards.reduce((p, q) => (q.max[1] > p.max[1] ? q : p));
    const floor = b.floors[0]!;
    // Elli as a box as wide as her capsule, standing on the gallery's floor, in the way in.
    const elli: Box = { min: [post.max[0], floor.max[1] + 0.02, front.at - 0.28], max: [gap.to, floor.max[1] + 1.66, front.at + 0.28] };
    expect(elli.max[0] - elli.min[0]).toBeGreaterThan(0.6);
    const overlaps = (s: Box) => s.min.every((m, i) => m < elli.max[i]!) && s.max.every((m, i) => m > elli.min[i]!);
    expect(solids(b).filter(overlaps)).toEqual([]);
  });

  it("are the size of the buildings their sources show", () => {
    const size = (id: BuildingId) => {
      const f = footprint(BUILDINGS[id]);
      return { w: f.maxX - f.minX, d: f.maxZ - f.minZ, h: BUILDINGS[id].roof.ridge };
    };
    // A farmhouse of about 10 by 6 m, a granary of about 5 by 4 and a low sauna.
    expect(size("heritage_farmhouse").w).toBeGreaterThan(10);
    expect(size("heritage_farmhouse").w).toBeLessThan(12);
    expect(size("heritage_granary").w).toBeLessThan(6.5);
    expect(size("heritage_sauna").h).toBeLessThan(size("heritage_granary").h);
    expect(size("heritage_granary").h).toBeLessThan(size("heritage_farmhouse").h);
  });

  it("turns each so its entrance faces +z", () => {
    for (const id of ids) {
      const b = BUILDINGS[id];
      const door = b.doors[0]!;
      const at = { x: 0, z: 0, rotation: b.front };
      // A point just outside the door, on the side it faces, lies towards +z once turned.
      const out = door.axis === "x" ? [(door.from + door.to) / 2, door.at + door.facing] : [door.at + door.facing, (door.from + door.to) / 2];
      const inside = door.axis === "x" ? [(door.from + door.to) / 2, door.at - door.facing] : [door.at - door.facing, (door.from + door.to) / 2];
      expect(toYard(at, out[0]!, out[1]!)[1]).toBeGreaterThan(toYard(at, inside[0]!, inside[1]!)[1]);
    }
  });
});

describe("the yard of ?heritage", () => {
  const placed = ids.map((id) => ({ id, f: footprint(BUILDINGS[id], HERITAGE_YARD[id]) }));
  const overlaps = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

  it("stands the buildings apart, behind the side lane and inside the playable area", () => {
    for (const a of placed) {
      // The side view's lane runs along z = 0; the forest keeps clear from z = -2.6.
      expect(a.f.maxZ, a.id).toBeLessThan(-2.6);
      expect(a.f.minZ).toBeGreaterThan(-25);
      expect(Math.max(Math.abs(a.f.minX), Math.abs(a.f.maxX))).toBeLessThan(33);
      // Clear of the clearing, its camp and its scene spots, which lie within 10 m of the middle.
      expect(Math.min(Math.abs(a.f.minX), Math.abs(a.f.maxX))).toBeGreaterThan(10);
      for (const b of placed) if (a !== b) expect(overlaps(a.f, b.f)).toBe(false);
    }
  });

  it("clears the forest round each building, and puts the textile rail in the clear", () => {
    const clearings = yardClearings();
    for (const { f } of placed) expect(clearings.some((c) => inRect(c, f.minX, f.minZ) && inRect(c, f.maxX, f.maxZ))).toBe(true);
    expect(TEXTILE_RAIL.z).toBeGreaterThan(-2.6);
    for (const { f } of placed) expect(inRect(f, TEXTILE_RAIL.x, TEXTILE_RAIL.z)).toBe(false);
  });

  it("turns a building's frame into the yard's", () => {
    expect(toYard({ x: 1, z: 2, rotation: 0 }, 3, 4)).toEqual([4, 6]);
    const [x, z] = toYard({ x: 0, z: 0, rotation: -Math.PI / 2 }, 1, 0);
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(1);
  });
});
