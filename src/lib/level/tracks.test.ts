// The prints in the snow, on invented ground: who leaves them and when, what ground takes them, and how
// many are kept. Those of Elli's own walk and run are tried in ../../world/walks.test.ts.
import { describe, expect, it } from "vitest";
import { levelWith } from "../traversal/testing";
import { terrainOf } from "../traversal/terrain";
import type { LevelModule } from "./contract";
import { landOf } from "./landscape/land";
import { PRINT, TRACKS, keep, keepsTracks, newTrail, takesPrint, tread, type Print, type Tread, type Treading } from "./tracks";

/** Somebody 1.6 m tall whose feet nobody knows. */
const NOBODY: Treading = { at: { x: 0, y: 0, z: 0 }, yaw: Math.PI / 2, height: 1.6, walks: true, ground: true, glides: false, feet: null, paws: false };

/** Has them go along x from 0 at `speed` for `seconds`, each frame as `how` says. */
function go(speed: number, seconds: number, how: (t: number, x: number) => Partial<Treading> = () => ({}), fps = 60): Print[] {
  const prints: Print[] = [];
  let t: Tread | null = null;
  for (let i = 0; i <= seconds * fps; i++) {
    const x = (i / fps) * speed;
    t = tread(t, { ...NOBODY, at: { x, y: 0, z: 0 }, ...how(i / fps, x) }, 1 / fps, (p) => prints.push(p));
  }
  return prints;
}

describe("prints of one whose feet aren't known", () => {
  it("fall left and right in turn, a step apart, the way they go", () => {
    for (const fps of [30, 60]) {
      const prints = go(1.3, 6, undefined, fps);
      expect(prints.length).toBeGreaterThan(9);
      prints.forEach((p, i) => {
        expect(p.yaw).toBeCloseTo(Math.PI / 2);
        expect(Math.sign(-p.z)).toBe(p.side);
        if (i === 0) return;
        expect(p.side).toBe(-prints[i - 1]!.side);
        expect(p.x - prints[i - 1]!.x).toBeCloseTo(1.6 * TRACKS.step, 0);
      });
    }
  });

  it("are larger and further apart the taller they are, and small and round of an animal", () => {
    const [small, large] = [go(1, 5, () => ({ height: 1.15 })), go(1, 5, () => ({ height: 1.8 }))];
    expect(large[0]!.long).toBeGreaterThan(small[0]!.long * 1.5);
    expect(large.length).toBeLessThan(small.length);
    const paws = go(1, 5, () => ({ height: 0.6, paws: true }));
    expect(paws.every((p) => p.side === 0 && p.long < 0.08)).toBe(true);
  });

  it("are none while they stand, or are carried", () => {
    expect(go(0, 10)).toEqual([]);
    expect(go(1, 5, () => ({ walks: false }))).toEqual([]);
  });

  it("draw no line where somebody is put somewhere else", () => {
    const prints = go(1.3, 6, (t, x) => ({ at: { x: t < 3 ? x : x + 20, y: 0, z: 0 } }));
    expect(prints.some((p) => p.x > 4.5 && p.x < 23.5)).toBe(false);
    expect(prints.some((p) => p.x > 24)).toBe(true);
    // Nor where they are gone meanwhile, however near they come back.
    const away = go(1.3, 6, (t) => ({ walks: t < 2 || t > 4 }));
    expect(away.some((p) => p.x > 2.7 && p.x < 5.2)).toBe(false);
  });
});

describe("a jump and a glide", () => {
  it("leaves the last push and both feet where it lands, and nothing between", () => {
    const prints = go(2.8, 3, (t) => ({ ground: t < 1 || t > 1.7 }));
    const between = prints.filter((p) => p.x > 2.8 + 0.1 && p.x < 2.8 * 1.7 - 0.2);
    expect(between).toEqual([]);
    const landing = prints.filter((p) => Math.abs(p.x - 2.8 * 1.7) < 0.25);
    expect(landing).toHaveLength(2);
    expect(landing[0]!.side).toBe(-landing[1]!.side);
  });

  it("leaves nothing as she glides, and begins again with two close together", () => {
    const prints = go(1.5, 4, (t) => ({ glides: t > 1 && t < 3 }));
    expect(prints.some((p) => p.x > 1.55 && p.x < 4.45)).toBe(false);
    const [a, b] = prints.filter((p) => p.x > 4.4);
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeLessThan(0.3);
  });
});

