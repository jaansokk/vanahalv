import { describe, expect, it } from "vitest";
import { bodyOf } from "../level/bodies";
import type { LevelModule, WorldState } from "../level/contract";
import { objectSolids } from "../level/reach";
import { placeMade, placePerson } from "./place";

const at = { x: 0, z: 0 };
const put = { id: "seat", name: "seat", location: "room", at };

describe("placeMade", () => {
  it("writes an object that draws the asset, with its body and the states it blocks in", () => {
    const { object, shapes } = placeMade("splitting-bench", { ...put, yaw: 90 });
    expect(object).toMatchObject({ id: "seat", asset: "made:splitting-bench", yaw: 90, state: "whole", solidIn: ["whole", "split"] });
    expect(object.carry).toBeUndefined();
    expect(shapes).toEqual([]);
  });

  it("blocks in a state of the level's own too, and not at all when it is carried", () => {
    expect(placeMade("splitting-bench", { ...put, state: "waiting" }).object.solidIn).toEqual(["whole", "split", "waiting"]);
    expect(placeMade("splitting-bench", { ...put, carry: true }).object).toMatchObject({ carry: true, solidIn: [] });
  });

  it("throws for an asset or a person there isn't", () => {
    expect(() => placeMade("nothing", put)).toThrow(/no made asset/);
    expect(() => placePerson("nobody")).toThrow(/no made person/);
  });
});

describe("a box that is there in some states only", () => {
  it("blocks in those alone", () => {
    const { object } = placeMade("splitting-bench", put);
    const module = { objects: [object] } as unknown as LevelModule;
    const world = (state: string) => ({ objects: { seat: { place: { location: "room", ...at }, state, yaw: 0 } } }) as unknown as WorldState;
    expect(objectSolids(module, world("whole")).map((s) => s.id)).toEqual(["seat#0"]);
    expect(objectSolids(module, world("split")).map((s) => s.id)).toEqual(["seat#1", "seat#2"]);
    expect(bodyOf("seat", object.boxes!, at, 0)).toHaveLength(3);
  });
});
