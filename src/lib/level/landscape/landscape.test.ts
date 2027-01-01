// The country drawn over the invented country road: true to what Elli walks on, out of the camera's
// way, and the same on every load.
import { describe, expect, it } from "vitest";
import { presetFor, showsClearSky } from "../../atmosphere";
import { Box3, Color } from "three";
import { TIMES_OF_DAY, type TimeOfDay } from "../../timeOfDay";
import { body } from "../../traversal/body";
import { groundBelow, terrainOf } from "../../traversal/terrain";
import type { LevelModule } from "../contract";
import road from "../fixtures/country-road.level";
import yard from "../fixtures/practice-yard.level";
import { shade } from "../light";
import { hiddenBy, occluders } from "../occlusion";
import { startLevel } from "../state";
import { shotAt, shotPose } from "../turns";
import { validateLevel } from "../validate";
import { LAND_KINDS, PLANT_IDS, type BorderDef, type PlantId } from "./contract";
import { LAND, landOf, landShapes, type Land } from "./land";
import { smoothLine, stretch, track } from "./lines";
import { landPieces, waterSheets } from "./mesh";
import { bordersOf, reachedOf, spotsOf } from "./borders";
import { crownsOf, FITS, formOf, fringeOf, isInSnow, isTree, isUndergrowth, PLANTS, plantsOf, roadStonesOf, standingOf, TUFT, tuftsOf, type Plant } from "./planting";
import { aboveOf, airOf, lookOf, opensOnto, platesOf } from "./looks";
import { winterShapes } from "../../../world/landscape/winterPlants";

const land = landOf(road)!;
const pieces = landPieces(land);
const plants = plantsOf(road, land);

/** Every spot of a grid where Elli can stand, with the location the camera is in and the ground's height. */
function* spots(step: number): Generator<{ x: number; z: number; y: number; location: string }> {
  for (const l of road.locations) {
    const zs = l.view === "side" ? [l.lane ?? 0] : Array.from({ length: Math.floor((l.area.z[1] - l.area.z[0]) / step) + 1 }, (_, i) => l.area.z[0] + i * step);
    for (let x = l.area.x[0] + 0.1; x < l.area.x[1]; x += step) {
      for (const z of zs) {
        const y = land.walked(x, z);
        if (y !== null) yield { x, z, y, location: l.id };
      }
    }
  }
}
/** Where the camera stands with Elli standing at a spot. */
const eyeAt = (s: { x: number; z: number; y: number; location: string }) => shotPose(shotAt(road, s.location, s), { x: s.x, y: s.y + body.center, z: s.z }).position;

describe("a line", () => {
  const line = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10, y: 2 }];
  it("runs through its spots, with its corners rounded off", () => {
    const points = smoothLine(line);
    for (const s of line) expect(points.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1e-6)).toBe(true);
    for (let i = 1; i < points.length; i++) expect(Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z)).toBeLessThan(0.9);
    expect(points[points.length - 1]!.y).toBe(2);
  });
  it("knows how far a point is, and on which side", () => {
    const t = track([{ x: 0, z: 0 }, { x: 20, z: 0 }], 3);
    expect(t.near(5, 1)).toMatchObject({ away: expect.closeTo(1), side: expect.closeTo(1) });
    expect(t.near(5, -2)!.side).toBeCloseTo(-2);
    expect(t.near(5, 4)).toBeNull();
    expect(t.length).toBeCloseTo(20);
  });
});

describe("a stretch of ground", () => {
  it("holds what is picked in it, and tells how deep in it a point is", () => {
    for (const r of [{ x: [0, 8], z: [2, 5] } as const, { at: { x: 3, z: 3 }, radius: 4 }, { line: [{ x: 0, z: 0 }, { x: 12, z: 0 }], width: 2 }]) {
      const s = stretch(r as Parameters<typeof stretch>[0]);
      for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
        const p = s.pick(i / 10, j / 10);
        expect(s.inside(p.x, p.z)).toBeGreaterThan(-0.01);
      }
      expect(s.inside(60, 60)).toBeLessThan(0);
      expect(s.size).toBeGreaterThan(20);
    }
  });
});

