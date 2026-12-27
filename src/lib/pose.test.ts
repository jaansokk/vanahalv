import { Bone, Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { aimLimb, bendLeg, layHand, leanBone, relaxArms } from "./pose";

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

describe("layHand", () => {
  it("lays a hand along a direction with its knuckles out to a side, however it was turned", () => {
    for (const turn of [new Euler(0, 0, 0), new Euler(0.4, 1.1, -0.3), new Euler(2.5, -0.6, 1.4)]) {
      for (const out of [1, -1]) {
        const arm = new Bone();
        arm.rotation.copy(turn);
        const hand = new Bone();
        hand.position.set(0, 0.2, 0);
        arm.add(hand);
        const knuckle = (x: number) => {
          const b = new Bone();
          b.position.set(x * out, 0.05, 0.002);
          hand.add(b);
          return b;
        };
        const [first, middle, little] = [knuckle(-0.02), knuckle(0), knuckle(0.03)];
        layHand(hand, middle, first, little, new Vector3(0, -0.3, -1), new Vector3(out, 0, 0));
        const at = (b: Bone) => b.getWorldPosition(new Vector3());
        expect(at(middle).sub(at(hand)).angleTo(new Vector3(0, -0.3, -1))).toBeCloseTo(0, 3);
        // Level from her first finger to her little one, and outward.
        expect(at(little).sub(at(first)).angleTo(new Vector3(out, 0, 0))).toBeCloseTo(0, 1);
      }
    }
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

describe("bendLeg and leanBone", () => {
  /** A hip 0.9 m up with a straight leg, thigh and calf 0.45 m each, down to a foot. */
  function leg() {
    const root = new Bone();
    const thigh = new Bone();
    thigh.position.set(0.1, 0.9, 0);
    const calf = new Bone();
    calf.position.set(0, -0.45, 0);
    const foot = new Bone();
    foot.position.set(0, -0.45, 0);
    root.add(thigh);
    thigh.add(calf);
    calf.add(foot);
    root.updateMatrixWorld(true);
    return { root, thigh, calf, foot };
  }

  it("keeps the foot where it was as the hips go down, the knee bending forward", () => {
    const { root, thigh, calf, foot } = leg();
    const ankle = foot.getWorldPosition(new Vector3());
    root.position.y = -0.3;
    root.rotation.y = 0.7;
    root.updateMatrixWorld(true);
    const forward = new Vector3(0, 0, 1);
    bendLeg(thigh, calf, foot, ankle, forward);
    expect(foot.getWorldPosition(new Vector3()).distanceTo(ankle)).toBeLessThan(1e-6);
    const k = calf.getWorldPosition(new Vector3());
    const h = thigh.getWorldPosition(new Vector3());
    expect(k.z - h.z).toBeGreaterThan(0.2);
    expect(h.distanceTo(k)).toBeCloseTo(0.45, 6);
  });

  it("leans a bone about a world axis, moving what it carries forward", () => {
    const { thigh, calf } = leg();
    const before = calf.getWorldPosition(new Vector3());
    // Turning the hip about the x axis swings the knee, below it, back: -z.
    leanBone(thigh, new Vector3(1, 0, 0), 0.5);
    const after = calf.getWorldPosition(new Vector3());
    expect(after.z - before.z).toBeCloseTo(-0.45 * Math.sin(0.5), 6);
  });
});
