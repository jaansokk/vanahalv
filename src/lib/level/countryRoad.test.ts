// The invented country road: its landscape is valid, its way can be walked from end to end, and it
// plays from the lane to the stone in the meadow. What is drawn of it is tested in
// ./landscape/landscape.test.ts.
import { describe, expect, it } from "vitest";
import { ELLI } from "../traversal/body";
import { groundBelow, terrainOf } from "../traversal/terrain";
import type { LevelModule } from "./contract";
import road from "./fixtures/country-road.level";
import type { LandscapeDef } from "./landscape/contract";
import { checkpointsAt, inArea, locationAt } from "./place";
import { interact, offerAt, reach, restoreSave, snapshot, startLevel } from "./state";
import { validateLevel } from "./validate";

describe("the country road", () => {
  it("is valid", () => {
    expect(validateLevel(road, { file: "country-road" }).problems).toEqual([]);
  });

  it("has firm ground all the way, with no step too high to walk", () => {
    const terrain = terrainOf(road);
    let y = 0;
    for (let x = 0.2; x < 109.8; x += 0.1) {
      const now = groundBelow(terrain, x, 0, y + 0.4);
      expect(Math.abs(now - y), `at x ${x.toFixed(1)}`).toBeLessThan(ELLI.radius);
      y = now;
    }
  });

  it("plays from the lane, over the hills and into the meadow, to its end", () => {
    const started = startLevel(road, {});
    if (!started.ok) throw new Error(started.message);
    let s = started.state;
    const save = (x: number, location: string) => {
      expect(locationAt(road.locations, { x, z: 0 })).toBe(location);
      s = reach(road, s, checkpointsAt(road, { x, z: 0 })[0]!).state;
      return s.checkpoint;
    };
    expect(save(58, "brow")).toBe("on-the-brow");
    expect(save(82, "meadow")).toBe("by-the-meadow");
    const resumed = restoreSave(road, JSON.parse(JSON.stringify(snapshot(s))));
    if (!resumed.ok) throw new Error(resumed.message);
    expect(JSON.stringify(snapshot(s))).not.toContain("landscape");
    s = resumed.state;
    const stone = { location: "meadow", x: 105.2, z: 1.6 };
    expect(inArea(road.encounters![0]!.area, stone)).toBe(true);
    expect(offerAt(road, s, stone)?.id).toBe("rest");
    expect(interact(road, s, "rest", stone).state.world.ending).toBe("at-rest");
  });
});

describe("a landscape that can't be drawn", () => {
  const def = road.landscape!;
  const problems = (change: Partial<Record<keyof LandscapeDef, unknown>>) => {
    const level = { ...road, landscape: { ...def, ...change } } as LevelModule;
    return validateLevel(level, { file: "country-road" }).problems.map((p) => `${p.code} ${p.path}`);
  };

  it("is told apart by what is wrong with it", () => {
    expect(problems({ seed: -1 })).toEqual(["bad-landscape landscape.seed"]);
    expect(problems({ grass: 3 })).toEqual(["bad-landscape landscape.grass"]);
    expect(problems({ around: "snow" })).toEqual(["bad-landscape landscape.around"]);
    expect(problems({ patches: [{ of: "mud", in: { x: [4, 2], z: [0, 1] } }] })).toEqual(["bad-landscape landscape.patches[0].in"]);
    expect(problems({ roads: [{ line: [{ x: 0, z: 0 }], width: 40 }] })).toEqual(["bad-landscape landscape.roads[0].line", "bad-landscape landscape.roads[0].width"]);
    expect(problems({ rises: [{ line: [{ x: 0, z: -40 }], spread: 20 }] })).toEqual(["bad-landscape landscape.rises[0].line"]);
    expect(problems({ water: [{ shape: "boulder" }] })).toContain("bad-landscape landscape.water[0].shape");
    expect(problems({ keepClear: [{ at: { x: 1, z: 1 } }] })).toEqual(["bad-landscape landscape.keepClear[0]"]);
    expect(problems({ hills: [] } as never)).toEqual(["bad-landscape landscape.hills"]);
  });

  it("names only the level's own shapes, each once", () => {
    expect(problems({ bounds: [...def.bounds!, "nowhere"] })).toEqual(["unknown-reference landscape.bounds[6]"]);
    expect(problems({ bounds: [...def.bounds!, "lane-start"] })).toEqual(["bad-landscape landscape.bounds[6]"]);
    expect(problems({ ground: [...def.ground, { shapes: ["pond"], of: "mud" }], water: [] })).toEqual([`bad-landscape landscape.ground[${def.ground.length}].shapes[0]`]);
    // One that can be climbed has to be seen.
    expect(problems({ ground: def.ground.map((g) => ({ ...g, shapes: g.shapes.filter((id) => id !== "bank") })), bounds: ["bank"] })).toEqual(["bad-landscape landscape.bounds[0]"]);
  });

  it("grows a border only along its bounds, and only of what is low", () => {
    expect(problems({ borders: [{ along: ["meadow-north"] }] })).toEqual([]);
    expect(problems({ borders: [{ along: [] }] })).toEqual(["bad-landscape landscape.borders[0]"]);
    expect(problems({ borders: [{ along: ["birch"] }] })).toEqual(["bad-landscape landscape.borders[0].along[0]"]);
    expect(problems({ borders: [{ along: ["meadow-north"], mix: { spruce: 1 } }] })).toEqual(["bad-landscape landscape.borders[0].mix"]);
    expect(problems({ borders: [{ along: ["meadow-north"], size: [1, 3] }] })).toEqual(["bad-landscape landscape.borders[0].size"]);
  });

  it("plants what there is, and no more than can be drawn", () => {
    const planting = (p: object) => problems({ planting: [{ in: { x: [0, 10], z: [-20, -10] }, density: 5, mix: { spruce: 1 }, ...p }] });
    expect(planting({})).toEqual([]);
    expect(planting({ mix: { oak: 1 } })).toEqual(["bad-landscape landscape.planting[0].mix"]);
    expect(planting({ density: 900 })).toEqual(["bad-landscape landscape.planting[0].density"]);
    expect(planting({ size: [2, 1] })).toEqual(["bad-landscape landscape.planting[0].size"]);
    expect(planting({ in: { x: [0, 200], z: [-60, -10] }, density: 500 })).toEqual(["bad-landscape landscape.planting"]);
    expect(problems({ standing: [{ shapes: ["birch"], of: "reeds" }] })).toEqual(["bad-landscape landscape.standing[0].of"]);
  });

  it("shows a backdrop and a foreground only from the side", () => {
    expect(problems({ places: { meadow: { backdrop: "lake" } } })).toEqual(["bad-landscape landscape.places.meadow.backdrop"]);
    expect(problems({ places: { meadow: { foreground: true } } })).toEqual(["bad-landscape landscape.places.meadow.foreground"]);
    expect(problems({ places: { meadow: { open: true } } })).toEqual(["bad-landscape landscape.places.meadow.open"]);
    expect(problems({ places: { lane: { backdrop: "seaside", fog: 0 } } })).toEqual(["bad-landscape landscape.places.lane.backdrop", "bad-landscape landscape.places.lane.fog"]);
    // Side views that adjoin show the same country, and one with none beside it is no other country.
    expect(problems({ places: { lane: { backdrop: "lake" }, brow: { backdrop: "forest-road" } } })).toEqual(["bad-landscape landscape.places.brow.backdrop"]);
    expect(problems({ places: { lane: { backdrop: "lake" }, brow: {} } })).toEqual([]);
    expect(problems({ places: { attic: {} } })).toEqual(["unknown-reference landscape.places.attic"]);
  });
});
