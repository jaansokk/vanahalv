import { Bone, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { aimLimb, relaxArms } from "./pose";

/** A root with a shoulder, and an upper and lower arm pointing straight out sideways. */
function tPose(side: "L" | "R", out: number) {
  const root = new Bone();
  const shoulder = new Bone();
  shoulder.position.set(0.2 * out, 1.5, 0);
  const upper = new Bone();
  upper.name = `UpperArm${side}`;
  const lower = new Bone();
  lower.name = `LowerArm${side}`;
  lower.position.set(0.3 * out, 0, 0);
  root.add(shoulder);
  shoulder.add(upper);
  upper.add(lower);
  return { root, upper, lower };
}

describe("relaxArms", () => {
  it("turns both arms most of the way down from a T-pose", () => {
    for (const [side, out] of [["L", 1], ["R", -1]] as const) {
      const { root, upper, lower } = tPose(side, out);
      relaxArms(root, 0.85);
      const dir = lower.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(new Vector3())).normalize();
      const angleFromDown = dir.angleTo(new Vector3(0, -1, 0));
      expect(angleFromDown).toBeCloseTo((Math.PI / 2) * 0.15, 2);
      expect(Math.sign(dir.x)).toBe(out);
    }
  });

  it("leaves a rig without arm bones alone", () => {
    const root = new Bone();
    expect(() => relaxArms(root)).not.toThrow();
  });
});

describe("repairSkinWeights", () => {
  it("gives weightless vertices a full weight on their first joint and leaves the rest", async () => {
    const { BufferAttribute } = await import("three");
    const { repairSkinWeights } = await import("./pose");
    const w = new BufferAttribute(new Float32Array([0.5, 0.5, 0, 0, 0, 0, 0, 0]), 4);
    expect(repairSkinWeights(w)).toBe(1);
    expect(Array.from(w.array)).toEqual([0.5, 0.5, 0, 0, 1, 0, 0, 0]);
    expect(repairSkinWeights(w)).toBe(0);
  });
});

describe("aimLimb", () => {
  it("points a limb along a direction in world space, whatever its parent's turn", () => {
    const root = new Bone();
    root.rotation.set(0.4, 1.1, -0.3);
    const upper = new Bone();
    upper.position.set(0.2, 1.4, 0);
    const lower = new Bone();
    lower.position.set(0.3, 0, 0);
    root.add(upper);
    upper.add(lower);
    root.updateMatrixWorld(true);
    aimLimb(upper, lower, new Vector3(0, 1, 0));
    const dir = lower.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(new Vector3())).normalize();
    expect(dir.y).toBeCloseTo(1);
    // Part of the way, it stops short.
    aimLimb(upper, lower, new Vector3(1, 0, 0), 0.5);
    const half = lower.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(new Vector3())).normalize();
    expect(half.angleTo(new Vector3(0, 1, 0))).toBeCloseTo(Math.PI / 4, 3);
  });
});
