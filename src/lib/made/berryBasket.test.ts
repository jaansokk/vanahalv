// The berry basket: it stands on the ground, its states show what is in it and nothing else, and what
// says how it hangs, its boxes, goes with what is drawn.
import { Box3, type BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { hoopOf } from "../level/onArm";
import { drawnOf, findThing, layersOf, poseOf, statesOf } from "./catalogue";
import { triangles } from "./kit";
import { placeMade } from "./place";
import { HANDLE } from "./things/berryBasket";

const basket = findThing("berry-basket")!;
const boxOf = (part: string | null) => layersOf(basket).filter((l) => part === null || l.part === part).reduce((all, l) => all.union(new Box3().setFromBufferAttribute(l.geometry.getAttribute("position") as BufferAttribute)), new Box3());

describe("the berry basket", () => {
  it("keeps within 12,000 triangles and stands on the ground", () => {
    expect(triangles(drawnOf(basket))).toBeLessThan(12_000);
    expect(Math.abs(boxOf(null).min.y)).toBeLessThan(0.008);
  });

  it("shows berries, more berries, and gold on them, each in its state", () => {
    const shown = (state: string) => ["half", "full", "coins"].filter((part) => !poseOf(basket, state, part)?.hidden);
    expect(Object.keys(statesOf(basket))).toEqual(["half-full", "full", "gold", "empty", "half-full-down", "full-down"]);
    expect(["half-full", "full", "gold", "empty"].map(shown)).toEqual([["half"], ["full"], ["full", "coins"], []]);
    // Set down, it shows what is in it as it did on an arm.
    expect(["half-full-down", "full-down"].map(shown)).toEqual([["half"], ["full"]]);
    // The full one is heaped over its rim, and the half full one isn't up to it.
    expect(boxOf("half").max.y).toBeLessThan(0.124);
    expect(boxOf("full").max.y).toBeGreaterThan(0.13);
    // The gold stands well over the rim, so that it is seen from afar, and under the arm that carries it.
    expect(boxOf("coins").max.y).toBeGreaterThan(0.18);
    expect(HANDLE - boxOf("coins").max.y).toBeGreaterThan(0.04);
  });

  it("hangs by a hoop over its middle, with room for an arm over what is in it", () => {
    const { object } = placeMade("berry-basket", { id: "basket", name: "basket", location: "wood", at: { x: 0, z: 0 } });
    const hoop = hoopOf(object, "gold");
    const all = boxOf(null);
    expect(hoop.height).toBe(HANDLE);
    expect(Math.abs(all.max.y - HANDLE)).toBeLessThan(0.004);
    expect(Math.abs(all.max.x - hoop.long)).toBeLessThan(0.012);
    expect(Math.abs(all.max.z - hoop.wide)).toBeLessThan(0.02);
    expect(HANDLE - boxOf("full").max.y).toBeGreaterThan(0.08);
  });
});
