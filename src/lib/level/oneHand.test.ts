// A tool carried by her side in one hand: where her hand is, and how the tool lies in it, by the rules
// alone. ../workPose.test.ts lays it on her own bones.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findThing } from "../made/catalogue";
import { placeMade } from "../made/place";
import { sized, type Vec3 } from "../traversal/body";
import { gripsAt, heldAt, holdOf } from "./gesture";
import { BESIDE, besideAt, besideHand, inHand } from "./oneHand";
import { carriedOf } from "./reach";
import { PALM, haftTool, toolOf, workAt, type Tool } from "./work";

const v = ({ x, y, z }: Vec3) => new Vector3(x, y, z);
const placed = placeMade("small-axe", { id: "axe", name: "axe", location: "yard", at: { x: 0, z: 0 } }).object;
const axe = toolOf(placed);
const spike: Tool = { ...axe, swing: "stab" };
/** Where a point of the tool is, with the tool in that hand. */
const point = (tool: Tool, hand: Parameters<typeof inHand>[1], p: Vec3) => {
  const { at, turn } = inHand(tool, hand);
  return v(p).applyQuaternion(turn).add(v(at));
};
const SHOULDER = () => ({ x: -sized(0.145), y: sized(1.26), z: 0 });

describe("a tool by her side", () => {
  it("is what a made tool says of its handle, copied to the level and read for a blow", () => {
    expect(placed.haft).toEqual(findThing("small-axe")!.haft);
    expect(carriedOf(placed).haft).toBe(placed.haft);
    expect(axe).toEqual(haftTool(placed.haft!));
    expect(axe.swing).toBe("chop");
    // One she doesn't carry has none.
    expect(placeMade("small-axe", { id: "axe", name: "axe", location: "yard", at: { x: 0, z: 0 }, carry: false }).object.haft).toBeUndefined();
  });

  it.each([["an axe", axe], ["a spike", spike]] as const)("lies with its grip in her palm, however her hand is: %s", (_, tool) => {
    for (const hand of [besideHand(SHOULDER()), besideHand(SHOULDER(), 0.5), besideHand(SHOULDER(), -0.5, 1), workAt({ how: "strike", ahead: 0.44, height: 0.45, tool }, 0.3).hands.r]) {
      const palm = v(hand.along).cross(v(hand.across));
      const grip = v(hand.wrist).addScaledVector(v(hand.along), sized(PALM.out)).addScaledVector(palm, sized(PALM.side));
      expect(point(tool, hand, tool.grips.r).distanceTo(grip)).toBeLessThan(1e-6);
    }
  });

  it("stays in her hand through a blow just where the blow has it", () => {
    for (let t = 0; t < 1.2; t += 0.05) {
      const p = workAt({ how: "strike", ahead: 0.44, height: 0.45, tool: axe }, t);
      expect(point(axe, p.hands.r, axe.lands).distanceTo(v(axe.lands).applyQuaternion(p.tool!.turn).add(v(p.tool!.at)))).toBeLessThan(1e-6);
    }
  });

  it("has its head low and ahead of her, off the ground, and its handle clear of her", () => {
    for (const swing of [-1, 0, 1]) {
      const hand = besideHand(SHOULDER(), swing);
      const [head, end] = [point(axe, hand, axe.lands), point(axe, hand, axe.grips.l)];
      expect(head.y).toBeGreaterThan(0.08);
      expect(head.y).toBeLessThan(0.4);
      expect(head.z).toBeGreaterThan(hand.wrist.z);
      expect(end.y).toBeGreaterThan(head.y);
      // By her right side, and never across before her legs.
      for (const p of [head, end]) expect(p.x).toBeLessThan(-0.12);
      // The edge is down, not at her shin.
      expect(point(axe, hand, axe.lands).y).toBeLessThan(point(axe, hand, { ...axe.lands, z: 0 }).y);
    }
  });

  it("swings only a little of what an empty hand would, and never far", () => {
    const at = (swing: number) => besideHand(SHOULDER(), swing).wrist.z;
    expect(at(0.3)).toBeGreaterThan(at(0));
    expect(at(-0.3)).toBeLessThan(at(0));
    expect(at(3)).toBeCloseTo(at(5));
    expect(Math.abs(at(3))).toBeLessThan(sized(BESIDE.down) * Math.sin(BESIDE.most) + 1e-9);
  });

  it("comes up before her as she lifts it", () => {
    const low = point(axe, besideHand(SHOULDER()), axe.lands);
    const high = point(axe, besideHand(SHOULDER(), 0, 1), axe.lands);
    expect(high.y).toBeGreaterThan(low.y + 0.3);
    expect(high.z).toBeGreaterThan(low.z);
  });

  it("is held in neither of the two-handed ways, and is by her right side whichever way she faces", () => {
    const thing = carriedOf(placed);
    const feet = { x: 3, y: 1, z: -2 };
    for (const yaw of [0, 1, Math.PI / 2, 4]) {
      const at = heldAt(feet, yaw, 0, thing);
      expect(at).toEqual(besideAt(feet, yaw, 0));
      const [dx, dz] = [at.x - feet.x, at.z - feet.z];
      const [ahead, left] = [dx * Math.sin(yaw) + dz * Math.cos(yaw), dx * Math.cos(yaw) - dz * Math.sin(yaw)];
      expect(left).toBeLessThan(-0.1);
      expect(ahead).toBeGreaterThan(0);
      expect(gripsAt(at, feet, yaw, thing)).toBeNull();
    }
    // The long nail says nothing of a handle, and is held as it was.
    const nail = carriedOf(placeMade("long-nail", { id: "nail", name: "nail", location: "yard", at: { x: 0, z: 0 } }).object);
    expect(nail.haft).toBeUndefined();
    expect(heldAt(feet, 0, 0, nail).y).toBeCloseTo(feet.y + holdOf(nail).height);
    expect(gripsAt(heldAt(feet, 0, 0, nail), feet, 0, nail)).not.toBeNull();
  });
});
