// What she hoists by one end: which thing that is, whether it stays up, and how it turns about its pin.
import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import yard from "./fixtures/lantern-bearer.level";
import { endIn, goesUp, hoistedAt, hoistedTurn } from "./hoisting";
import { startLevel } from "./state";

const started = startLevel(yard);
if (!started.ok) throw new Error(started.message);
const { world } = started.state;
const rail = yard.objects!.find((o) => o.id === "rail")!;
const withRail = (state: string) => ({ ...world, objects: { ...world.objects, rail: { ...world.objects.rail!, state } } });

describe("the thing she hoists", () => {
  it("is the one whose end she takes hold of, where it is now", () => {
    expect(hoistedAt(yard, world, { x: 12.75, y: 0.7, z: 4.66 })).toBe("rail");
    expect(hoistedAt(yard, world, { x: 14.8, y: 0.7, z: 4.66 })).toBeNull();
    // Up in its high notch its end is out of her hands.
    expect(hoistedAt(yard, withRail("high"), { x: 12.75, y: 0.7, z: 4.66 })).toBeNull();
    expect(endIn(yard.objects!.find((o) => o.id === "stump")!, "rest")).toBeNull();
  });

  it("goes up if its state changes, at once or in what is staged, and else comes down again", () => {
    expect(goesUp(yard, world, "rail", withRail("high"))).toBe(true);
    expect(goesUp(yard, world, "rail", world)).toBe(false);
    const staged = (outcome: object) => ({ moment: "is-shown", outcome }) as never;
    expect(goesUp(yard, world, "rail", world, staged({ objects: { rail: { state: "high" } } }))).toBe(true);
    expect(goesUp(yard, world, "rail", world, staged({}))).toBe(false);
  });

  it("turns about its pin until its end is in line with her hands, as far as she has hold of it", () => {
    const [pin, end] = [new Vector3(...rail.hoisted!.pin), endIn(rail, "low")!];
    const hands = new Vector3(-2, 1.4, 0.05);
    const lifted = (by: number) => end.clone().sub(pin).applyQuaternion(hoistedTurn(pin, end, hands, by, new Quaternion())).add(pin);
    expect(lifted(0).distanceTo(end)).toBeLessThan(1e-6);
    expect(lifted(1).sub(pin).angleTo(hands.clone().sub(pin))).toBeLessThan(1e-6);
    expect(lifted(1).distanceTo(pin)).toBeCloseTo(end.distanceTo(pin), 6);
    expect(lifted(0.5).y).toBeGreaterThan(end.y + 0.2);
  });
});
