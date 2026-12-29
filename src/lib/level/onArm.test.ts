// The basket on Elli's arm by the rules alone: when it is there, and how it hangs, sways, comes to rest
// and keeps off the ground and her gown. ../armBasket.test.ts has it on her own bones.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Vec3 } from "../traversal/body";
import { defineLevel, type LevelModule, type ObjectState, type WorldState } from "./contract";
import { HANGS, basketNow, heldFrom, heldOff, hungAt, intoGown, stepHanging, type Hanging, type Hoop } from "./onArm";
import { blocksIn } from "./reach";

const HOOP: Hoop = { height: 0.25, long: 0.13, wide: 0.09, deep: 0.14 };
const OUT = { x: 1, z: 0 };
const DT = 1 / 60;
const FROM = { x: 0.2, y: 0.78, z: 0.1 };

const module = defineLevel({ objects: [{ id: "basket", name: "basket", location: "wood", at: { x: 0, z: 0 }, state: "half", states: ["half", "full", "set-down"], boxes: [{ at: [0, 0.1, 0], size: [0.3, 0.2, 0.2] }], solidIn: ["half", "set-down"] }], basket: { object: "basket", hung: ["half", "full"] } } as unknown as LevelModule);
const world = (state: string, place: ObjectState["place"] = { x: 0, z: 0 } as ObjectState["place"]) => ({ objects: { basket: { state, place, yaw: 0 } } }) as unknown as WorldState;

describe("the basket of a level", () => {
  it("is on her arm in the states that say so, and shows the state it is in", () => {
    expect(basketNow(module, world("half"))).toMatchObject({ state: "half" });
    expect(basketNow(module, world("full"))).toMatchObject({ state: "full" });
    expect(basketNow(module, world("set-down"))).toBeNull();
    expect(basketNow(module, world("half", "gone"))).toBeNull();
    expect(basketNow({ ...module, basket: undefined }, world("half"))).toBeNull();
  });

  it("isn't where it lies while it is on her arm, and stands there as any object once she has set it down", () => {
    const [def] = module.objects!;
    expect(def!.hiddenIn).toEqual(["half", "full"]);
    expect(blocksIn(def!, "half")).toBe(false);
    expect(blocksIn(def!, "set-down")).toBe(true);
    // A level with none is left as it was written.
    const plain = { objects: [{ id: "pail" }] } as unknown as LevelModule;
    expect(defineLevel(plain)).toBe(plain);
  });
});

/** So many seconds of it, held where `at` says. */
function plays(seconds: number, at: (t: number) => Vec3, calm = false, from: Hanging | null = null): Hanging[] {
  const all: Hanging[] = [];
  let now = from;
  for (let t = 0; t < seconds; t += DT) all.push((now = stepHanging(now, at(t), 0, DT, calm)));
  return all;
}
const tilt = (h: Hanging) => new Vector3(0, 1, 0).angleTo(new Vector3(0, 1, 0).applyQuaternion(hungAt(h, HOOP, OUT).turn));
/** She stops after a run. */
const stops = (t: number): Vec3 => ({ ...FROM, z: 2.2 * Math.min(t, 1) });

describe("how it hangs", () => {
  it("hangs plumb and still while her arm does, its hoop where it is held", () => {
    const h = plays(1, () => FROM).at(-1)!;
    const { at } = hungAt(h, HOOP, OUT);
    expect(tilt(h)).toBeLessThan(1e-6);
    expect(at.y).toBeCloseTo(FROM.y - HOOP.height + HANGS.hoop, 6);
    expect([at.x, at.z]).toEqual([FROM.x, FROM.z]);
  });

  it("swings on as she stops, never far, and comes to rest", () => {
    const all = plays(5, stops).slice(60);
    const most = Math.max(...all.map(tilt));
    expect(most).toBeGreaterThan(0.08);
    expect(most).toBeLessThan(HANGS.most);
    expect(all[8]!.off.z).toBeGreaterThan(0);
    expect(Math.max(...all.slice(180).map(tilt))).toBeLessThan(0.01);
  });

  it("swings much less under reduced motion", () => {
    const most = (calm: boolean) => Math.max(...plays(3, stops, calm).map(tilt));
    expect(most(true)).toBeLessThan(most(false) * 0.35);
  });

  it("is jolted as she lands", () => {
    const falls = (t: number): Vec3 => ({ ...FROM, y: 0.78 + Math.max(0, 0.4 - 2.4 * t) });
    expect(Math.max(...plays(1.2, falls).map(tilt))).toBeGreaterThan(0.04);
  });

  it("goes with her at once where she is put elsewhere, without a swing", () => {
    const h = stepHanging(plays(1.05, stops).at(-1)!, { x: 40, y: 1, z: -3 }, 1, DT);
    expect(tilt(h)).toBe(0);
    expect(h.yaw).toBe(1);
  });

  it("stands on the ground, upright, where her arm is lower than it is high", () => {
    const h = plays(0.1, () => ({ ...FROM, y: 0.15 })).at(-1)!;
    const { at } = hungAt(h, HOOP, OUT, 0);
    expect(at.y).toBe(0);
    expect(hungAt(h, HOOP, OUT, -1).at.y).toBeLessThan(0);
  });

  it("leans off her gown where that is in its way, as far as it must, and hangs plumb again after", () => {
    const h = plays(0.1, () => FROM).at(-1)!;
    // A wall of cloth on her side of it, some way into its bowl.
    const wall = FROM.x - HOOP.wide * 0.55;
    const cloth = Array.from({ length: 15 }, (_, i) => [wall, 0.55 + i * 0.01, FROM.z]).flat();
    // It lies along z here, its hoop over x.
    const along = { ...h, yaw: Math.PI / 2 };
    const further = intoGown(hungAt(along, HOOP, OUT), FROM, HOOP, cloth, OUT);
    expect(further).toBeGreaterThan(0.01);
    const off = { ...along, held: further };
    expect(intoGown(hungAt(off, HOOP, OUT), FROM, HOOP, cloth, OUT)).toBeLessThan(0.008);
    let now = heldOff(along, further, DT);
    for (let i = 0; i < 60; i++) now = heldOff(now, further, DT);
    expect(now.held).toBeCloseTo(further, 3);
    for (let i = 0; i < 90; i++) now = heldOff(now, 0, DT);
    expect(now.held).toBeLessThan(0.001);
    // And cloth beside it does nothing to it.
    expect(intoGown(hungAt(along, HOOP, OUT), FROM, HOOP, [FROM.x - 0.2, 0.6, FROM.z], OUT)).toBe(0);
  });
});

describe("where it is held", () => {
  it("is on her forearm by her elbow while that is raised, and at the elbow where her arm hangs", () => {
    const elbow = { x: 0, y: 1, z: 0 };
    const raised = heldFrom(elbow, { x: 0, y: 1, z: 0.16 });
    const hanging = heldFrom(elbow, { x: 0, y: 0.84, z: 0 });
    expect(raised.z).toBeGreaterThan(0.02);
    expect(raised.y).toBeGreaterThan(1);
    expect(hanging.y).toBeGreaterThan(1);
  });
});
