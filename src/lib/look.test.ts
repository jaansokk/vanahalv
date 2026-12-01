import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { LOOK, lookAngles, lookRotation, pickTarget, type LookTarget } from "./look";

const DEG = Math.PI / 180;
const at = (id: string, x: number, z: number, y = 0.3): LookTarget => ({ id, position: { x, y, z } });

describe("pickTarget", () => {
  const targets = [at("fire", 3, 0), at("lantern", 0, 2)];

  it("picks the nearest target in range", () => {
    expect(pickTarget({ x: 0, y: 0, z: 0 }, targets, null)?.id).toBe("lantern");
  });

  it("ignores targets out of range", () => {
    expect(pickTarget({ x: -10, y: 0, z: 0 }, targets, null)).toBeNull();
  });

  it("keeps the current target until another is clearly nearer", () => {
    // The fire is 2.21 m away and the lantern 1.97 m: nearer, but within the margin.
    const from = { x: 0.8, y: 0, z: 0.2 };
    expect(pickTarget(from, targets, null)?.id).toBe("lantern");
    expect(pickTarget(from, targets, "fire")?.id).toBe("fire");
    expect(pickTarget({ x: 0, y: 0, z: 0.5 }, targets, "fire")?.id).toBe("lantern");
  });

  it("measures range on the ground, not in height", () => {
    expect(pickTarget({ x: 0, y: 10, z: 0 }, [at("high", 0, 3)], null)?.id).toBe("high");
  });
});

describe("lookAngles", () => {
  const head = { x: 0, y: 1.6, z: 0 };

  it("is straight ahead for a target in front at eye height", () => {
    const a = lookAngles(head, 0, { x: 0, y: 1.6, z: 3 });
    expect(a.yaw).toBeCloseTo(0);
    expect(a.pitch).toBeCloseTo(0);
    expect(a.weight).toBe(1);
  });

  it("turns towards +x with positive yaw, relative to the facing", () => {
    expect(lookAngles(head, 0, { x: 3, y: 1.6, z: 3 }).yaw).toBeCloseTo(45 * DEG);
    // Facing +x, a target on +z is to her right: negative yaw.
    expect(lookAngles(head, 90 * DEG, { x: 3, y: 1.6, z: 3 }).yaw).toBeCloseTo(-45 * DEG);
  });

  it("looks down at things on the ground, within the limit", () => {
    const near = lookAngles(head, 0, { x: 0, y: 0, z: 0.5 });
    expect(near.pitch).toBeCloseTo(-LOOK.maxPitchDown);
    const far = lookAngles(head, 0, { x: 0, y: 0.6, z: 4 });
    expect(far.pitch).toBeCloseTo(Math.atan2(-1, 4));
  });

  it("clamps the turn and lets go of targets behind her", () => {
    const side = lookAngles(head, 0, { x: 3, y: 1.6, z: 0 });
    expect(side.yaw).toBeCloseTo(LOOK.maxYaw);
    expect(side.weight).toBe(1);
    expect(lookAngles(head, 0, { x: 0.5, y: 1.6, z: -3 }).weight).toBe(0);
  });

  it("wraps across ±π", () => {
    const a = lookAngles(head, 179 * DEG, { x: -0.1, y: 1.6, z: -3 });
    expect(Math.abs(a.yaw)).toBeLessThan(5 * DEG);
  });
});

describe("lookRotation", () => {
  const forward = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

  it("turns the facing direction onto the target", () => {
    for (const facing of [0, 1.2, -2.5]) {
      const target = new Vector3(2, 0.8, 1.5);
      const { yaw, pitch } = lookAngles({ x: 0, y: 0, z: 0 }, facing, target);
      // Only check targets that the limits don't clamp.
      if (Math.abs(yaw) >= LOOK.maxYaw) continue;
      const dir = forward(facing).applyQuaternion(lookRotation(facing, yaw, pitch));
      expect(dir.angleTo(target.clone().normalize())).toBeLessThan(1e-6);
    }
  });

  it("splits into shares that add up to the whole turn", () => {
    const whole = lookRotation(0.3, 0.6, -0.4);
    const total = LOOK.chain.reduce((s, [, share]) => s + share, 0);
    expect(total).toBeCloseTo(1);
    const step = whole.clone().identity();
    for (const [, share] of LOOK.chain) step.premultiply(whole.clone().identity().slerp(whole, share));
    expect(step.angleTo(whole)).toBeLessThan(1e-6);
  });
});
