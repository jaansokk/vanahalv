// What gives under Elli's weight: the beam of a small dam, which sinks as she hangs from it and lifts
// its gate, and goes back as she lets go. Only shown: the playthrough stays as it was.
import { describe, expect, it } from "vitest";
import type { LevelModule, ObjectDef } from "./contract";
import { walkLevel, started } from "./companionsTesting";
import { placeMade } from "../made/place";
import { givingWay, sunkBy, sunkFalling } from "./pulled";

const AT = { x: 50, y: 0, z: 0 };
const level = (pulled: ObjectDef["pulled"], yaw = 0): LevelModule =>
  walkLevel({
    shapes: [{ id: "bough", at: [50, 2.25, 4], size: [0.1, 0.1, 1], grip: "branch" }],
    objects: [{ ...placeMade("mill-dam", { id: "dam", name: "t", location: "green", at: AT, yaw, state: "shut" }).object, pulled }],
  });
const gives = { by: "bough", states: { shut: "lifted" }, part: "beam" };

describe("a thing that gives under her weight", () => {
  it("shows the state named while she hangs from its shape, and its own otherwise", () => {
    const m = level(gives);
    const { world } = started(m);
    expect(givingWay(m, world, "bough").objects.dam!.state).toBe("lifted");
    // The playthrough itself is as it was, and nothing is made anew where nothing gives.
    expect(world.objects.dam!.state).toBe("shut");
    expect(givingWay(m, world, null)).toBe(world);
    expect(givingWay(m, world, "rail")).toBe(world);
    expect(givingWay(level({ by: "bough", states: { jammed: "lifted" } }), world, "bough")).toBe(world);
  });

  it("takes her down with it, smoothly, by more the further out she hangs, however it stands", () => {
    const m = level(gives);
    const { world } = started(m);
    const under = (z: number, t: number) => sunkBy(m, world, "bough", { x: 50, y: 2.3, z }, t);
    expect(under(4.05, 0)).toBe(0);
    let was = 0;
    for (let t = 0; t <= 1.2; t += 0.05) {
      const now = under(4.05, t);
      expect(now).toBeGreaterThanOrEqual(was - 1e-9);
      expect(now - was).toBeLessThan(0.12);
      was = now;
    }
    expect(was).toBeGreaterThan(0.5);
    expect(under(3.6, 2)).toBeLessThan(under(4.4, 2));
    const turned = level(gives, 90);
    expect(sunkBy(turned, started(turned).world, "bough", { x: 54.05, y: 2.3, z: 0 }, 2)).toBeCloseTo(under(4.05, 2), 5);
  });

  it("keeps her hands on it in every state, though its grip stays where it was laid", () => {
    const m = level({ ...gives, states: { shut: "lifted", jammed: "emptied" } });
    const { world } = started(m);
    const as = (state: string) => ({ ...world, objects: { ...world.objects, dam: { ...world.objects.dam!, state } } });
    const at = { x: 50, y: 2.3, z: 4.05 };
    const under = (state: string, t: number) => sunkBy(m, as(state), "bough", at, t);
    // As it jams while she hangs from it, she doesn't move: the beam is as low under her as it was.
    expect(under("jammed", 5)).toBeCloseTo(under("shut", 5), 5);
    // Caught again after that, it lies lower than its grip. She is down on it at once, and then sinks with it.
    const lies = sunkBy(level({ ...gives, states: {} }), as("jammed"), "bough", at, 5);
    expect(lies).toBeGreaterThan(0.3);
    expect(under("jammed", 0)).toBe(0);
    expect(under("jammed", 0.2)).toBeGreaterThanOrEqual(lies);
    expect(under("jammed", 5)).toBeGreaterThan(lies + 0.2);
  });

  it("holds her where she is if she hangs from nothing that sinks", () => {
    for (const m of [level(undefined), level({ by: "bough", states: { shut: "lifted" } }), level({ ...gives, states: { jammed: "lifted" } })]) expect(sunkBy(m, started(m).world, "bough", { x: 50, y: 2.3, z: 4 }, 2)).toBe(0);
  });

  it("lets her fall from as low as it took her, to the ground and no lower", () => {
    expect(sunkFalling(0.5, 1.4, 1.4)).toBe(0.5);
    expect(sunkFalling(0.5, 1.4, 0.7)).toBeCloseTo(0.25);
    expect(sunkFalling(0.5, 1.4, 0)).toBe(0);
    expect(sunkFalling(0.5, 0, 0)).toBe(0);
  });
});
