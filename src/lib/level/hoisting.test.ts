// What she hoists by one end: which thing that is, whether it stays up, and how it turns about its pin.
import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import yard from "./fixtures/lantern-bearer.level";
import { endIn, goesUp, hoistedAt, hoistedTurn, noLower } from "./hoisting";
import { startLevel } from "./state";

const started = startLevel(yard);
if (!started.ok) throw new Error(started.message);
const { world } = started.state;
const rail = yard.objects!.find((o) => o.id === "rail")!;
const withRail = (state: string) => ({ ...world, objects: { ...world.objects, rail: { ...world.objects.rail!, state } } });

describe("the thing she hoists", () => {
  it("is the one whose end she takes hold of, where it is now", () => {
    expect(hoistedAt(yard, world, { x: 12.99, y: 1, z: 4 })).toBe("rail");
    expect(hoistedAt(yard, world, { x: 14.55, y: 1, z: 4 })).toBeNull();
    // Up in its high notch its end is out of her hands.
    expect(hoistedAt(yard, withRail("high"), { x: 12.99, y: 1, z: 4 })).toBeNull();
    expect(endIn(yard.objects!.find((o) => o.id === "stump")!, "rest")).toBeNull();
  });

  it("has its end where its boxes have it, state by state", () => {
    const pole = { ...rail, asset: undefined, hoisted: { pin: [0, 0.7, 0], grip: { low: [-2.1, 0.7, 0], high: [-2.1, 1.6, 0] } } } as typeof rail;
    expect(endIn(pole, "low")!.toArray()).toEqual([-2.1, 0.7, 0]);
    expect(endIn(pole, "high")!.toArray()).toEqual([-2.1, 1.6, 0]);
    expect(endIn(pole, "out")).toBeNull();
  });

  it("goes up if its end is left higher, at once or in what is staged, and else comes down again", () => {
    expect(goesUp(yard, world, "rail", withRail("high"))).toBe(true);
    expect(goesUp(yard, world, "rail", world)).toBe(false);
    // Only the snow is off it where she had hold of it.
    expect(goesUp(yard, world, "rail", withRail("low-marked"))).toBe(false);
    expect(goesUp(yard, withRail("high"), "rail", world)).toBe(false);
    const staged = (outcome: object) => ({ moment: "is-shown", outcome }) as never;
    expect(goesUp(yard, world, "rail", world, staged({ objects: { rail: { state: "high" } } }))).toBe(true);
    expect(goesUp(yard, world, "rail", world, staged({}))).toBe(false);
  });

  it("isn't pulled down by hands that take hold of it from below", () => {
    const [pin, end] = [new Vector3(...rail.hoisted!.pin), endIn(rail, "low")!];
    const turned = (hands: Vector3) => end.clone().sub(pin).applyQuaternion(hoistedTurn(pin, end, noLower(pin, hands, end), new Quaternion())).add(pin);
    expect(turned(new Vector3(-0.5, 0.8, 0.14)).distanceTo(end)).toBeLessThan(1e-6);
    expect(turned(new Vector3(-0.5, 0.8, 0.3)).y).toBeCloseTo(end.y, 2);
    expect(turned(new Vector3(-0.5, 1.3, 0.14)).y).toBeGreaterThan(end.y + 0.2);
  });

  it("turns about its pin until its end is in line with her hands, as far as she has hold of it", () => {
    const [pin, end] = [new Vector3(...rail.hoisted!.pin), endIn(rail, "low")!];
    const hands = new Vector3(-0.4, 1.7, 0.2);
    const lifted = (by: number) => end.clone().sub(pin).applyQuaternion(hoistedTurn(pin, end, end.clone().lerp(hands, by), new Quaternion())).add(pin);
    expect(lifted(0).distanceTo(end)).toBeLessThan(1e-6);
    expect(lifted(1).sub(pin).angleTo(hands.clone().sub(pin))).toBeLessThan(1e-6);
    expect(lifted(1).distanceTo(pin)).toBeCloseTo(end.distanceTo(pin), 6);
    expect(lifted(0.5).y).toBeGreaterThan(end.y + 0.2);
  });
});
