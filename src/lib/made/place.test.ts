import { describe, expect, it } from "vitest";
import { bodyOf } from "../level/bodies";
import type { LevelModule, ObjectDef, WorldState } from "../level/contract";
import { blocksIn, boxesIn, carriedOf, objectSolids } from "../level/reach";
import { shownState, THINGS } from "./catalogue";
import { placeBook, placeMade, placePerson, UNSEEN } from "./place";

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

describe("placeBook", () => {
  const written = { id: "a-book", name: "book", location: "room", at: { x: 1, z: 2 }, passages: ["one", "two"] };

  it("writes the object that is the book and what is read in it, together", () => {
    const read = () => ({});
    const { object, book } = placeBook({ ...written, yaw: 40, pace: 1.2, read });
    expect(object).toMatchObject({ id: "a-book", name: "book", asset: "made:book", location: "room", at: { x: 1, z: 2 }, yaw: 40, state: "closed", solidIn: [] });
    expect(object.carry).toBeUndefined();
    expect(object).not.toHaveProperty("passages");
    expect(book).toEqual({ object: "a-book", passages: ["one", "two"], pace: 1.2, read });
  });

  it("starts one that appears later out of sight", () => {
    const { object } = placeBook({ ...written, hidden: true });
    expect(object.state).toBe(UNSEEN);
    expect(object.hiddenIn).toEqual([UNSEEN]);
    // Then it comes out of a puff of smoke, unless the level has it otherwise.
    expect(object.appears).toBe(true);
    expect(placeBook({ ...written, hidden: true, appears: { seconds: 2 } }).object.appears).toEqual({ seconds: 2 });
    for (const plain of [placeBook({ ...written, hidden: true, appears: false }), placeBook(written)]) expect(plain.object).not.toHaveProperty("appears");
  });
});

describe("placePerson", () => {
  it("gives one who stands or sits no body of their own, and one who lies a low one where they lie", () => {
    expect(placePerson("man-plain")).toEqual({ asset: "made:man-plain", height: 1.74 });
    expect(placePerson("man-plain", "sit")).toEqual({ asset: "made:man-plain", height: 1.74, does: "sit" });
    const [box] = placePerson("man-plain", "lie").body!;
    expect(box!.size[1]).toBeLessThan(0.4);
    expect(box!.size[2]).toBeGreaterThan(1.6);
    // On the ground, whoever it is.
    expect(box!.at[1]).toBeCloseTo(box!.size[1] / 2, 9);
  });

  it("throws for a movement the person hasn't", () => {
    expect(() => placePerson("king", "dig")).toThrow(/"king" has no movement "dig"/);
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

describe("a state of the level's own", () => {
  const module = (object: ObjectDef) => ({ objects: [object] }) as unknown as LevelModule;
  const world = (state: string) => ({ objects: { seat: { place: { location: "room", ...at }, state, yaw: 0 } } }) as unknown as WorldState;

  it("blocks as what is drawn does, for every thing, whether it starts in it or comes to it", () => {
    for (const thing of THINGS) {
      const first = shownState(thing, "of the level's own");
      const { object } = placeMade(thing.id, { ...put, carry: false });
      const begun = placeMade(thing.id, { ...put, carry: false, state: "of the level's own" }).object;
      const drawn = objectSolids(module(object), world(first));
      expect(objectSolids(module(object), world("of the level's own")), thing.id).toEqual(drawn);
      expect(objectSolids(module(begun), world("of the level's own")), thing.id).toEqual(drawn);
    }
  });

  it("is as big in her hands as what is drawn, and lets her pass where the first state does", () => {
    const { object } = placeMade("greatcoat", put);
    expect(carriedOf(object, "of the level's own")).toEqual(carriedOf(object, "folded"));
    const passable = placeMade("farm-gate", { ...put, solidIn: ["open"] }).object;
    expect(blocksIn(passable, "of the level's own")).toBe(blocksIn(passable, "shut"));
  });

  it("leaves rough boxes to the states they name", () => {
    const rough = { ...put, boxes: [{ at: [0, 0.5, 0], size: [1, 1, 1], in: ["shut"] }], solidIn: ["shut"] } as ObjectDef;
    expect(boxesIn(rough, "shut")).toHaveLength(1);
    expect(boxesIn(rough, "open")).toHaveLength(0);
    expect(blocksIn(rough, "open")).toBe(false);
  });
});
