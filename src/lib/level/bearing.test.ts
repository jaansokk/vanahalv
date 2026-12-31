// What a companion bears in both hands: whose hands have which object in which state, and where on it.
import { describe, expect, it } from "vitest";
import { borneIn, borneNow, everBorne, inHandsOf, palmsOn, WIDEST } from "./bearing";
import { bearsOf, defineLevel, type CompanionDef, type LevelModule, type ObjectDef } from "./contract";
import yard from "./fixtures/lantern-bearer.level";
import { startLevel } from "./state";

const world = (state: string, doing: "following" | "away" = "following") => {
  const s = startLevel(yard);
  if (!s.ok) throw new Error(s.message);
  const { world } = s.state;
  return { ...world, objects: { ...world.objects, lantern: { ...world.objects.lantern!, state } }, companions: { ...world.companions, carter: { doing } } };
};
const who = (id: string) => yard.companions!.find((c) => c.id === id)!;

describe("what a companion bears", () => {
  it("is in the hands of the one its state names, by the movement it names, and in nobody's in any other", () => {
    expect(borneIn(yard, "lantern", "carters")).toEqual({ by: "carter", how: "carry" });
    expect(borneIn(yard, "lantern", "herders")).toEqual({ by: "herder", how: "carry" });
    expect(borneIn(yard, "lantern", "set-down")).toBeNull();
    expect(borneIn(yard, "lantern", "constructor")).toBeNull();
    expect(borneIn(yard, "block", "rest")).toBeNull();
    expect(everBorne(yard)).toEqual(new Set(["lantern", "coals"]));
    expect(inHandsOf(who("carter"), world("carters"))).toEqual({ object: "lantern", how: "carry" });
    for (const state of ["set-down", "herders"]) expect(inHandsOf(who("carter"), world(state))).toBeNull();
    expect(inHandsOf(who("herder"), world("herders"))).toEqual({ object: "lantern", how: "carry" });
  });

  it("goes with whoever has it: away with them, and back", () => {
    expect(borneNow(yard, world("carters"), "lantern")).toBe(true);
    expect(borneNow(yard, world("carters", "away"), "lantern")).toBe(false);
    expect(borneNow(yard, world("set-down"), "lantern")).toBe(false);
  });

  it("takes one thing or a list of them", () => {
    const one: CompanionDef["bears"] = { object: "lamp", held: { lit: "carry" } };
    expect(bearsOf({})).toEqual([]);
    expect(bearsOf({ bears: one })).toEqual([one]);
    expect(bearsOf({ bears: [one, one] })).toHaveLength(2);
  });

  it("isn't where the world has it while somebody bears it", () => {
    expect(yard.objects!.find((o) => o.id === "lantern")!.hiddenIn).toEqual(["carters", "herders"]);
    expect(yard.objects!.find((o) => o.id === "coals")!.hiddenIn).toEqual(["empty", "full", "rolled"]);
    expect(yard.objects!.find((o) => o.id === "block")!.hiddenIn).toBeUndefined();
    // One without a companion or a basket is given back as it is.
    const plain = { objects: [], companions: [{ id: "a" }] } as unknown as LevelModule;
    expect(defineLevel(plain)).toBe(plain);
  });

  it("is held where it says hands go, or its made thing does, or else by the sides of its boxes", () => {
    const at = { id: "x", name: "x", location: "yard", at: { x: 0, z: 0 } };
    expect(palmsOn(yard.objects!.find((o) => o.id === "lantern")!, "carters")).toEqual({ l: [0.1, 0.12, 0], r: [-0.1, 0.12, 0] });
    expect(palmsOn({ ...at, asset: "made:shirt-of-coals" } as ObjectDef, "full")!.l[0]).toBeGreaterThan(0.15);
    const boxes = [{ at: [0, 0.1, 0], size: [0.3, 0.2, 0.2], colour: "#000000" }, { at: [0, 0.4, 0], size: [0.8, 0.4, 0.2], colour: "#000000", in: ["wide"] }] as const;
    expect(palmsOn({ ...at, boxes } as ObjectDef, "narrow")!.l[0]).toBeCloseTo(0.15);
    expect(palmsOn({ ...at, boxes } as ObjectDef, "wide")!.r[0]).toBeCloseTo(-0.4);
    expect(palmsOn({ ...at, boxes: [] } as ObjectDef, "rest")).toBeNull();
    expect(WIDEST * 1.6).toBeGreaterThan(0.44);
  });
});