describe("the land", () => {
  it("is there only for a level that asks for it, and draws its shapes in place of their boxes", () => {
    expect(landOf(yard)).toBeNull();
    expect(landShapes(yard).size).toBe(0);
    expect([...landShapes(road)]).toEqual(expect.arrayContaining(["first-rise", "bank", "pond", "west-end", "birch"]));
  });

  it("is within 3 cm of what is walked on, wherever Elli can stand", () => {
    const terrain = terrainOf(road);
    let looked = 0;
    let most = 0;
    for (const p of pieces) {
      for (let i = 0; i < p.indices.length; i += 3) {
        const at = [0, 1, 2].map((k) => p.indices[i + k]! * 3);
        const mid = (k: number) => (p.positions[at[0]! + k]! + p.positions[at[1]! + k]! + p.positions[at[2]! + k]!) / 3;
        const [x, y, z] = [mid(0), mid(1), mid(2)];
        const walked = land.walked(x, z);
        if (walked === null || land.loose(x, z) > 0 || p.normals[at[0]! + 1] === 0) continue;
        // A skirt's own triangles stand upright.
        if (new Set(at.map((a) => p.positions[a])).size === 1) continue;
        // Out from a higher step by less than her body keeps, its side runs down, as her round foot rides up it.
        if ([-1, 0, 1].some((a) => [-1, 0, 1].some((b) => (land.walked(x + a * 0.2, z + b * 0.2) ?? -9) > walked + LAND.step + 0.006))) continue;
        looked++;
        most = Math.max(most, Math.abs(y - walked));
        expect(walked).toBeCloseTo(groundBelow(terrain, x, z, walked + 0.05), 4);
      }
    }
    expect(looked).toBeGreaterThan(3000);
    expect(most).toBeLessThan(LAND.true);
  });

  it("never rises over a step's own edge, nor between the camera and Elli's feet", () => {
    for (const s of spots(1)) {
      const eye = eyeAt(s);
      for (let t = 0.08; t < 1; t += 0.05) {
        const [x, z] = [s.x + (eye.x - s.x) * t, s.z + (eye.z - s.z) * t];
        // What she walks on is the level's own.
        if (land.loose(x, z) < 1) continue;
        expect(land.height(x, z), `${s.location} ${s.x.toFixed(1)}, ${s.z.toFixed(1)} at ${t.toFixed(2)}`).toBeLessThan(s.y + (eye.y - s.y) * t + 0.06);
      }
    }
  });

  it("goes on without a cut edge as far as any view reaches", () => {
    for (const p of pieces) for (const v of p.positions) expect(Number.isFinite(v)).toBe(true);
    for (const s of spots(4)) {
      expect(s.x - land.extent.x[0]).toBeGreaterThan(80);
      expect(land.extent.x[1] - s.x).toBeGreaterThan(80);
      expect(s.z - land.extent.z[0]).toBeGreaterThan(80);
      expect(land.extent.z[1]).toBeGreaterThan(eyeAt(s).z);
    }
  });

  it("is of the kinds the level says, and goes over from one into the next", () => {
    const share = (x: number, z: number, kind: (typeof LAND_KINDS)[number]) => land.kinds(x, z)[LAND_KINDS.indexOf(kind)]!;
    expect(share(25, 0, "road")).toBeGreaterThan(0.9);
    expect(share(25, 2.6, "meadow")).toBeGreaterThan(0.9);
    expect(share(41, 2.2, "stream-bed")).toBeGreaterThan(0.9);
    expect(share(0, -30, "forest")).toBeGreaterThan(0.9);
    for (const [x, z] of [[25, 0], [41, -2], [94, 8], [-50, -40], [120, 20]] as const) expect(land.kinds(x, z).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
  });

  it("draws a forest lake's dark water apart from clear water", () => {
    const water = road.landscape!.water!;
    expect(waterSheets(land).some((w) => w.dark)).toBe(false);
    const dark: LevelModule = { ...road, landscape: { ...road.landscape!, water: water.map((w, i) => (i === 0 ? { ...w, dark: true } : w)) } };
    expect(waterSheets(landOf(dark)!).map((w) => w.dark)).toEqual(water.map((_, i) => i === 0));
  });

  it("has water only over land that lies under it", () => {
    expect(land.water(94, 10)).toBeCloseTo(-0.12);
    expect(land.water(94, 22)).toBeCloseTo(-0.12);
    expect(land.water(94, 0)).toBeNull();
    expect(waterSheets(land).every((w) => w.indices.length > 0)).toBe(true);
  });

  it("leaves a gap where a made place draws its own ground", () => {
    const gapped: LevelModule = { ...road, landscape: { ...road.landscape!, gaps: [{ x: [84, 90], z: [-6, 0] }] } };
    const g = landOf(gapped)!;
    for (const p of landPieces(g)) {
      for (let i = 0; i < p.indices.length; i += 3) {
        const mid = (k: number) => [0, 1, 2].reduce((s, n) => s + p.positions[p.indices[i + n]! * 3 + k]!, 0) / 3;
        expect(mid(0) > 84.01 && mid(0) < 89.99 && mid(2) > -5.99 && mid(2) < -0.01).toBe(false);
      }
    }
  });
});

describe("a bank and a road on an invented heath", () => {
  /** A bed a metre down to -x of 0, a bank beyond it, and a lane along their middle. */
  const heath = (roads: NonNullable<LevelModule["landscape"]>["roads"] = []): LevelModule => ({
    ...road,
    locations: [{ id: "heath", name: "heath", kind: "exterior", view: "side", lane: 0, area: { x: [-12, 12], z: [-7, 7] } }],
    buildings: [],
    turns: [],
    actors: [],
    objects: [],
    shapes: [
      { id: "bed", at: [-6, -1.5, 0], size: [12, 1, 14], colour: "#555555" },
      { id: "bank", at: [6, -0.5, 0], size: [12, 1, 14], colour: "#555555" },
    ],
    landscape: { ground: [{ shapes: ["bed"], of: "stream-bed" }, { shapes: ["bank"], of: "meadow" }], roads },
  });

  it("lets a bank's edge wander and slide out where nobody stands, and keeps it by her lane", () => {
    const here = landOf(heath())!;
    /** Where the side of the bank is half-way down, at a place along it. */
    const edgeAt = (z: number) => {
      for (let x = 1.2; x > -2; x -= 0.02) if (here.height(x, z) < -0.5) return x;
      return NaN;
    };
    const free = Array.from({ length: 17 }, (_, i) => edgeAt(-6 + i * 0.2));
    expect(Math.max(...free) - Math.min(...free)).toBeGreaterThan(0.35);
    for (const x of free) expect(Math.abs(x)).toBeLessThan(1.1);
    for (let z = -LAND.lane + 0.05; z < LAND.lane; z += 0.1) {
      expect(edgeAt(z)).toBeGreaterThan(-LAND.bank);
      expect(edgeAt(z)).toBeLessThanOrEqual(0);
      expect(Math.abs(here.height(0.05, z))).toBeLessThan(LAND.true);
      expect(Math.abs(here.height(-LAND.bank - 0.02, z) + 1)).toBeLessThan(LAND.true);
    }
  });

  it("keeps the bed's stones off its bank", () => {
    const here = landOf(heath())!;
    for (let x = 0.1; x < 2; x += 0.2) for (let z = -5; z <= 5; z += 0.5) expect(here.kinds(x, z)[LAND_KINDS.indexOf("stream-bed")]).toBeLessThan(0.01);
  });

  it("runs one road's ruts on into the next, and past a footpath, but not through a road that crosses", () => {
    const ruts = (more: NonNullable<LevelModule["landscape"]>["roads"] & object) => {
      const here = landOf(heath([{ line: [{ x: 1, z: 0 }, { x: 6, z: 0 }], width: 2.4 }, ...more]))!;
      return Array.from({ length: 21 }, (_, i) => here.way(4 + i * 0.2, 0)?.ruts ?? 0);
    };
    expect(Math.min(...ruts([{ line: [{ x: 6, z: 0 }, { x: 11, z: 0.2 }], width: 2.4 }]))).toBe(1);
    expect(Math.min(...ruts([{ line: [{ x: 6, z: 0 }, { x: 11, z: 0 }], width: 2.4 }, { line: [{ x: 7, z: 0 }, { x: 7, z: 5 }], width: 0.8 }]))).toBe(1);
    expect(Math.min(...ruts([{ line: [{ x: 5, z: -5 }, { x: 5, z: 5 }], width: 2.4 }]))).toBeLessThan(0.05);
  });
});

describe("a wood's floor by an invented lake", () => {
  /** Moss as far as x of 10, seen from above, and beyond it a shore in three strips that runs down into a lake. Each strip ends 0.4 m further out than the last. */
  const bank = 10;
  const ends = [13, 13.4, 13.8];
  const wide = 4;
  const strip = (i: number): NonNullable<LevelModule["shapes"]>[number] => {
    const [run, fall] = [ends[i]! - bank, 0.9];
    const angle = Math.atan2(fall, run);
    const long = Math.hypot(run, fall);
    // Its top's middle is half-way down the slope, and its own middle under that by half its thickness.
    const at = [bank + run / 2 - 0.25 * Math.sin(angle), -fall / 2 - 0.25 * Math.cos(angle), -4 + i * wide] as const;
    return { id: `strip-${i}`, at, size: [long, 0.5, wide], colour: "#555555", slope: { down: "+x", degrees: (angle * 180) / Math.PI } };
  };
  const wood = (smooth?: boolean): LevelModule => ({
    ...road,
    locations: [{ id: "wood", name: "wood", kind: "exterior", view: "iso", area: { x: [-10, 18], z: [-6, 6] } }],
    buildings: [],
    turns: [],
    actors: [],
    objects: [],
    shapes: [
      { id: "floor", at: [0, -0.5, 0], size: [20, 1, 12], colour: "#555555" },
      { id: "bed", at: [14, -1.4, 0], size: [8, 1, 12], colour: "#555555" },
      { id: "stone", at: [-4, 0.3, 2], size: [1, 0.6, 1], colour: "#555555" },
      { id: "lake", at: [14, -0.6, 0], size: [8, 0.9, 12], colour: "#555555", solid: false, water: true },
      ...[0, 1, 2].map(strip),
    ],
    landscape: {
      ground: [{ shapes: ["floor"], of: "moss" }, { shapes: ["bed"], of: "mud" }, { shapes: ["strip-0", "strip-1", "strip-2"], of: "mud", ...(smooth === undefined ? {} : { smooth }) }],
      water: [{ shape: "lake" }],
      standing: [{ shapes: ["stone"], of: "stone" }],
      planting: [
        { in: { x: [-10, 10], z: [-6, 6] }, density: 60, mix: { "low-shrub": 3, "moss-cushion": 2, fern: 1, bush: 2, stone: 2 } },
        { in: { x: [10, 18], z: [-6, 6] }, density: 200, mix: { sedge: 3, "lily-pads": 1 } },
      ],
    },
  });
  const module = wood(true);
  const here = landOf(module)!;
  const grown = plantsOf(module, here);

  it("is a level that holds together", () => {
    expect(validateLevel(module).problems.filter((i) => i.code === "bad-landscape")).toEqual([]);
    const wrong = { ...module, landscape: { ...module.landscape!, ground: [{ shapes: ["floor"], of: "moss", smooth: "yes" }] } } as unknown as LevelModule;
    expect(validateLevel(wrong).problems.filter((i) => i.code === "bad-landscape").length).toBeGreaterThan(0);
  });

  it("has undergrowth where she walks, and nothing else there", () => {
    const inPlay = grown.filter((p) => here.loose(p.x, p.z) <= 0);
    for (const id of ["low-shrub", "moss-cushion", "fern"] as const) expect(inPlay.filter((p) => p.id === id).length, id).toBeGreaterThan(0);
    for (const p of inPlay) expect(isUndergrowth(p.id), p.id).toBe(true);
  });

  it("hides no more of her than her legs to the knee", () => {
    for (const id of PLANT_IDS) if (isUndergrowth(id)) expect(PLANTS[id].tall * 1.25, id).toBeLessThan(0.65);
  });

  it("has sedge only in the shallows and up the shore, and lily pads flat on deeper water", () => {
    const [sedge, pads] = [grown.filter((p) => p.id === "sedge"), grown.filter((p) => p.id === "lily-pads")];
    expect(sedge.length).toBeGreaterThan(5);
    expect(pads.length).toBeGreaterThan(0);
    for (const p of sedge) expect(here.height(p.x, p.z)).toBeGreaterThan((here.water(p.x, p.z) ?? -Infinity) - 0.17);
    for (const p of pads) {
      expect(here.water(p.x, p.z)! - here.height(p.x, p.z)).toBeGreaterThan(0.34);
      expect(Math.abs(p.y - here.water(p.x, p.z)!)).toBeLessThan(0.03);
      expect(Math.hypot(...p.lean)).toBe(0);
    }
  });

  it("grows moss over a stone that lies in it, and over none on other ground", () => {
    expect(standingOf(module, here).map((p) => p.mossy)).toEqual([true]);
    const bare: LevelModule = { ...module, landscape: { ...module.landscape!, ground: [{ shapes: ["floor"], of: "forest" }, ...module.landscape!.ground.slice(1)] } };
    expect(standingOf(bare, landOf(bare)!).map((p) => p.mossy ?? false)).toEqual([false]);
  });

  it("draws the strips of a smooth shore as one slope, which stays by what is walked on", () => {
    /** The highest step from one point of the shore to the next, 2 cm along it. */
    const step = (land: Land) => {
      let most = 0;
      for (let z = -5; z < 5; z += 0.02) most = Math.max(most, Math.abs(land.walked(12.5, z + 0.02)! - land.walked(12.5, z)!));
      return most;
    };
    expect(step(landOf(wood())!)).toBeGreaterThan(0.05);
    expect(step(here)).toBeLessThan(0.005);
    // In the middle of each strip it is that strip.
    for (const i of [0, 1, 2]) expect(here.walked(12, -4 + i * wide)!).toBeCloseTo(landOf(wood())!.walked(12, -4 + i * wide)!, 3);
  });

  describe("with a shore of peat", () => {
    /** The same lake, drawn up to a hand under the floor's height, with grass on the land that the peat lies over. */
    const surface = -0.1;
    const shored = (shore: (typeof LAND_KINDS)[number]): LevelModule => ({
      ...module,
      shapes: module.shapes!.map((s) => (s.id === "lake" ? { ...s, at: [14, surface - 0.45, 0] as const } : s)),
      landscape: { ...module.landscape!, ground: [{ shapes: ["floor", "strip-0", "strip-1", "strip-2"], of: "meadow" }, { shapes: ["bed"], of: shore }], water: [{ shape: "lake", shore, dark: true }] },
    });
    const peaty = shored("peat");
    const land = landOf(peaty)!;
    const share = (x: number, z: number) => land.kinds(x, z)[LAND_KINDS.indexOf("peat")]!;
    const along = Array.from({ length: 56 }, (_, i) => -5.5 + i * 0.2);

    it("is a level that holds together, and peat is named among the kinds where one is wrong", () => {
      expect(validateLevel(peaty).problems.filter((i) => i.code === "bad-landscape")).toEqual([]);
      const wrong = validateLevel(shored("turf" as "peat")).problems.filter((i) => i.code === "bad-landscape");
      expect(wrong.map((i) => i.path)).toContain("landscape.water[0].shore");
      expect(wrong[0]!.message).toContain("peat");
    });

    it("is bare under the water, and overgrown up the bank to no straight line", () => {
      for (const z of along) {
        expect(share(11.6, z), `${z}`).toBeGreaterThan(0.95);
        expect(share(8.5, z), `${z}`).toBeLessThan(0.01);
      }
      // Half-way up from the water, one place is bare and another grown over.
      const half = along.map((z) => share(10.15, z));
      expect(Math.max(...half) - Math.min(...half)).toBeGreaterThan(0.5);
      for (const z of along) expect(land.kinds(10.15, z).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
    });

    it("tells the drawing how low it lies, and never that it is wet, which shines", () => {
      let [lowest, highest] = [1, 0];
      for (const p of landPieces(land)) {
        for (let i = 0; i < p.positions.length / 3; i++) {
          expect(p.kindsB[i * 4 + 3]).toBe(0);
          const [x, y, z] = p.positions.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number];
          if (x > 10 && x < 17 && Math.abs(z) < 6 && y < surface) lowest = Math.min(lowest, p.peat![i * 2 + 1]!);
          if (x < 8) highest = Math.max(highest, p.peat![i * 2 + 1]!);
        }
      }
      expect([lowest, highest]).toEqual([1, 0]);
    });

    it("costs a level without any nothing, and leaves its wet shores as they were", () => {
      const muddy = landPieces(landOf(shored("mud"))!);
      expect(muddy.every((p) => p.peat === null)).toBe(true);
      expect(muddy.some((p) => p.kindsB.some((v, i) => i % 4 === 3 && v > 200))).toBe(true);
      expect(pieces.every((p) => p.peat === null)).toBe(true);
    });

    it("has no short grass on it, and grass by it", () => {
      const { data, count } = tuftsOf(peaty, land);
      const by = Array.from({ length: count }, (_, i) => ({ x: data[i * TUFT]!, z: data[i * TUFT + 2]! })).filter((t) => Math.abs(t.z) < 6);
      expect(by.filter((t) => t.x > 8 && t.x < 10).length).toBeGreaterThan(20);
      for (const t of by) expect(share(t.x, t.z), `${t.x}, ${t.z}`).toBeLessThan(0.999);
    });
  });
});

describe("an invented country under snow", () => {
  const { landscape } = road;
  /** The country road in winter: all of its ground snow, but a patch of bare forest floor. */
  const winter: LevelModule = {
    ...road,
    landscape: {
      ...landscape!,
      around: "snow",
      ground: landscape!.ground.map((g) => ({ ...g, of: g.of === "meadow" ? "snow" : g.of })),
      patches: [{ of: "forest", in: { at: { x: 8, z: -9 }, radius: 3 } }],
    },
  };
  const white = landOf(winter)!;
  const [SNOW, ROAD, FOREST] = (["snow", "road", "forest"] as const).map((k) => LAND_KINDS.indexOf(k)) as [number, number, number];

  it("is a level that holds together", () => {
    expect(validateLevel(winter).problems).toEqual([]);
  });

  it("is snow right through a road over it, which is a trodden lane and no sand", () => {
    for (let x = 1; x < 34; x += 0.7) {
      const k = white.kinds(x, 0.2);
      expect(k[SNOW]).toBeGreaterThan(0.95);
      expect(k[ROAD]).toBeLessThan(0.05);
      expect(white.way(x, 0.2)).not.toBeNull();
      expect(white.way(x, 0.2)!.grown).toBe(0);
    }
  });

  it("is sand there as soon as a level says so", () => {
    const [first, ...rest] = landscape!.roads!;
    const sanded = landOf({ ...winter, landscape: { ...winter.landscape!, roads: [{ ...first!, of: "road" }, ...rest] } })!;
    expect(sanded.kinds(5, 0)[ROAD]).toBeGreaterThan(0.8);
  });

  it("has no grass and no road stones on it", () => {
    const { data, count } = tuftsOf(winter, white);
    expect(count).toBeLessThan(tuftsOf(road, land).count / 20);
    for (let i = 0; i < count; i++) expect(white.kinds(data[i * TUFT]!, data[i * TUFT + 2]!)[SNOW]).toBeLessThan(0.97);
    for (const s of roadStonesOf(white)) expect(white.kinds(s.x, s.z)[SNOW]).toBeLessThanOrEqual(0.3);
  });

  it("meets other ground in a broken edge, not a round one", () => {
    const edge = Array.from({ length: 72 }, (_, i) => {
      const a = (i / 72) * Math.PI * 2;
      let r = 0;
      while (r < 6 && white.kinds(8 + Math.cos(a) * r, -9 + Math.sin(a) * r)[FOREST]! > 0.5) r += 0.02;
      return r;
    });
    expect(Math.max(...edge) - Math.min(...edge)).toBeGreaterThan(0.25);
  });

  it("lies as near to what is walked on as other land does", () => {
    for (const s of spots(0.9)) expect(Math.abs(white.height(s.x, s.z) - land.height(s.x, s.z))).toBeLessThan(0.02);
  });

  it("tells the drawing where it is and where it is trodden, and costs a level without any nothing", () => {
    expect(pieces.every((p) => p.snow === null)).toBe(true);
    let trodden = 0;
    for (const p of landPieces(white)) {
      expect(p.snow).toHaveLength((p.positions.length / 3) * 2);
      for (let i = 0; i < p.snow!.length; i += 2) if (p.snow![i]! > 0.9 && p.snow![i + 1]! < 0) trodden++;
    }
    expect(trodden).toBeGreaterThan(500);
  });
});

describe("what is planted", () => {
  it("is the same on every load, and other with another seed", () => {
    expect(plantsOf(road, land)).toEqual(plants);
    const other: LevelModule = { ...road, landscape: { ...road.landscape!, seed: 8 } };
    expect(plantsOf(other, landOf(other)!)).not.toEqual(plants);
  });

  it("has some of everything the level names", () => {
    const named = new Set(road.landscape!.planting!.flatMap((p) => Object.keys(p.mix)));
    for (const id of PLANT_IDS) if (named.has(id)) expect(plants.filter((p) => p.id === id).length, id).toBeGreaterThan(0);
  });

  it("keeps off roads, water and Elli's ground, and stands on the land", () => {
    for (const p of plants) {
      expect(land.loose(p.x, p.z), p.id).toBeGreaterThan(0.1);
      const way = land.way(p.x, p.z);
      if (way) expect(Math.abs(way.side), p.id).toBeGreaterThan(way.half);
      if (p.id !== "reeds") expect(land.water(p.x, p.z)).toBeNull();
      expect(p.y).toBeLessThanOrEqual(land.height(p.x, p.z));
      expect(p.y).toBeGreaterThan(land.height(p.x, p.z) - 0.3);
    }
  });

  /** Whether the line from `eye` to `to` passes through a plant's crown or trunk, as an upright post of its size. */
  const hides = (eye: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }, r: number, tall: number) => {
    const [dx, dy, dz] = [to.x - eye.x, to.y - eye.y, to.z - eye.z];
    const long = dx * dx + dz * dz;
    const t = ((p.x - eye.x) * dx + (p.z - eye.z) * dz) / long;
    if (t <= 0 || t >= 1) return false;
    if (Math.hypot(eye.x + dx * t - p.x, eye.z + dz * t - p.z) > r) return false;
    return eye.y + dy * t < p.y + tall;
  };

  it("never stands between the camera and Elli, wherever she is", () => {
    const tall = plants.filter((p) => land.loose(p.x, p.z) < 20);
    for (const s of spots(2)) {
      const eye = eyeAt(s);
      const feet = { x: s.x, y: s.y + 0.1, z: s.z };
      for (const p of tall) expect(hides(eye, feet, p, PLANTS[p.id].spread * p.size[0] * 0.5, PLANTS[p.id].shoulder * p.size[1]), `${p.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} hides ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBe(false);
    }
  });

  describe("a border along the walls that hold her in", () => {
    const walls = road.landscape!.bounds!.filter((id) => id.startsWith("meadow"));
    const level: LevelModule = { ...road, landscape: { ...road.landscape!, borders: [{ along: walls }] } };
    const border = bordersOf(level, landOf(level)!);
    const edges = level.shapes!.filter((s) => walls.includes(s.id));

    it("is there only where the level asks for it, on the side where nobody walks", () => {
      expect(bordersOf(road, land)).toEqual([]);
      expect(border.length).toBeGreaterThan(50);
      for (const p of border) expect(land.loose(p.x, p.z), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(-0.3);
    });

    it("leaves no stretch of a wall bare, but where a road or water runs out through it", () => {
      for (const s of edges) {
        const [hx, hz] = [s.size[0] / 2, s.size[2] / 2];
        for (let k = -Math.max(hx, hz) + 0.5; k < Math.max(hx, hz) - 0.5; k += 0.5) {
          const [x, z] = hx > hz ? [s.at[0] + k, s.at[2]] : [s.at[0], s.at[2] + k];
          const way = land.way(x, z);
          if ((way && Math.abs(way.side) < way.half + 1) || [-1, 0, 1].some((d) => land.water(x + d, z) !== null || land.water(x, z + d) !== null)) continue;
          expect(Math.min(...border.map((p) => Math.hypot(p.x - x, p.z - z))), `${s.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(1.6);
        }
      }
    });

    it("grows only what its mix names", () => {
      const grass: LevelModule = { ...road, landscape: { ...road.landscape!, borders: [{ along: walls, mix: { "tall-grass": 1 } }] } };
      expect(new Set(bordersOf(grass, landOf(grass)!).map((p) => p.id))).toEqual(new Set(["tall-grass"]));
    });

    it("never grows where she can get to, nor leaves a gap in it that she could walk into", () => {
      const reached = reachedOf(level, landOf(level)!);
      for (const c of level.checkpoints) expect(reached.away(c.at.x, c.at.z), c.id).toBe(0);
      for (const p of border) expect(reached.away(p.x, p.z), `${p.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(0);
      for (const s of edges) {
        const [hx, hz] = [s.size[0] / 2, s.size[2] / 2];
        const free = (k: number) => {
          const [x, z] = hx > hz ? [s.at[0] + k, s.at[2]] : [s.at[0], s.at[2] + k];
          const way = land.way(x, z);
          return !(way && Math.abs(way.side) < way.half + 1) && land.water(x, z) === null && !border.some((p) => Math.hypot(p.x - x, p.z - z) < 0.5 + (hx > hz ? hz : hx) + PLANTS[p.id].spread * p.size[0] * 0.5);
        };
        for (let k = -Math.max(hx, hz) + 0.6; k < Math.max(hx, hz) - 0.6; k += 0.2) expect([-0.4, 0, 0.4].every((d) => free(k + d)), `${s.id} at ${k.toFixed(1)}`).toBe(false);
      }
    });

    it("is no row of equal bushes: deep here and thin there, with large ones and small ones", () => {
      const reached = reachedOf(level, landOf(level)!);
      const bushes = border.filter((p) => p.id === "bush");
      const sizes = bushes.map((p) => p.size[1]).sort((a, b) => a - b);
      expect(sizes.at(-1)! / sizes[0]!).toBeGreaterThan(1.8);
      const deep = new Map<number, number>();
      for (const p of bushes) if (p.z < 0) deep.set(Math.floor(p.x / 4), Math.max(deep.get(Math.floor(p.x / 4)) ?? 0, reached.away(p.x, p.z)));
      expect(Math.max(...deep.values()) - Math.min(...deep.values())).toBeGreaterThan(0.7);
    });

    it("stands before none of the level's things, nor in any", () => {
      // By the wall towards the camera, clear of the pond.
      const at = { x: 105, z: 9.65 };
      const location = level.locations.find((l) => at.x > l.area.x[0] && at.x < l.area.x[1])!;
      const found = { ...level, objects: [...(level.objects ?? []), { id: "found", name: "found", location: location.id, at }] } as LevelModule;
      const hers = landOf(found)!;
      const eye = shotPose(shotAt(found, location.id, at), { x: at.x, y: hers.height(at.x, at.z) + body.center, z: at.z }).position;
      const y = hers.height(at.x, at.z);
      const near = bordersOf(found, hers).filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < 4);
      expect(near.length).toBeGreaterThan(5);
      for (const p of near) expect(hides(eye, { x: at.x, y: y + 0.3, z: at.z }, p, PLANTS[p.id].spread * p.size[0] * 0.5, PLANTS[p.id].shoulder * p.size[1]), `${p.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(false);
    });

    it("counts each piece of a thing that stands about in several, turned as it is", () => {
      const stumps = { id: "stumps", name: "stumps", location: "road", at: { x: 10, z: 2 }, yaw: 90, boxes: [{ at: [1, 0.2, 0], size: [0.4, 0.4, 0.4], colour: "#555555" }, { at: [0, 0.05, 1], size: [0.4, 0.1, 0.4], colour: "#555555" }, { at: [0, 1, 0], size: [6, 2, 0.2], colour: "#555555" }] } as const;
      const spots = spotsOf(stumps);
      expect(spots).toHaveLength(2);
      expect(spots[0]).toMatchObject({ x: 10, z: 2 });
      expect(spots[1]!.x).toBeCloseTo(10);
      expect(spots[1]!.z).toBeCloseTo(1);
    });

    it("never hides her head, however close she stands to it", () => {
      for (const s of spots(0.5)) {
        const near = border.filter((p) => Math.hypot(p.x - s.x, p.z - s.z) < 2.5);
        const eye = eyeAt(s);
        for (const p of near) expect(hides(eye, { x: s.x, y: s.y + 1, z: s.z }, p, PLANTS[p.id].spread * p.size[0] * 0.5, PLANTS[p.id].shoulder * p.size[1]), `${p.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} hides her at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`).toBe(false);
      }
    });
  });

  it("leaves a sightline open", () => {
    const open = stretch(road.landscape!.keepClear![0]!);
    for (const p of plants) if (isTree(p.id)) expect(open.inside(p.x, p.z)).toBeLessThan(0);
  });

  it("puts a tree, a stone and a trunk where the level's own shapes stand", () => {
    const standing = standingOf(road, land);
    expect(standing.map((s) => s.id)).toEqual(["birch", "stone", "fallen-wood"]);
    expect(standing[0]).toMatchObject({ x: 92.5, z: -5, far: false });
    expect(standing[2]!.size[0] * 3.8).toBeCloseTo(4.6);
  });

  it("draws a solid box as a bush of its size, so that a hedge is as wide as it blocks", () => {
    const hedge = { ...road, shapes: [...road.shapes!, { id: "hedge", at: [10, 0.4, -4] as const, size: [1.2, 0.8, 2] as const, colour: "#444" }], landscape: { ...road.landscape!, standing: [{ shapes: ["hedge"], of: "bush" as const }] } };
    const [bush] = standingOf(hedge, landOf(hedge)!);
    expect(bush).toMatchObject({ id: "bush", x: 10, z: -4, y: 0 });
    expect([bush!.size[0] * 1.7, bush!.size[1], bush!.size[2] * 1.7].map((n) => +n.toFixed(3))).toEqual([1.2, 0.8, 2]);
  });

  it("grows short grass on the meadows, none of it over her feet's line, and little on the road", () => {
    const { data, count } = tuftsOf(road, land);
    expect(count).toBeGreaterThan(8000);
    expect(count).toBeLessThan(60000);
    let onRuts = 0;
    for (let i = 0; i < count; i++) {
      const [x, y, z, size] = data.subarray(i * TUFT, i * TUFT + 4) as unknown as [number, number, number, number];
      expect(y + 0.01 + size * 0.24).toBeLessThanOrEqual(land.line(x, z) + 0.13);
      const way = land.way(x, z);
      if (way && way.ruts > 0.9 && Math.abs(way.side) > 0.6 && Math.abs(way.side) < 0.9) onRuts++;
    }
    expect(onRuts / count).toBeLessThan(0.01);
    expect(tuftsOf({ ...road, landscape: { ...road.landscape!, grass: 0 } }, { ...land, def: { ...land.def, grass: 0 } } as Land).count).toBe(0);
  });
});

describe("a land under snow", () => {
  /** The invented road's own planting, each kind in its snowy form where it has one. */
  const inSnow = (id: PlantId): PlantId => PLANT_IDS.find((o) => isInSnow(o) && formOf(o) === id) ?? id;
  const winter: LevelModule = {
    ...road,
    landscape: { ...road.landscape!, planting: road.landscape!.planting!.map((p) => ({ ...p, mix: Object.fromEntries(Object.entries(p.mix).map(([id, share]) => [inSnow(id as PlantId), share])) })) },
  };

  it("can be planted, and its trees, bushes and stones stand by the same rules as green ones", () => {
    expect(validateLevel(winter).problems.filter((p) => p.code === "bad-landscape")).toEqual([]);
    const white = plantsOf(winter, landOf(winter)!);
    for (const id of new Set(plants.map((p) => p.id))) expect(white.filter((p) => p.id === inSnow(id)).length, id).toBeGreaterThan(0);
    const trees = (all: readonly Plant[]) => all.filter((p) => isTree(p.id)).length;
    expect(trees(white) / trees(plants)).toBeGreaterThan(0.95);
    expect(trees(white) / trees(plants)).toBeLessThan(1.05);
    for (const p of white) {
      if (isUndergrowth(p.id)) continue;
      expect(land.loose(p.x, p.z), p.id).toBeGreaterThan(0.1);
      expect(p.y + PLANTS[p.id].tall * p.size[1], p.id).toBeLessThan(land.line(p.x, p.z) + 0.2);
    }
  });

  it("has a border of its own, with nothing green in it", () => {
    const walls = road.landscape!.bounds!.filter((id) => id.startsWith("meadow"));
    const grown = (mix: BorderDef["mix"]) => {
      const level: LevelModule = { ...winter, landscape: { ...winter.landscape!, borders: [{ along: walls, mix }] } };
      expect(validateLevel(level).problems.filter((p) => p.code === "bad-landscape")).toEqual([]);
      return new Set(bordersOf(level, landOf(level)!).map((p) => p.id));
    };
    expect(grown({ "bush-snow": 2, "stone-snow": 1 })).toEqual(new Set(["bush-snow", "stone-snow", "dry-stalks"]));
    expect(grown({ "dry-stalks": 1 })).toEqual(new Set(["dry-stalks"]));
  });

  it("draws solid boxes as a bush and a stone of their size, and none as dry stalks", () => {
    const boxes = (of: PlantId): LevelModule => ({ ...road, shapes: [...road.shapes!, { id: "block", at: [10, 0.4, -4] as const, size: [1.2, 0.8, 1.8] as const, colour: "#444" }], landscape: { ...road.landscape!, standing: [{ shapes: ["block"], of: of as "stone" }] } });
    for (const of of ["bush-snow", "stone-snow"] as const) {
      const level = boxes(of);
      const [thing] = standingOf(level, landOf(level)!);
      const fits = FITS[formOf(of) as "bush" | "stone"];
      expect(thing!.id).toBe(of);
      expect(thing!.size.map((s, i) => +(s * fits[i]!).toFixed(3))).toEqual([1.2, 0.8, 1.8]);
    }
    expect(validateLevel(boxes("dry-stalks")).problems.map((p) => p.code)).toContain("bad-landscape");
  });

  it.each(PLANT_IDS.filter(isInSnow))("draws %s light and about as large as its place says, near by and far off", (id) => {
    for (const far of [false, true]) {
      const shapes = winterShapes[id](far);
      const all = new Box3();
      let triangles = 0;
      for (const g of shapes) {
        for (const name of ["position", "normal"]) expect(g.getAttribute(name).array.every(Number.isFinite), name).toBe(true);
        triangles += (g.index?.count ?? g.getAttribute("position").count) / 3;
        g.computeBoundingBox();
        all.union(g.boundingBox!);
      }
      const { tall, spread } = PLANTS[id];
      expect(triangles).toBeLessThan(far ? 500 : 2100);
      expect(shapes.length).toBeLessThan(3);
      expect(all.max.y / tall).toBeGreaterThan(0.75);
      expect(all.max.y / tall).toBeLessThan(id === "stone-snow" ? 1.9 : 1.15);
      // A bush's lowest is the empty corner of a picture.
      expect(all.min.y).toBeGreaterThan(-0.4);
      expect(Math.max(all.max.x, -all.min.x, all.max.z, -all.min.z) / spread).toBeLessThan(1.35);
    }
  });
});

describe("a road's dress", () => {
  const { data, count } = tuftsOf(road, land);
  const tufts = Array.from({ length: count }, (_, i) => ({ x: data[i * TUFT]!, z: data[i * TUFT + 2]!, size: data[i * TUFT + 3]! })).map((t) => ({ ...t, way: land.way(t.x, t.z) }));

  it("grows grass between its ruts in stretches, and is worn bare in others", () => {
    const grown = Array.from({ length: 200 }, (_, i) => land.way(-10 + i * 0.3, 0)!.grown);
    expect(grown.filter((g) => g > 0.8).length).toBeGreaterThan(30);
    expect(grown.filter((g) => g < 0.1).length).toBeGreaterThan(30);
    // A footpath has nothing to stand between.
    expect(land.way(94, 6)!.grown).toBe(0);
    const between = tufts.filter((t) => t.way && t.way.ruts > 0.9 && Math.abs(t.way.side) < 0.45);
    expect(between.length).toBeGreaterThan(200);
    for (const t of between) expect(t.way!.grown, `${t.x}, ${t.z}`).toBeGreaterThan(0);
    // Of every height, none like the next.
    const sizes = between.map((t) => t.size).sort((a, b) => a - b);
    expect(sizes[Math.floor(sizes.length * 0.9)]! / sizes[Math.floor(sizes.length * 0.1)]!).toBeGreaterThan(1.8);
  });

  it("lets the verge in over its edges, and keeps no straight one", () => {
    expect(tufts.filter((t) => t.way && t.way.half > 1 && Math.abs(t.way.side) > 0.95 && Math.abs(t.way.side) < 1.2).length).toBeGreaterThan(60);
    const ROAD = LAND_KINDS.indexOf("road");
    const edges = Array.from({ length: 60 }, (_, i) => {
      for (let z = 2.4; z > 0; z -= 0.02) if (land.kinds(4 + i * 0.4, z)[ROAD]! > 0.5) return z;
      return 0;
    });
    expect(Math.max(...edges) - Math.min(...edges)).toBeGreaterThan(0.25);
  });

  it("has a few small stones, half sunk, by its edges", () => {
    const stones = roadStonesOf(land);
    expect(stones.length).toBeGreaterThan(20);
    expect(stones.length).toBeLessThan(300);
    for (const s of stones) {
      expect(s.size[0]).toBeLessThan(0.12);
      const way = land.way(s.x, s.z)!;
      expect(Math.abs(way.side)).toBeLessThan(way.half * 1.4);
      expect(land.water(s.x, s.z)).toBeNull();
    }
    expect(roadStonesOf(land)).toEqual(stones);
  });
});

describe("what hides Elli", () => {
  const started = startLevel(road, {});
  if (!started.ok) throw new Error(started.message);
  const { world } = started.state;
  it("counts a standing tree's crown, and neither the bounds nor what is planted", () => {
    const ids = occluders(road, world, new Map()).map((s) => s.id);
    expect(ids).toContain("birch");
    expect(ids).toContain("birch@92.5,-5");
    for (const id of road.landscape!.bounds!) expect(ids).not.toContain(id);
    expect(ids).toHaveLength(road.shapes!.length - road.landscape!.bounds!.length - 1 + 1);
    // Behind the birch, seen from above.
    const at = { x: 87, y: 0.6, z: -9 };
    const { position } = shotPose(shotAt(road, "meadow", at), at);
    expect(hiddenBy(occluders(road, world, new Map()))(position, at)).toBe(true);
  });

  it("has a snowy spruce hide her down to her feet, also under its lowest branches, and a bare one not there", () => {
    const [x, z] = [87, -9];
    const crown = (of: "spruce" | "spruce-snow") => crownsOf({ ...road, shapes: [...road.shapes!, { id: "one", at: [x, 1.2, z], size: [0.24, 2.4, 0.24], colour: "#4d4034" }], landscape: { ...road.landscape!, standing: [{ shapes: ["one"], of, size: 1 }] } });
    // Her head and her feet, a step behind its trunk.
    const hides = (of: "spruce" | "spruce-snow", up: number) => {
      const at = { x: x - 0.7, y: up, z: z - 0.8 };
      return hiddenBy(crown(of))(shotPose(shotAt(road, "meadow", { x: at.x, y: 0, z: at.z }), { ...at, y: 0.6 }).position, at);
    };
    expect([hides("spruce-snow", 1.1), hides("spruce-snow", 0.1)]).toEqual([true, true]);
    expect(hides("spruce", 1.1)).toBe(false);
  });
});

describe("a side view's dark fringe", () => {
  it("stands near the camera, all under the line to Elli's feet", () => {
    const fringe = fringeOf(road, land, "lane")!;
    expect(fringe.length).toBeGreaterThan(25);
    expect(fringeOf(road, land, "meadow")).toBeNull();
    expect(fringeOf(yard, land, yard.locations[0]!.id)).toBeNull();
    for (const s of spots(1)) {
      if (s.location !== "lane") continue;
      const eye = eyeAt(s);
      for (const p of fringe) {
        if (Math.abs(p.x - s.x) > 0.6) continue;
        const t = (eye.z - p.z) / (eye.z - s.z);
        expect(p.y + PLANTS[p.id].tall * p.size).toBeLessThan(eye.y + (s.y - eye.y) * t + 0.05);
      }
    }
  });
});

describe("how a place looks", () => {
  it("goes over from the side view's plate to none with the camera's turn", () => {
    const at = (x: number, location: string) => lookOf(road, shotAt(road, location, { x, z: 0 }));
    expect(at(10, "lane")).toEqual({ plates: { lake: 1 }, fringes: { lane: 1 } });
    expect(at(50, "brow")).toEqual({ plates: { lake: 1 }, fringes: { brow: 1 } });
    const half = at(75.5, "brow");
    expect(half.plates.lake).toBeCloseTo(0.5);
    expect(half.fringes.brow).toBeCloseTo(0.5);
    expect(at(90, "meadow")).toEqual({ plates: {}, fringes: {} });
    expect(lookOf(yard, shotAt(yard, yard.locations[0]!.id, yard.checkpoints[0]!.at))).toEqual({ plates: {}, fringes: {} });
  });
  it("tells how far the camera looks down, for the fog to thin with", () => {
    const at = (x: number, location: string) => aboveOf(road, shotAt(road, location, { x, z: 0 }));
    expect(at(10, "lane")).toBe(0);
    expect(at(75.5, "brow")).toBeCloseTo(0.5);
    expect(at(90, "meadow")).toBe(1);
  });
  it("names each plate once, to load them", () => {
    expect(platesOf(road)).toEqual(["lake"]);
    expect(platesOf(yard)).toEqual([]);
  });
  it("shows a plate to its foot only where the land falls away before it", () => {
    expect(platesOf(road).filter((p) => opensOnto(road, p))).toEqual([]);
    const { places } = road.landscape!;
    const open: LevelModule = { ...road, landscape: { ...road.landscape!, places: { ...places, brow: { ...places!.brow, open: true } } } };
    expect(platesOf(open).filter((p) => opensOnto(open, p))).toEqual(["lake"]);
  });
  it("has its own mist and fog, and never a clear sky", () => {
    expect(airOf(road, "lane", null, "daytime")).toBeNull();
    expect(airOf(yard, yard.locations[0]!.id, shade(0.3), "daytime")).toEqual(shade(0.3));
    const day = { time: "daytime", weather: "fog" } as const;
    expect(presetFor(day, airOf(road, "brow", null, "daytime")).mistOpacity).toBeCloseTo(presetFor(day).mistOpacity * 0.8);
    const thin: LevelModule = { ...road, landscape: { ...road.landscape!, places: { meadow: { fog: 0.5, mist: 0.5 } } } };
    for (const time of TIMES_OF_DAY) expect(showsClearSky(presetFor({ time, weather: "fog" }, airOf(thin, "meadow", null, time)))).toBe(false);
  });
  it("can have more fog by one time of day than by another", () => {
    const by: LevelModule = { ...road, landscape: { ...road.landscape!, places: { meadow: { fog: { night: 1.5 }, mist: 1.2 } } } };
    const of = (time: TimeOfDay) => airOf(by, "meadow", null, time)!.scale!;
    expect([of("night").fogDensity, of("sunset").fogDensity, of("night").mistOpacity, of("sunset").mistOpacity]).toEqual([1.5, 1, 1.2, 1.2]);
    const told = (fog: object) => validateLevel({ ...road, landscape: { ...road.landscape!, places: { meadow: { fog } } } }).problems.filter((p) => p.path.endsWith(".fog"));
    expect([told({ night: 1.5 }), told({ night: 3 }), told({ midnight: 1 })].map((p) => p.length)).toEqual([0, 1, 1]);
  });
  it("can have paler mist and fog, for a night with more light than its own", () => {
    const paler: LevelModule = { ...road, landscape: { ...road.landscape!, places: { meadow: { pale: { night: 0.5 } } } } };
    expect(airOf(paler, "meadow", null, "sunset")).toBeNull();
    const night = { time: "night", weather: "fog" } as const;
    const lightness = (p: { mistColor: string; fogColor: string }) => [p.mistColor, p.fogColor].map((c) => new Color(c).getHSL({ h: 0, s: 0, l: 0 }).l);
    const [as, more] = [lightness(presetFor(night)), lightness(presetFor(night, airOf(paler, "meadow", null, "night")))];
    expect(more[0]).toBeGreaterThan(as[0]! * 1.5);
    expect(more[1]).toBeGreaterThan(as[1]! * 1.5);
  });
  it("can have its moon stand elsewhere, by night alone, and its light fall from there", () => {
    const under = (moon: { side: number; up: number }): LevelModule => ({ ...road, landscape: { ...road.landscape!, moon } });
    const of = (time: TimeOfDay) => presetFor({ time, weather: "fog" }, airOf(under({ side: 0.5, up: 1 }), "lane", null, time)).keyPosition;
    const [x, y, z] = of("night");
    expect([x / -z, y / -z]).toEqual([0.5, 1]);
    expect(of("evening")).toEqual(presetFor({ time: "evening", weather: "fog" }).keyPosition);
    const told = (moon: { side: number; up: number }) => validateLevel(under(moon)).problems.filter((p) => p.path.endsWith("moon")).length;
    expect([told({ side: 0.5, up: 1 }), told({ side: 0.5, up: 0 }), told({ side: 3, up: 1 })]).toEqual([0, 1, 1]);
  });
  it("lets more light fall on a dark place, and leaves its sky and its fires as they are", () => {
    const night = { time: "night", weather: "fog" } as const;
    const lighter: LevelModule = { ...road, landscape: { ...road.landscape!, places: { meadow: { light: 2 } } } };
    const [as, more] = [presetFor(night), presetFor(night, airOf(lighter, "meadow", null, "night"))];
    expect([more.hemiIntensity, more.keyIntensity]).toEqual([as.hemiIntensity * 2, as.keyIntensity * 2]);
    expect([more.skyTop, more.fireIntensity, more.fogDensity]).toEqual([as.skyTop, as.fireIntensity, as.fogDensity]);
    const told = (light: number) => validateLevel({ ...road, landscape: { ...road.landscape!, places: { meadow: { light } } } }).problems.filter((p) => p.path.endsWith(".light"));
    expect([told(2), told(11)].map((p) => p.length)).toEqual([0, 1]);
  });
});