/** A field of snow with a sheet of ice, a board floor, a shed that is a room and bare ground beside it. */
const field: LevelModule = {
  ...levelWith([
    { id: "field", at: [0, -0.5, 0], size: [40, 1, 40] },
    { id: "sheet", at: [5, -0.04, 0], size: [4, 0.08, 4], ice: true },
    { id: "boards", at: [-5, 0.02, 0], size: [3, 0.1, 3] },
  ]),
  landscape: { seed: 3, around: "snow", ground: [{ shapes: ["field"], of: "snow" }], patches: [{ of: "forest", in: { at: { x: 0, z: 10 }, radius: 4 } }], roads: [{ line: [{ x: -20, z: -10 }, { x: 20, z: -10 }], width: 2.4 }] },
};
const housed: LevelModule = { ...field, locations: [...field.locations, { id: "shed", name: "t", kind: "interior", view: "iso", area: { x: [-14, -10], z: [-3, 3] } }] };
const land = landOf(field)!;
const at = (x: number, z: number): Print => ({ x, z, yaw: 0, long: 0.23, side: 1 });

describe("the ground", () => {
  it("takes prints on snow, a trodden lane's too, and stays clean elsewhere", () => {
    const takes = (x: number, z: number) => takesPrint(housed, landOf(housed)!, terrainOf(housed), at(x, z), 0);
    expect(takes(0, 0)).toBe(true);
    expect(takes(3, -10)).toBe(true);
    for (const [x, z, what] of [[5, 0, "ice"], [-5, 0, "boards"], [-12, 0, "a room"], [0, 10, "bare ground"], [60, 0, "beyond the level"]] as const) expect(takes(x, z), what).toBe(false);
  });

  it("has no print hang over the edge of the ice", () => {
    const terrain = terrainOf(field);
    let edge = 0;
    while (terrain.ice[0]!.at.z + edge < 3 && !takesPrint(field, land, terrain, at(5, edge), 0)) edge += 0.01;
    expect(edge).toBeGreaterThan(1.5 + 0.1);
  });

  it("keeps them in a level with snow, unless it turns them off", () => {
    expect(keepsTracks(field)).toBe(true);
    expect(keepsTracks({ ...field, landscape: { ...field.landscape!, tracks: false } })).toBe(false);
    expect(keepsTracks({ ...field, landscape: { ...field.landscape!, around: "meadow", ground: [{ shapes: ["field"], of: "meadow" }] } })).toBe(false);
    expect(keepsTracks(levelWith([{ id: "field", at: [0, -0.5, 0], size: [40, 1, 40] }]))).toBe(false);
  });
});

describe("the trail", () => {
  it("keeps no more than its most, and lets the oldest go first", () => {
    const trail = newTrail(10);
    for (let i = 0; i < 25; i++) keep(trail, land, at(i * 0.5 - 6, 5));
    expect(trail.count).toBe(10);
    const xs = Array.from({ length: 10 }, (_, i) => trail.data[i * PRINT]!).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(15 * 0.5 - 6);
    expect(xs.at(-1)).toBeCloseTo(24 * 0.5 - 6);
  });

  it("lies on the land, and shallower where the snow is packed", () => {
    const trail = newTrail(10);
    for (const [x, z] of [[1, 5], [1, -10]] as const) keep(trail, land, at(x, z));
    expect(trail.data[1]).toBeCloseTo(land.height(1, 5));
    expect(trail.data[6]).toBe(1);
    expect(trail.data[PRINT + 6]).toBeLessThan(1);
  });

  it("grows no thicker on a spot that is trodden again and again", () => {
    const trail = newTrail(100);
    for (let i = 0; i < 60; i++) keep(trail, land, at(2 + (i % 3) * 0.01, 5));
    expect(trail.count).toBe(TRACKS.heaped);
  });
});

it("costs little to keep a print in a full trail", () => {
  const trail = newTrail();
  for (let i = 0; i < TRACKS.most; i++) keep(trail, land, at((i % 60) * 0.5 - 15, Math.floor(i / 60) * 0.3 - 5));
  expect(trail.count).toBe(TRACKS.most);
  const from = performance.now();
  for (let i = 0; i < 100; i++) keep(trail, land, at(i * 0.1, 7.03));
  expect((performance.now() - from) / 100).toBeLessThan(2);
});
